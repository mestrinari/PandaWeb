import { midiParaFrequencia, normalizarReferenciaHz } from "./afinacao";
import type {
  EstadoReproducao,
  EventoNotaTimeline,
  TimbrePartitura,
  TimelinePartitura,
} from "./tipos";

export interface ConfigLoopCompasso {
  inicioCompasso: number;
  fimCompasso: number;
}

export interface SnapshotAudioPartitura {
  estado: EstadoReproducao;
  batidaAtual: number;
  compassoAtual: number;
  notasAtivas: EventoNotaTimeline[];
}

export interface OpcoesMotorAudio {
  criarAudioContext?: () => AudioContext;
  onProgresso?: (snapshot: SnapshotAudioPartitura) => void;
}

const JANELA_AGENDAMENTO_SEG = 0.12;
const INTERVALO_TICK_MS = 25;

export class MotorAudioPartitura {
  private timeline: TimelinePartitura | null = null;
  private estado: EstadoReproducao = "parado";
  private batidaAtual = 0;
  private bpm = 100;
  private escalaVelocidade = 1;
  private volume = 0.8;
  private timbre: TimbrePartitura = "piano";
  private referenciaHz = 440;
  private metronomoAtivo = false;
  private preContagem = false;
  private loop: ConfigLoopCompasso | null = null;
  private partesMutadas = new Set<string>();

  private ctx: AudioContext | null = null;
  private timerId: number | null = null;
  private tempoUltimoTickAudio = 0;
  private batidaAgendadaAte = 0;
  private preContagemRestante = 0;
  private nosAtivos = new Set<AudioNode>();
  private osciladoresAtivos = new Set<OscillatorNode>();

  private criarAudioContext?: () => AudioContext;
  private onProgresso?: (snapshot: SnapshotAudioPartitura) => void;

  constructor(opcoes: OpcoesMotorAudio = {}) {
    this.criarAudioContext = opcoes.criarAudioContext;
    this.onProgresso = opcoes.onProgresso;
  }

  public setOnProgresso(cb?: (snapshot: SnapshotAudioPartitura) => void): void {
    this.onProgresso = cb;
  }

  public setTimeline(timeline: TimelinePartitura | null): void {
    this.stop();
    this.timeline = timeline;
    if (timeline) {
      this.bpm = Math.max(30, Math.min(260, Math.round(timeline.bpmPadrao || 100)));
    }
    this.emitirProgresso();
  }

  public getTimeline(): TimelinePartitura | null {
    return this.timeline;
  }

  public getEstado(): EstadoReproducao {
    return this.estado;
  }

  public getBatidaAtual(): number {
    return this.batidaAtual;
  }

  public getBpm(): number {
    return this.bpm;
  }

  public setBpm(bpm: number): void {
    if (!Number.isFinite(bpm)) return;
    this.bpm = Math.max(30, Math.min(260, Math.round(bpm)));
  }

  public setEscalaVelocidade(escala: number): void {
    if (!Number.isFinite(escala)) return;
    this.escalaVelocidade = Math.max(0.25, Math.min(2, escala));
  }

  public setVolume(volume: number): void {
    if (!Number.isFinite(volume)) return;
    this.volume = Math.max(0, Math.min(1, volume));
  }

  public setTimbre(timbre: TimbrePartitura): void {
    this.timbre = timbre;
  }

  public setReferenciaHz(hz: number): void {
    this.referenciaHz = normalizarReferenciaHz(hz);
  }

  public setMetronomoAtivo(ativo: boolean): void {
    this.metronomoAtivo = ativo;
  }

  public setPreContagem(ativo: boolean): void {
    this.preContagem = ativo;
  }

  public setLoop(loop: ConfigLoopCompasso | null): void {
    if (!loop) {
      this.loop = null;
      return;
    }
    const inicio = Math.min(loop.inicioCompasso, loop.fimCompasso);
    const fim = Math.max(loop.inicioCompasso, loop.fimCompasso);
    this.loop = { inicioCompasso: inicio, fimCompasso: fim };
  }

  public setPartesMutadas(mutadas: Iterable<string>): void {
    this.partesMutadas = new Set(mutadas);
  }

  private garantirAudioContext(): AudioContext {
    if (!this.ctx || this.ctx.state === "closed") {
      if (this.criarAudioContext) {
        this.ctx = this.criarAudioContext();
      } else if (typeof window !== "undefined" && typeof window.AudioContext !== "undefined") {
        this.ctx = new window.AudioContext();
      } else {
        throw new Error("AudioContext não disponível neste ambiente.");
      }
    }
    return this.ctx;
  }

  private segundosPorBatida(): number {
    return 60 / (this.bpm * this.escalaVelocidade);
  }

  private limitesLoop(): { inicio: number; fim: number } | null {
    if (!this.loop || !this.timeline || this.timeline.compassos.length === 0) return null;
    const compInicio =
      this.timeline.compassos.find((c) => c.numero >= this.loop!.inicioCompasso) ??
      this.timeline.compassos[0];
    const compFim =
      [...this.timeline.compassos]
        .reverse()
        .find((c) => c.numero <= this.loop!.fimCompasso) ??
      this.timeline.compassos[this.timeline.compassos.length - 1];
    const inicio = compInicio.inicioBatidas;
    const fim = compFim.inicioBatidas + compFim.duracaoBatidas;
    return fim > inicio ? { inicio, fim } : null;
  }

  public async play(): Promise<void> {
    if (!this.timeline || this.timeline.totalBatidas <= 0) return;
    if (this.estado === "tocando") return;

    const ctx = this.garantirAudioContext();
    if (typeof ctx.resume === "function") {
      await ctx.resume();
    }

    const doInicio = this.estado === "parado";
    this.estado = "tocando";

    const loopLimites = this.limitesLoop();
    if (doInicio && loopLimites && (this.batidaAtual < loopLimites.inicio || this.batidaAtual >= loopLimites.fim)) {
      this.batidaAtual = loopLimites.inicio;
    }

    this.tempoUltimoTickAudio = ctx.currentTime;
    this.batidaAgendadaAte = this.batidaAtual;

    if (doInicio && this.preContagem) {
      const comp = this.timeline.compassos[0];
      const batidasPre = comp?.numerador ?? 4;
      const segBatida = this.segundosPorBatida();
      for (let i = 0; i < batidasPre; i += 1) {
        this.agendarClique(ctx, ctx.currentTime + 0.02 + i * segBatida, i === 0);
      }
      this.preContagemRestante = batidasPre;
    } else {
      this.preContagemRestante = 0;
    }

    this.agendarJanela(ctx);
    this.emitirProgresso();

    if (this.timerId !== null) window.clearInterval(this.timerId);
    this.timerId = window.setInterval(() => this.tick(), INTERVALO_TICK_MS);
  }

  public pause(): void {
    if (this.estado !== "tocando") return;
    this.limparTimerENos();
    this.estado = "pausado";
    this.emitirProgresso();
  }

  public stop(): void {
    this.limparTimerENos();
    this.estado = "parado";
    this.batidaAtual = 0;
    this.batidaAgendadaAte = 0;
    this.preContagemRestante = 0;
    this.emitirProgresso();
  }

  public seekBatida(batida: number): void {
    if (!this.timeline) return;
    const alvo = Math.max(0, Math.min(this.timeline.totalBatidas, batida));
    const estavaTocando = this.estado === "tocando";
    if (estavaTocando) this.limparNosAtivos();
    this.batidaAtual = alvo;
    this.batidaAgendadaAte = alvo;
    if (this.ctx) {
      this.tempoUltimoTickAudio = this.ctx.currentTime;
      if (estavaTocando) this.agendarJanela(this.ctx);
    }
    this.emitirProgresso();
  }

  public seekCompasso(numeroCompasso: number): void {
    if (!this.timeline) return;
    const compasso = this.timeline.compassos.find((c) => c.numero === numeroCompasso);
    if (compasso) this.seekBatida(compasso.inicioBatidas);
  }

  public dispose(): void {
    this.stop();
    if (this.ctx && this.ctx.state !== "closed" && typeof this.ctx.close === "function") {
      void this.ctx.close().catch(() => undefined);
    }
    this.ctx = null;
  }

  public tick(): void {
    if (this.estado !== "tocando" || !this.timeline || !this.ctx) return;

    const agora = this.ctx.currentTime;
    const deltaSeg = Math.max(0, agora - this.tempoUltimoTickAudio);
    this.tempoUltimoTickAudio = agora;

    const deltaBatidas = deltaSeg / this.segundosPorBatida();

    if (this.preContagemRestante > 0) {
      this.preContagemRestante = Math.max(0, this.preContagemRestante - deltaBatidas);
      if (this.preContagemRestante > 0) {
        this.emitirProgresso();
        return;
      }
    }

    this.batidaAtual += deltaBatidas;

    const loopLimites = this.limitesLoop();
    if (loopLimites && this.batidaAtual >= loopLimites.fim) {
      const excesso = (this.batidaAtual - loopLimites.fim) % (loopLimites.fim - loopLimites.inicio);
      this.batidaAtual = loopLimites.inicio + excesso;
      this.batidaAgendadaAte = this.batidaAtual;
    } else if (!loopLimites && this.batidaAtual >= this.timeline.totalBatidas) {
      this.stop();
      return;
    }

    this.agendarJanela(this.ctx);
    this.emitirProgresso();
  }

  private agendarJanela(ctx: AudioContext): void {
    if (!this.timeline || this.preContagemRestante > 0) return;

    const segBatida = this.segundosPorBatida();
    const janelaBatidas = JANELA_AGENDAMENTO_SEG / segBatida;
    const loopLimites = this.limitesLoop();
    const limiteMaximo = loopLimites ? loopLimites.fim : this.timeline.totalBatidas;
    const fimJanela = Math.min(limiteMaximo, this.batidaAtual + janelaBatidas);

    if (fimJanela <= this.batidaAgendadaAte) return;

    const inicioJanela = this.batidaAgendadaAte;
    const agora = ctx.currentTime;

    for (const evento of this.timeline.eventos) {
      if (this.partesMutadas.has(evento.parteId)) continue;
      if (evento.inicioBatidas >= inicioJanela && evento.inicioBatidas < fimJanela) {
        const atrasoSeg = Math.max(0, (evento.inicioBatidas - this.batidaAtual) * segBatida);
        const duracaoSeg = Math.max(0.05, evento.duracaoBatidas * segBatida * 0.94);
        const freq = midiParaFrequencia(evento.midi, this.referenciaHz);
        this.agendarNota(ctx, agora + atrasoSeg, duracaoSeg, freq, evento.velocity);
      }
    }

    if (this.metronomoAtivo) {
      const primeiroPulso = Math.ceil(inicioJanela - 1e-6);
      const ultimoPulso = Math.floor(fimJanela - 1e-6);
      for (let pulso = primeiroPulso; pulso <= ultimoPulso; pulso += 1) {
        if (pulso < 0 || pulso >= limiteMaximo) continue;
        const atrasoSeg = Math.max(0, (pulso - this.batidaAtual) * segBatida);
        const comp = this.compassoNaBatida(pulso);
        const ehTempoForte = comp ? Math.abs(pulso - comp.inicioBatidas) < 0.01 : pulso === 0;
        this.agendarClique(ctx, agora + atrasoSeg, ehTempoForte);
      }
    }

    this.batidaAgendadaAte = fimJanela;
  }

  private agendarNota(
    ctx: AudioContext,
    inicioSeg: number,
    duracaoSeg: number,
    frequencia: number,
    velocity: number,
  ): void {
    const ganhoFinal = Math.max(0.005, this.volume * velocity * 0.24);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    let filtro: BiquadFilterNode | null = null;

    if (this.timbre === "senoide") {
      osc.type = "sine";
      gain.gain.setValueAtTime(0.0001, inicioSeg);
      gain.gain.linearRampToValueAtTime(ganhoFinal, inicioSeg + 0.012);
      gain.gain.setValueAtTime(ganhoFinal, inicioSeg + Math.max(0.02, duracaoSeg - 0.02));
      gain.gain.exponentialRampToValueAtTime(0.0001, inicioSeg + duracaoSeg);
      osc.connect(gain);
    } else if (this.timbre === "violao") {
      osc.type = "sawtooth";
      filtro = ctx.createBiquadFilter();
      filtro.type = "lowpass";
      filtro.frequency.setValueAtTime(2400, inicioSeg);
      filtro.frequency.exponentialRampToValueAtTime(650, inicioSeg + Math.min(duracaoSeg, 0.35));
      gain.gain.setValueAtTime(0.0001, inicioSeg);
      gain.gain.linearRampToValueAtTime(ganhoFinal * 1.15, inicioSeg + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, inicioSeg + duracaoSeg);
      osc.connect(filtro);
      filtro.connect(gain);
    } else {
      osc.type = "triangle";
      gain.gain.setValueAtTime(0.0001, inicioSeg);
      gain.gain.linearRampToValueAtTime(ganhoFinal, inicioSeg + 0.01);
      gain.gain.exponentialRampToValueAtTime(ganhoFinal * 0.65, inicioSeg + Math.min(0.18, duracaoSeg * 0.6));
      gain.gain.exponentialRampToValueAtTime(0.0001, inicioSeg + duracaoSeg);
      osc.connect(gain);
    }

    osc.frequency.setValueAtTime(frequencia, inicioSeg);
    gain.connect(ctx.destination);

    this.osciladoresAtivos.add(osc);
    this.nosAtivos.add(osc);
    this.nosAtivos.add(gain);
    if (filtro) this.nosAtivos.add(filtro);

    osc.onended = () => {
      this.osciladoresAtivos.delete(osc);
      this.nosAtivos.delete(osc);
      this.nosAtivos.delete(gain);
      if (filtro) this.nosAtivos.delete(filtro);
      try {
        osc.disconnect();
        filtro?.disconnect();
        gain.disconnect();
      } catch {
        /* ignore disconnect */
      }
    };

    osc.start(inicioSeg);
    osc.stop(inicioSeg + duracaoSeg + 0.02);
  }

  private agendarClique(ctx: AudioContext, inicioSeg: number, tempoForte: boolean): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const vol = Math.max(0.01, this.volume * (tempoForte ? 0.22 : 0.14));
    osc.type = "sine";
    osc.frequency.setValueAtTime(tempoForte ? 1080 : 720, inicioSeg);
    gain.gain.setValueAtTime(vol, inicioSeg);
    gain.gain.exponentialRampToValueAtTime(0.0001, inicioSeg + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);

    this.osciladoresAtivos.add(osc);
    this.nosAtivos.add(osc);
    this.nosAtivos.add(gain);
    osc.onended = () => {
      this.osciladoresAtivos.delete(osc);
      this.nosAtivos.delete(osc);
      this.nosAtivos.delete(gain);
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        /* ignore */
      }
    };

    osc.start(inicioSeg);
    osc.stop(inicioSeg + 0.05);
  }

  private limparNosAtivos(): void {
    this.osciladoresAtivos.forEach((osc) => {
      try {
        osc.stop();
      } catch {
        /* already stopped */
      }
    });
    this.nosAtivos.forEach((no) => {
      try {
        no.disconnect();
      } catch {
        /* ignore */
      }
    });
    this.osciladoresAtivos.clear();
    this.nosAtivos.clear();
  }

  private limparTimerENos(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    this.limparNosAtivos();
  }

  private compassoNaBatida(batida: number) {
    if (!this.timeline || this.timeline.compassos.length === 0) return null;
    return (
      this.timeline.compassos.find(
        (c) => batida >= c.inicioBatidas - 1e-6 && batida < c.inicioBatidas + c.duracaoBatidas - 1e-6,
      ) ?? this.timeline.compassos[this.timeline.compassos.length - 1]
    );
  }

  private emitirProgresso(): void {
    if (!this.onProgresso) return;
    const compasso = this.compassoNaBatida(this.batidaAtual);
    const notasAtivas =
      this.estado === "tocando" && this.timeline && this.preContagemRestante <= 0
        ? this.timeline.eventos.filter(
            (ev) =>
              !this.partesMutadas.has(ev.parteId) &&
              this.batidaAtual >= ev.inicioBatidas - 0.01 &&
              this.batidaAtual < ev.inicioBatidas + ev.duracaoBatidas,
          )
        : [];
    this.onProgresso({
      estado: this.estado,
      batidaAtual: this.batidaAtual,
      compassoAtual: compasso?.numero ?? 1,
      notasAtivas,
    });
  }
}

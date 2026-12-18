export interface OpcoesAudioMaestro {
  duracaoNotaSeg?: number;
  volume?: number;
  modo?: "sequencial" | "simultaneo";
  criarAudioContext?: () => AudioContext;
}

let contextoAtivo: AudioContext | undefined;

export async function pararAudioMaestro(): Promise<void> {
  const atual = contextoAtivo;
  contextoAtivo = undefined;
  if (atual && atual.state !== "closed" && typeof atual.close === "function") {
    await atual.close().catch(() => undefined);
  }
}

export async function tocarFrequenciasMaestro(
  frequencias: readonly number[],
  opcoes: OpcoesAudioMaestro = {},
): Promise<void> {
  const validas = frequencias.filter((hz) => Number.isFinite(hz) && hz > 0);
  if (validas.length === 0) return;

  await pararAudioMaestro();

  let ctx: AudioContext | undefined;
  if (opcoes.criarAudioContext) {
    ctx = opcoes.criarAudioContext();
  } else if (typeof window !== "undefined" && typeof window.AudioContext !== "undefined") {
    ctx = new window.AudioContext();
  }
  if (!ctx) return;

  contextoAtivo = ctx;
  if (typeof ctx.resume === "function") {
    await ctx.resume();
  }

  if (contextoAtivo !== ctx || ctx.state === "closed") return;

  const duracao = Math.max(0.06, Math.min(2, opcoes.duracaoNotaSeg ?? 0.25));
  const volume = Math.max(0.01, Math.min(1, opcoes.volume ?? 0.4));
  const modo = opcoes.modo ?? "sequencial";
  const inicio = ctx.currentTime + 0.03;
  const ganhoPico = (modo === "simultaneo" ? 0.14 : 0.2) * volume;

  try {
    validas.forEach((hz, indice) => {
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      const t = modo === "sequencial" ? inicio + indice * duracao : inicio;

      osc.type = "triangle";
      osc.frequency.setValueAtTime(hz, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(ganhoPico, t + 0.012);
      gain.gain.setValueAtTime(ganhoPico, t + Math.max(0.02, duracao - 0.015));
      gain.gain.linearRampToValueAtTime(0.0001, t + duracao);

      osc.connect(gain);
      gain.connect(ctx!.destination);
      osc.start(t);
      osc.stop(t + duracao + 0.02);

      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          /* ignore */
        }
        if (indice === validas.length - 1) {
          if (contextoAtivo === ctx) contextoAtivo = undefined;
          const estadoAtual = ctx!.state as AudioContextState;
          if (estadoAtual !== "closed" && typeof ctx!.close === "function") {
            void ctx!.close().catch(() => undefined);
          }
        }
      };
    });
  } catch (erro) {
    if (contextoAtivo === ctx) contextoAtivo = undefined;
    const estadoAtual = ctx.state as AudioContextState;
    if (estadoAtual !== "closed" && typeof ctx.close === "function") {
      await ctx.close().catch(() => undefined);
    }
    throw erro;
  }
}

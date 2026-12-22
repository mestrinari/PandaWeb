import { type Gravacao, Microfone, gravarNavegador } from "../navegador/captura"
import { MAX_SEGUNDOS, inspecionarMidia, lerDuracao, validarPCM } from "../navegador/formatos"
import { exportarWavMusical } from "../navegador/wav-musical"
import { exportarWavTranscricao } from "../navegador/wav-transcricao"

export type Take = {
  id: number
  nome: string
  origem: "arquivo" | "microfone"
  duracao: number
  canais: number
  taxa: number
  formato: string
  picos: Float32Array<ArrayBuffer>[]
}

type Fase = "inicial" | "permissao" | "gravando" | "finalizando" | "preparando" | "pronto" | "erro"
export type EstadoAudio = {
  fase: Fase
  take: Take | null
  tocando: boolean
  volume: number
  medidor: AnalyserNode | null
  mensagem: string
  iniciadaEm: number | null
}

export type AnaliseEntrada = {
  no: AnalyserNode
  taxa: number
  interrompida: () => boolean
  soltar(): void
}

export type PlataformaAudio = {
  contexto(): AudioContext
  solicitar(id: string): Promise<MediaStream>
  gravar: typeof gravarNavegador
  duracao: typeof lerDuracao
  agora(): number
}

const navegador: PlataformaAudio = {
  contexto: () => {
    if (typeof AudioContext === "undefined")
      throw new Error("Web Audio não está disponível neste navegador.")
    return new AudioContext()
  },
  solicitar: (id) => {
    if (!navigator.mediaDevices?.getUserMedia)
      throw new Error("Microfone indisponível. Abra o aplicativo em contexto seguro.")
    return navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: false,
        autoGainControl: false,
        noiseSuppression: false,
        ...(id ? { deviceId: { exact: id } } : {}),
      },
    })
  },
  gravar: gravarNavegador,
  duracao: lerDuracao,
  agora: () => performance.now(),
}

const inicial: EstadoAudio = {
  fase: "inicial",
  take: null,
  tocando: false,
  volume: 1,
  medidor: null,
  mensagem: "",
  iniciadaEm: null,
}

export function mensagemAudio(erro: unknown, alternativa: string) {
  switch ((erro as { name?: string } | null)?.name) {
    case "NotAllowedError":
      return "A permissão do microfone foi negada. Autorize o acesso ou importe um arquivo."
    case "NotFoundError":
      return "Nenhum microfone disponível."
    case "NotReadableError":
      return "O microfone está ocupado ou desconectado."
    case "OverconstrainedError":
      return "O microfone selecionado não está disponível."
    case "EncodingError":
      return "O navegador não conseguiu decodificar o áudio."
    default:
      return erro instanceof Error && erro.message ? erro.message : alternativa
  }
}

export function gerarPicos(buffer: AudioBuffer) {
  const quantidade = Math.min(2400, buffer.length)
  return Array.from({ length: buffer.numberOfChannels }, (_, canal) => {
    const entrada = buffer.getChannelData(canal)
    const saida = new Float32Array(quantidade * 2)
    for (let i = 0; i < quantidade; i++) {
      const inicio = Math.floor((i * entrada.length) / quantidade)
      const fim = Math.floor(((i + 1) * entrada.length) / quantidade)
      let min = 0,
        max = 0
      for (let j = inicio; j < fim; j++) {
        min = Math.min(min, entrada[j])
        max = Math.max(max, entrada[j])
      }
      saida[2 * i] = max
      saida[2 * i + 1] = min
    }
    return saida
  })
}

export class SessaoAudio {
  private readonly entrada: Microfone
  private estado = inicial
  private ouvintes = new Set<() => void>()
  private recursos = new Set<() => void>()
  private contexto: AudioContext | null = null
  private operacao = new AbortController()
  private decodificando: Promise<void> = Promise.resolve()
  private gravacao: Gravacao | null = null
  private limparCaptura: (() => void) | null = null
  private buffer: AudioBuffer | null = null
  private fonte: AudioBufferSourceNode | null = null
  private ganhoSaida: GainNode | null = null
  private deslocamento = 0
  private base = 0
  private id = 0
  private intento = 0
  private pararEstudo: (() => void) | null = null
  private plataforma: PlataformaAudio

  constructor(plataforma: PlataformaAudio = navegador) {
    this.plataforma = plataforma
    this.entrada = new Microfone((id) => plataforma.solicitar(id))
  }

  estadoAtual = () => this.estado
  assinar = (ouvinte: () => void) => {
    this.ouvintes.add(ouvinte)
    return () => {
      this.ouvintes.delete(ouvinte)
    }
  }

  private publicar(parcial: Partial<EstadoAudio>) {
    this.estado = { ...this.estado, ...parcial }
    for (const ouvinte of this.ouvintes) ouvinte()
  }

  private obterContexto() {
    if (!this.contexto || this.contexto.state === "closed") {
      const contexto = this.plataforma.contexto()
      this.contexto = contexto
      contexto.onstatechange = () => {
        if (contexto === this.contexto && contexto.state !== "running") {
          if (this.fonte) this.pausar()
          this.liberarEstudo()
        }
      }
    }
    return this.contexto
  }

  private async ativarContexto(contexto: AudioContext) {
    if (contexto.state === "running") return
    let prazo: ReturnType<typeof setTimeout> | undefined
    const erro = () =>
      new Error("O áudio está suspenso. Verifique a saída de som e tente novamente.")
    try {
      await Promise.race([
        contexto.resume(),
        new Promise<never>((_, reject) => {
          prazo = setTimeout(() => reject(erro()), 3000)
        }),
      ])
    } finally {
      clearTimeout(prazo)
    }
    if (contexto.state !== ("running" as AudioContextState)) throw erro()
  }

  private iniciarOperacao() {
    this.operacao.abort()
    this.operacao = new AbortController()
    return this.operacao.signal
  }

  private falha(erro: unknown, sinal: AbortSignal) {
    if (!sinal.aborted)
      this.publicar({
        fase: "erro",
        iniciadaEm: null,
        mensagem: mensagemAudio(erro, "Não foi possível preparar o áudio."),
      })
  }

  importar = async (arquivo: File) => {
    if (["permissao", "gravando", "finalizando"].includes(this.estado.fase)) return
    this.liberarEstudo()
    this.pausar()
    const sinal = this.iniciarOperacao()
    this.publicar({ fase: "preparando", mensagem: "Preparando arquivo…" })
    try {
      const contexto = this.obterContexto()
      sinal.throwIfAborted()
      await this.preparar(contexto, arquivo, arquivo.name, "arquivo", sinal)
    } catch (erro) {
      this.falha(erro, sinal)
    }
  }

  private async preparar(
    contexto: AudioContext,
    blob: Blob,
    nome: string,
    origem: Take["origem"],
    sinal: AbortSignal,
    motivo = "",
  ) {
    const midia = await inspecionarMidia(blob)
    sinal.throwIfAborted()
    // MediaRecorder pode omitir Duration, mas a captura desta sessão tem prazo próprio.
    const duracao =
      midia.segundos ??
      (origem === "microfone"
        ? MAX_SEGUNDOS
        : await this.plataforma.duracao(blob, midia.mime, sinal))
    validarPCM(duracao, midia.canais ?? 2, contexto.sampleRate)
    const tarefa = this.decodificando.then(async () => {
      sinal.throwIfAborted()
      const bytes = await blob.arrayBuffer()
      sinal.throwIfAborted()
      const buffer = await contexto.decodeAudioData(bytes)
      sinal.throwIfAborted()
      // Um contêiner gravado pode preencher o último frame do codec.
      const real = buffer.duration
      if (origem === "microfone" && real > MAX_SEGUNDOS && real <= MAX_SEGUNDOS + 0.35) {
        const frames = Math.floor(MAX_SEGUNDOS * buffer.sampleRate)
        validarPCM(MAX_SEGUNDOS, buffer.numberOfChannels, buffer.sampleRate)
        const ajustado = contexto.createBuffer(buffer.numberOfChannels, frames, buffer.sampleRate)
        for (let i = 0; i < buffer.numberOfChannels; i++)
          ajustado.copyToChannel(buffer.getChannelData(i).subarray(0, frames), i)
        this.instalar(ajustado, nome, origem, midia.formato, motivo)
      } else {
        validarPCM(real, buffer.numberOfChannels, buffer.sampleRate)
        this.instalar(buffer, nome, origem, midia.formato, motivo)
      }
    })
    this.decodificando = tarefa.catch(() => {})
    await tarefa
  }

  private instalar(
    buffer: AudioBuffer,
    nome: string,
    origem: Take["origem"],
    formato: string,
    motivo: string,
  ) {
    const picos = gerarPicos(buffer)
    this.pausar()
    this.buffer = buffer
    this.deslocamento = 0
    this.publicar({
      take: {
        id: ++this.id,
        nome,
        origem,
        duracao: buffer.duration,
        canais: buffer.numberOfChannels,
        taxa: buffer.sampleRate,
        formato,
        picos,
      },
      fase: "pronto",
      mensagem: motivo || "Take pronto.",
      iniciadaEm: null,
    })
  }

  private async conectar(id: string, sinal: AbortSignal, exigeRelogio: boolean) {
    sinal.throwIfAborted()
    const contexto = this.obterContexto()
    // MediaRecorder funciona a partir do stream mesmo sem saída de som disponível.
    const ativacao = this.ativarContexto(contexto).then(
      () => null,
      (erro) => erro as Error,
    )
    const entrada = await this.entrada.adquirir(id)
    if (exigeRelogio) {
      const erro = await ativacao
      if (erro) {
        entrada.soltar()
        throw erro
      }
    }
    if (sinal.aborted) {
      entrada.soltar()
      sinal.throwIfAborted()
    }
    const tracks = entrada.stream.getAudioTracks()
    if (!tracks.some((track) => track.readyState === "live")) {
      entrada.soltar()
      throw new Error("O dispositivo de entrada foi desconectado.")
    }
    try {
      const fonte = contexto.createMediaStreamSource(entrada.stream)
      const no = contexto.createAnalyser()
      no.fftSize = 4096
      const silencio = contexto.createGain()
      silencio.gain.value = 0
      fonte.connect(no)
      no.connect(silencio)
      silencio.connect(contexto.destination)
      const soltar = () => {
        if (!this.recursos.delete(soltar)) return
        fonte.disconnect()
        no.disconnect()
        silencio.disconnect()
        entrada.soltar()
        sinal.removeEventListener("abort", soltar)
      }
      this.recursos.add(soltar)
      sinal.addEventListener("abort", soltar, { once: true })
      return { contexto, stream: entrada.stream, no, tracks, soltar }
    } catch (erro) {
      entrada.soltar()
      throw erro
    }
  }

  analisarEntrada = async (id: string, sinal: AbortSignal): Promise<AnaliseEntrada> => {
    const entrada = await this.conectar(id, sinal, true)
    return {
      no: entrada.no,
      taxa: entrada.contexto.sampleRate,
      soltar: entrada.soltar,
      interrompida: () => !entrada.tracks.some((track) => track.readyState === "live"),
    }
  }

  gravar = async (id: string) => {
    if (["permissao", "gravando", "finalizando"].includes(this.estado.fase)) return
    this.liberarEstudo()
    this.pausar()
    const sinal = this.iniciarOperacao()
    this.publicar({ fase: "permissao", mensagem: "Aguardando acesso ao microfone…" })
    try {
      const entrada = await this.conectar(id, sinal, false)
      sinal.throwIfAborted()
      const interromper = () => {
        if (sinal.aborted) return
        this.liberarCaptura()
        this.falha(new Error("O microfone foi desconectado durante a gravação."), sinal)
      }
      for (const track of entrada.tracks) track.addEventListener("ended", interromper)
      this.limparCaptura = () => {
        for (const track of entrada.tracks) track.removeEventListener("ended", interromper)
        entrada.soltar()
      }
      this.gravacao = this.plataforma.gravar(
        entrada.stream,
        (blob, motivo) => {
          this.liberarCaptura()
          if (sinal.aborted) return
          this.publicar({ fase: "preparando", iniciadaEm: null, mensagem: "Preparando gravação…" })
          void this.preparar(
            entrada.contexto,
            blob,
            "Gravação do microfone",
            "microfone",
            sinal,
            motivo,
          ).catch((erro) => this.falha(erro, sinal))
        },
        (erro) => {
          this.liberarCaptura()
          this.falha(erro, sinal)
        },
      )
      this.publicar({
        fase: "gravando",
        mensagem: "Gravando no navegador.",
        medidor: entrada.no,
        iniciadaEm: this.plataforma.agora(),
      })
    } catch (erro) {
      if (!sinal.aborted) {
        this.liberarCaptura()
        this.falha(erro, sinal)
      }
    }
  }

  private liberarCaptura() {
    this.gravacao?.cancelar()
    this.gravacao = null
    this.limparCaptura?.()
    this.limparCaptura = null
    if (this.estado.medidor) this.publicar({ medidor: null })
  }

  concluirGravacao = () => {
    if (this.estado.fase !== "gravando") return
    this.publicar({ fase: "finalizando", mensagem: "Finalizando gravação…" })
    this.gravacao?.concluir()
  }

  cancelarOperacao = () => {
    this.iniciarOperacao()
    this.liberarCaptura()
    this.publicar({
      fase: this.buffer ? "pronto" : "inicial",
      mensagem: "Operação cancelada.",
      iniciadaEm: null,
    })
  }

  posicao = () =>
    this.fonte && this.contexto && this.buffer
      ? Math.min(
          this.buffer.duration,
          this.deslocamento + Math.max(0, this.contexto.currentTime - this.base),
        )
      : this.deslocamento

  async exportarParaTranscricao(id: number, sinal: AbortSignal) {
    if (this.estado.fase !== "pronto" || this.estado.take?.id !== id || !this.buffer) {
      throw new Error("O take mudou. Confirme o envio do take atual.")
    }
    const wav = await exportarWavTranscricao(this.buffer, sinal)
    if (this.estado.take?.id !== id || this.estado.fase !== "pronto") {
      throw new Error("O take mudou. Confirme o envio do take atual.")
    }
    return wav
  }

  async exportarParaAnaliseMusical(id: number, sinal: AbortSignal) {
    if (this.estado.fase !== "pronto" || this.estado.take?.id !== id || !this.buffer) {
      throw new Error("O take mudou. Aguarde o take atual estar pronto.")
    }
    const wav = await exportarWavMusical(this.buffer, sinal)
    if (this.estado.take?.id !== id || this.estado.fase !== "pronto") {
      throw new Error("O take mudou durante a exportação.")
    }
    return wav
  }

  liberarEstudo = () => {
    const parar = this.pararEstudo
    this.pararEstudo = null
    parar?.()
  }

  prepararEstudo(id: number) {
    if (
      !this.buffer ||
      this.estado.take?.id !== id ||
      ["permissao", "gravando", "finalizando", "preparando"].includes(this.estado.fase)
    ) {
      throw new Error("Aguarde um take pronto para o estudo.")
    }
    return { buffer: this.buffer, contexto: this.obterContexto() }
  }

  async assumirEstudo(id: number, parar: () => void, sinal: AbortSignal) {
    const { contexto } = this.prepararEstudo(id)
    if (this.pararEstudo !== parar) this.liberarEstudo()
    this.pausar()
    this.pararEstudo = parar
    try {
      await this.ativarContexto(contexto)
      sinal.throwIfAborted()
      if (this.pararEstudo !== parar) throw new DOMException("Estudo substituído.", "AbortError")
      return this.prepararEstudo(id)
    } catch (erro) {
      if (this.pararEstudo === parar && !sinal.aborted) this.pararEstudo = null
      throw erro
    }
  }

  soltarEstudo(parar: () => void) {
    if (this.pararEstudo === parar) this.pararEstudo = null
  }

  tocar = async () => {
    const buffer = this.buffer
    if (
      !buffer ||
      this.fonte ||
      ["permissao", "gravando", "finalizando", "preparando"].includes(this.estado.fase)
    )
      return
    this.liberarEstudo()
    const intento = ++this.intento
    try {
      const contexto = this.obterContexto()
      await this.ativarContexto(contexto)
      if (buffer !== this.buffer || this.fonte || intento !== this.intento) return
      if (this.deslocamento >= buffer.duration) this.deslocamento = 0
      this.partir(contexto, buffer)
    } catch (erro) {
      if (intento === this.intento)
        this.publicar({ mensagem: mensagemAudio(erro, "Não foi possível reproduzir o áudio.") })
    }
  }

  private partir(contexto: AudioContext, buffer: AudioBuffer) {
    const fonte = contexto.createBufferSource()
    fonte.buffer = buffer
    const ganho = typeof contexto.createGain === "function" ? contexto.createGain() : null
    if (ganho) {
      ganho.gain.value = this.estado.volume
      fonte.connect(ganho)
      ganho.connect(contexto.destination)
    } else {
      fonte.connect(contexto.destination)
    }
    this.ganhoSaida = ganho
    fonte.onended = () => {
      if (this.fonte !== fonte) return
      fonte.disconnect()
      this.ganhoSaida?.disconnect()
      this.ganhoSaida = null
      this.fonte = null
      this.deslocamento = buffer.duration
      this.publicar({ tocando: false })
    }
    try {
      fonte.start(0, this.deslocamento)
    } catch (erro) {
      fonte.onended = null
      fonte.disconnect()
      this.ganhoSaida?.disconnect()
      this.ganhoSaida = null
      throw erro
    }
    this.fonte = fonte
    this.base = contexto.currentTime
    this.publicar({ tocando: true })
  }

  definirVolume = (valor: number) => {
    const volume = Math.max(0, Math.min(1, Number.isFinite(valor) ? valor : 1))
    if (this.ganhoSaida) this.ganhoSaida.gain.value = volume
    this.publicar({ volume })
  }

  private pararFonte() {
    this.intento++
    if (!this.fonte) return
    const fonte = this.fonte
    this.fonte = null
    fonte.onended = null
    try {
      fonte.stop()
    } catch {
      /* A fonte já terminou. */
    }
    fonte.disconnect()
    this.ganhoSaida?.disconnect()
    this.ganhoSaida = null
  }

  pausar = () => {
    this.deslocamento = this.posicao()
    this.pararFonte()
    if (this.estado.tocando) this.publicar({ tocando: false })
  }

  buscar = (segundos: number) => {
    if (!this.buffer || !Number.isFinite(segundos)) return
    const tocando = !!this.fonte
    this.pararFonte()
    this.deslocamento = Math.max(0, Math.min(this.buffer.duration, segundos))
    if (tocando && this.contexto && this.deslocamento < this.buffer.duration) {
      try {
        this.partir(this.contexto, this.buffer)
        return
      } catch (erro) {
        this.publicar({ mensagem: mensagemAudio(erro, "Não foi possível continuar a reprodução.") })
      }
    }
    this.publicar({ tocando: false })
  }

  descartar = () => {
    this.liberarEstudo()
    this.pararFonte()
    this.buffer = null
    this.deslocamento = 0
    this.cancelarOperacao()
    this.publicar(inicial)
  }

  encerrar = () => {
    this.descartar()
    for (const soltar of this.recursos) soltar()
    const contexto = this.contexto
    this.contexto = null
    if (contexto && contexto.state !== "closed") {
      contexto.onstatechange = null
      void contexto.close().catch(() => {})
    }
  }
}

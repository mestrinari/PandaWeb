import type { SessaoAudio, Take } from "../sessao/SessaoAudio"
import { iniciarCliques } from "./metronomo"
import { prepararPitch } from "./preparador"
import { type Ajuste, frameDaPosicao, limitarFrame, pulso, validarAjuste } from "./regiao"

type Fase = "parado" | "pausado" | "preparando" | "contagem" | "tocando"
type Estado = { fase: Fase; mensagem: string; ativo: Ajuste | null }
type Fonte = {
  contexto: AudioContext
  no: AudioBufferSourceNode
  ganho: GainNode | null
  ajuste: Ajuste
  inicio: number
  frame: number
  fator: number
  limparCliques(): void
}
export const criarNo = (
  ctx: BaseAudioContext,
  original: AudioBuffer,
  preparado: AudioBuffer | null,
  ajuste: Ajuste,
) => {
  const no = ctx.createBufferSource()
  no.buffer = preparado ?? original
  no.loop = ajuste.repetir
  no.loopStart = preparado ? 0 : ajuste.regiao.inicio / original.sampleRate
  no.loopEnd = preparado ? preparado.duration : ajuste.regiao.fim / original.sampleRate
  no.playbackRate.value = preparado ? 1 : ajuste.velocidade / 100
  return no
}

export class TransporteEstudo {
  private estado: Estado = { fase: "parado", mensagem: "", ativo: null }
  private readonly ouvintes = new Set<() => void>()
  private fonte: Fonte | null = null
  private operacao: AbortController | null = null
  private readonly retiradas = new Set<{ no: AudioBufferSourceNode; ganho: GainNode | null }>()
  private timer?: ReturnType<typeof setTimeout>
  private cursor = 0
  private cache: { chave: string; buffer: AudioBuffer } | null = null
  private readonly desassinarAudio: () => void
  private readonly audio: SessaoAudio
  private readonly take: Take

  constructor(audio: SessaoAudio, take: Take) {
    this.audio = audio
    this.take = take
    this.desassinarAudio = this.audio.assinar(() => {
      if (this.fonte?.ganho) {
        this.fonte.ganho.gain.value = this.audio.estadoAtual().volume
      }
    })
  }
  ler = () => this.estado
  assinar = (fn: () => void) => {
    this.ouvintes.add(fn)
    return () => {
      this.ouvintes.delete(fn)
    }
  }
  private emitir(p: Partial<Estado>) {
    this.estado = { ...this.estado, ...p }
    for (const fn of this.ouvintes) fn()
  }
  frame = () => {
    const f = this.fonte
    return !f
      ? this.cursor
      : frameDaPosicao(
          f.ajuste,
          f.frame,
          (f.contexto.currentTime - f.inicio) * this.take.taxa * f.fator,
        )
  }

  private limparFonte() {
    clearTimeout(this.timer)
    for (const item of this.retiradas) {
      item.no.onended = null
      try {
        item.no.stop()
      } catch {
        /* A fonte já terminou. */
      }
      item.no.disconnect()
      item.ganho?.disconnect()
    }
    this.retiradas.clear()
    const atual = this.fonte
    this.fonte = null
    if (!atual) return
    atual.no.onended = null
    try {
      atual.no.stop()
    } catch {
      /* A fonte já terminou. */
    }
    atual.no.disconnect()
    atual.ganho?.disconnect()
    atual.limparCliques()
  }

  private interromper() {
    this.operacao?.abort()
    this.operacao = null
    this.limparFonte()
    this.audio.soltarEstudo(this.parar)
  }

  parar = () => {
    this.interromper()
    this.cursor = this.estado.ativo?.regiao.inicio ?? 0
    this.emitir({ fase: "parado", mensagem: "" })
  }
  pausar = () => {
    this.cursor = this.frame()
    this.interromper()
    this.emitir({ fase: "pausado", mensagem: "" })
  }
  destruir = () => {
    this.desassinarAudio()
    this.parar()
    this.cache = null
  }

  async tocar(dados: Ajuste, destino?: number) {
    this.operacao?.abort()
    const operacao = new AbortController()
    this.operacao = operacao
    const { signal } = operacao
    try {
      const { contexto, buffer } = await this.audio.assumirEstudo(this.take.id, this.parar, signal)
      const ajuste = validarAjuste(dados, buffer.length)
      const { inicio, fim } = ajuste.regiao
      const velocidade = ajuste.velocidade / 100
      let preparado: AudioBuffer | null = null
      if (ajuste.modo === "pitch-lock" && velocidade !== 1) {
        const chave = [inicio, fim, velocidade].join("/")
        if (this.cache?.chave === chave) preparado = this.cache.buffer
        else {
          this.cache = null
          this.emitir({ fase: "preparando", mensagem: "Preparando pitch lock…" })
          const pcm = await prepararPitch(buffer, ajuste.regiao, velocidade, signal)
          signal.throwIfAborted()
          preparado = contexto.createBuffer(pcm.length, pcm[0].length, buffer.sampleRate)
          pcm.forEach((canal, i) => preparado!.copyToChannel(canal, i))
          this.cache = { chave, buffer: preparado }
        }
      }
      signal.throwIfAborted()
      const mudouAoVivo = !!this.fonte
      const posicao = destino ?? (mudouAoVivo ? this.frame() : this.cursor)
      const frame =
        posicao >= fim || posicao < inicio ? inicio : limitarFrame(posicao, ajuste.regiao)
      const primeiro = contexto.currentTime + 0.06
      const contagem = mudouAoVivo ? 0 : Number(ajuste.contagem)
      const partida = primeiro + contagem * pulso(ajuste).segundos
      const fator = preparado ? (fim - inicio) / preparado.length : velocidade
      const offset = preparado ? (frame - inicio) / fator / this.take.taxa : frame / this.take.taxa
      const final = ajuste.repetir ? Infinity : partida + (fim - frame) / this.take.taxa / fator
      const no = criarNo(contexto, buffer, preparado, ajuste)
      const ganho = typeof contexto.createGain === "function" ? contexto.createGain() : null
      if (ganho) {
        ganho.gain.value = this.audio.estadoAtual().volume
        no.connect(ganho)
        ganho.connect(contexto.destination)
      } else {
        no.connect(contexto.destination)
      }
      const anterior = this.fonte
      const fonte = {
        contexto,
        no,
        ganho,
        ajuste,
        inicio: partida,
        frame,
        fator,
        limparCliques: () => {},
      }
      try {
        no.start(partida, offset)
        if (Number.isFinite(final)) no.stop(final)
        fonte.limparCliques = iniciarCliques(
          contexto,
          ajuste,
          primeiro,
          final,
          contagem,
          (frame - inicio) / this.take.taxa / fator,
        )
      } catch (erro) {
        try {
          no.stop()
        } catch {
          /* A fonte ainda não iniciou. */
        }
        no.disconnect()
        ganho?.disconnect()
        throw erro
      }
      clearTimeout(this.timer)
      if (anterior) {
        anterior.limparCliques()
        const itemAnterior = { no: anterior.no, ganho: anterior.ganho }
        this.retiradas.add(itemAnterior)
        itemAnterior.no.onended = () => {
          this.retiradas.delete(itemAnterior)
          itemAnterior.no.disconnect()
          itemAnterior.ganho?.disconnect()
        }
        itemAnterior.no.stop(partida)
      }
      this.fonte = fonte
      this.cursor = frame
      no.onended = () => {
        if (this.fonte !== fonte) return
        this.cursor = fim
        this.interromper()
        this.emitir({ fase: "pausado", mensagem: "Fim da região." })
      }
      this.emitir({ fase: contagem ? "contagem" : "tocando", ativo: ajuste, mensagem: "" })
      if (contagem)
        this.timer = setTimeout(
          () => {
            if (this.fonte === fonte && this.estado.fase === "contagem")
              this.emitir({ fase: "tocando" })
          },
          Math.max(0, (partida - contexto.currentTime) * 1000),
        )
    } catch (erro) {
      if (signal.aborted) return
      if (!this.fonte) this.audio.soltarEstudo(this.parar)
      this.emitir({
        fase: this.fonte ? "tocando" : "pausado",
        mensagem: erro instanceof Error ? erro.message : "Falha ao tocar a região.",
      })
    }
  }

  buscar(frame: number, regiao: Ajuste["regiao"]) {
    const atual = this.fonte?.ajuste
    this.cursor = limitarFrame(frame, regiao)
    if (atual) void this.tocar(atual, this.cursor)
    else this.emitir({})
  }
}

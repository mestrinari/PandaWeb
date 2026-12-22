import { z } from "zod"

const modoLocalIrrestrito =
  import.meta.env.MODE !== "test" && (import.meta.env.DEV || import.meta.env.MODE === "gateway")

export const MAX_BYTES = modoLocalIrrestrito ? 4 * 1024 * 1024 * 1024 : 64 * 1024 * 1024
export const MAX_SEGUNDOS = modoLocalIrrestrito ? 14400 : 360
export const LIMITE_TAMANHO = modoLocalIrrestrito ? "4 GiB" : "64 MiB"
export const LIMITE_DURACAO = modoLocalIrrestrito ? "4 horas" : "6 minutos"
const MAX_PCM = modoLocalIrrestrito ? 8 * 1024 * 1024 * 1024 : 192 * 1024 * 1024

const metadados = z.object({
  segundos: z.number().positive().max(MAX_SEGUNDOS),
  canais: z.number().int().min(1).max(2),
  taxa: z.number().int().positive(),
})

export function validarPCM(segundos: number, canais: number, taxa: number) {
  if (segundos > MAX_SEGUNDOS) throw new Error(`O áudio ultrapassa ${LIMITE_DURACAO}.`)
  if (canais > 2) throw new Error("Escolha um áudio com até dois canais.")
  if (
    !metadados.safeParse({ segundos, canais, taxa }).success ||
    segundos * canais * taxa * 4 > MAX_PCM
  ) {
    throw new Error("Metadados inválidos ou orçamento de memória de áudio excedido.")
  }
}

export type Formato = "WAV" | "MP3" | "OGG" | "WebM"
export type MidiaValidada = { formato: Formato; mime: string; segundos?: number; canais?: number }
const texto = (dados: Uint8Array, inicio: number, fim: number) =>
  String.fromCharCode(...dados.subarray(inicio, fim))

async function wav(blob: Blob, amostra: Uint8Array): Promise<MidiaValidada> {
  const cabecalho = new DataView(amostra.buffer)
  const fim = cabecalho.getUint32(4, true) + 8
  if (fim > blob.size || fim < 44) throw new Error("Cabeçalho WAV incompleto.")
  let posicao = 12
  let canais = 0
  let taxa = 0
  let alinhamento = 0
  let bytes = 0
  for (let chunks = 0; posicao + 8 <= fim && chunks < 256; chunks++) {
    const bloco = new DataView(await blob.slice(posicao, Math.min(posicao + 24, fim)).arrayBuffer())
    const tipo = texto(new Uint8Array(bloco.buffer), 0, 4)
    const tamanho = bloco.getUint32(4, true)
    if (tamanho > fim - posicao - 8) throw new Error("Bloco WAV incompleto.")
    if (tipo === "fmt " && tamanho >= 16) {
      const tipoPCM = bloco.getUint16(8, true)
      canais = bloco.getUint16(10, true)
      taxa = bloco.getUint32(12, true)
      alinhamento = bloco.getUint16(20, true)
      const bits = bloco.getUint16(22, true)
      if (
        tipoPCM !== 1 ||
        ![8, 16, 24, 32].includes(bits) ||
        taxa < 8000 ||
        taxa > 192000 ||
        alinhamento !== (canais * bits) / 8
      ) {
        throw new Error("Escolha um WAV PCM inteiro de 8, 16, 24 ou 32 bits.")
      }
    }
    if (tipo === "data") bytes = tamanho
    if (bytes && alinhamento) break
    posicao += 8 + tamanho + (tamanho % 2)
  }
  if (!alinhamento || !bytes || bytes % alinhamento)
    throw new Error("O WAV está incompleto ou corrompido.")
  const segundos = bytes / alinhamento / taxa
  validarPCM(segundos, canais, taxa)
  return { formato: "WAV", mime: "audio/wav", segundos, canais }
}

export async function inspecionarMidia(blob: Blob): Promise<MidiaValidada> {
  if (!blob.size) throw new Error("O áudio está vazio.")
  if (blob.size > MAX_BYTES) throw new Error(`O arquivo ultrapassa ${LIMITE_TAMANHO}.`)
  const inicio = new Uint8Array(await blob.slice(0, 65536).arrayBuffer())
  if (inicio.length >= 12 && texto(inicio, 0, 4) === "RIFF" && texto(inicio, 8, 12) === "WAVE")
    return wav(blob, inicio)
  if (texto(inicio, 0, 4) === "OggS") {
    const prefixo = new TextDecoder("latin1").decode(inicio)
    if (prefixo.includes("OpusHead")) return { formato: "OGG", mime: 'audio/ogg; codecs="opus"' }
    if (prefixo.includes("vorbis")) return { formato: "OGG", mime: 'audio/ogg; codecs="vorbis"' }
    throw new Error("Este OGG não contém áudio Opus ou Vorbis.")
  }
  if (inicio[0] === 0x1a && inicio[1] === 0x45 && inicio[2] === 0xdf && inicio[3] === 0xa3) {
    const prefixo = new TextDecoder("latin1").decode(inicio)
    if (prefixo.includes("webm") && prefixo.includes("A_OPUS"))
      return { formato: "WebM", mime: 'audio/webm; codecs="opus"' }
    if (prefixo.includes("webm") && prefixo.includes("A_VORBIS"))
      return { formato: "WebM", mime: 'audio/webm; codecs="vorbis"' }
    throw new Error("Este WebM não contém áudio Opus ou Vorbis.")
  }
  const camadaMpeg = (inicio[1] >> 1) & 3
  if (
    texto(inicio, 0, 3) === "ID3" ||
    (inicio[0] === 0xff && (inicio[1] & 0xe0) === 0xe0 && camadaMpeg === 1)
  ) {
    return { formato: "MP3", mime: "audio/mpeg" }
  }
  throw new Error("Formato não reconhecido. Use WAV PCM, MP3, OGG ou WebM compatível.")
}

export async function lerDuracao(blob: Blob, mime: string, sinal: AbortSignal): Promise<number> {
  const player = new Audio()
  if (!player.canPlayType(mime))
    throw new Error("Este navegador não oferece suporte ao codec do arquivo.")
  sinal.throwIfAborted()
  const url = URL.createObjectURL(blob.slice(0, blob.size, mime.split(";")[0]))
  try {
    return await new Promise<number>((resolve, reject) => {
      const limpar = () => {
        clearTimeout(prazo)
        sinal.removeEventListener("abort", cancelar)
        player.onloadedmetadata = null
        player.onerror = null
      }
      const falhar = () => {
        limpar()
        reject(new Error("Não foi possível ler a duração e o codec do arquivo."))
      }
      const cancelar = () => {
        limpar()
        reject(sinal.reason)
      }
      const prazo = setTimeout(falhar, 5000)
      sinal.addEventListener("abort", cancelar, { once: true })
      player.onerror = falhar
      player.onloadedmetadata = () => {
        limpar()
        if (!Number.isFinite(player.duration) || player.duration <= 0) {
          reject(
            new Error(
              "O arquivo não informa uma duração finita. Exporte com metadados ou converta para WAV.",
            ),
          )
        } else resolve(player.duration)
      }
      player.preload = "metadata"
      player.src = url
    })
  } finally {
    player.removeAttribute("src")
    player.load()
    URL.revokeObjectURL(url)
  }
}

import { LIMITE_DURACAO, LIMITE_TAMANHO, MAX_BYTES, MAX_SEGUNDOS } from "./formatos"

export type EntradaMicrofone = { stream: MediaStream; soltar(): void }

export class Microfone {
  private entradas = new Map<
    string,
    { acesso: Promise<MediaStream>; usuarios: number; stream?: MediaStream }
  >()

  private solicitar: (id: string) => Promise<MediaStream>

  constructor(solicitar: (id: string) => Promise<MediaStream>) {
    this.solicitar = solicitar
  }

  async adquirir(id: string): Promise<EntradaMicrofone> {
    let entrada = this.entradas.get(id)
    if (!entrada) {
      entrada = { acesso: this.solicitar(id), usuarios: 0 }
      this.entradas.set(id, entrada)
    }
    const recurso = entrada
    recurso.usuarios++
    let ativa = true
    const soltar = () => {
      if (!ativa) return
      ativa = false
      if (--recurso.usuarios) return
      if (this.entradas.get(id) === recurso) this.entradas.delete(id)
      recurso.stream?.getTracks().forEach((track) => track.stop())
    }
    try {
      const stream = await recurso.acesso
      recurso.stream = stream
      return { stream, soltar }
    } catch (erro) {
      soltar()
      throw erro
    }
  }
}

export type Gravacao = { concluir(): void; cancelar(): void }

export function gravarNavegador(
  stream: MediaStream,
  aoConcluir: (blob: Blob, motivo: string) => void,
  aoFalhar: (erro: Error) => void,
): Gravacao {
  if (typeof MediaRecorder === "undefined")
    throw new Error("A gravação de áudio não está disponível neste navegador.")
  const mimeType = [
    "audio/webm;codecs=opus",
    "audio/ogg;codecs=opus",
    "audio/webm",
    "audio/ogg",
  ].find((tipo) => MediaRecorder.isTypeSupported(tipo))
  if (!mimeType) throw new Error("O navegador não oferece um formato de gravação compatível.")
  const recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 128000 })
  let partes: Blob[] = []
  let bytes = 0
  let motivo = ""
  let ativo = true
  let fim: ReturnType<typeof setTimeout> | undefined
  let prazo: ReturnType<typeof setTimeout> | undefined

  function limpar() {
    ativo = false
    clearTimeout(prazo)
    clearTimeout(fim)
    recorder.ondataavailable = recorder.onstop = recorder.onerror = null
    partes = []
  }
  function falhar(erro: Error) {
    if (!ativo) return
    cancelar()
    aoFalhar(erro)
  }
  function concluir() {
    if (!ativo || recorder.state === "inactive") return
    try {
      recorder.stop()
      fim = setTimeout(() => falhar(new Error("O gravador não retornou o trecho final.")), 4000)
    } catch {
      falhar(new Error("Não foi possível finalizar a gravação."))
    }
  }
  function cancelar() {
    limpar()
    if (recorder.state !== "inactive") {
      try {
        recorder.stop()
      } catch {
        /* O estado pode mudar durante o encerramento. */
      }
    }
  }

  recorder.ondataavailable = (evento) => {
    if (!ativo || !evento.data.size) return
    if (bytes + evento.data.size > MAX_BYTES) {
      falhar(new Error(`A gravação excedeu ${LIMITE_TAMANHO} e foi descartada.`))
      return
    }
    bytes += evento.data.size
    partes.push(evento.data)
  }
  recorder.onerror = () => falhar(new Error("A gravação foi interrompida pelo navegador."))
  recorder.onstop = () => {
    if (!ativo) return
    const blob = new Blob(partes, { type: recorder.mimeType })
    limpar()
    aoConcluir(blob, motivo)
  }
  try {
    recorder.start(250)
    prazo = setTimeout(() => {
      motivo = `Limite de ${LIMITE_DURACAO} atingido.`
      concluir()
    }, MAX_SEGUNDOS * 1000)
  } catch (erro) {
    limpar()
    throw erro
  }
  return { concluir, cancelar }
}

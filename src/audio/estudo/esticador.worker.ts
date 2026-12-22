import { esticar } from "./time-stretch"

self.onmessage = (
  evento: MessageEvent<{ canais: Float32Array[]; taxa: number; velocidade: number }>,
) => {
  try {
    const { canais, taxa, velocidade } = evento.data
    const pcm = esticar(canais, taxa, velocidade)
    self.postMessage({ pcm }, { transfer: pcm.map((canal) => canal.buffer) })
  } catch (erro) {
    self.postMessage({
      erro: erro instanceof Error ? erro.message : "Falha no processamento de áudio.",
    })
  }
}

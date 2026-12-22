import type { Regiao } from "./regiao"
import { tamanhoPreparacao } from "./time-stretch"

export function prepararPitch(
  buffer: AudioBuffer,
  regiao: Regiao,
  velocidade: number,
  sinal: AbortSignal,
) {
  tamanhoPreparacao(
    regiao.fim - regiao.inicio,
    buffer.numberOfChannels,
    buffer.sampleRate,
    velocidade,
  )
  sinal.throwIfAborted()
  const canais = Array.from({ length: buffer.numberOfChannels }, (_, i) =>
    buffer.getChannelData(i).slice(regiao.inicio, regiao.fim),
  )
  const worker = new Worker(new URL("./esticador.worker.ts", import.meta.url), { type: "module" })
  return new Promise<Float32Array<ArrayBuffer>[]>((resolve, reject) => {
    const liberar = () => {
      worker.terminate()
      sinal.removeEventListener("abort", cancelar)
    }
    const cancelar = () => {
      liberar()
      reject(sinal.reason)
    }
    sinal.addEventListener("abort", cancelar, { once: true })
    worker.onerror = () => {
      liberar()
      reject(new Error("O processamento em segundo plano falhou."))
    }
    worker.onmessageerror = () => {
      liberar()
      reject(new Error("A resposta do processamento é inválida."))
    }
    worker.onmessage = ({ data }) => {
      liberar()
      if (data.erro) reject(new Error(data.erro))
      else resolve(data.pcm)
    }
    try {
      worker.postMessage(
        { canais, taxa: buffer.sampleRate, velocidade },
        canais.map((canal) => canal.buffer),
      )
    } catch (erro) {
      liberar()
      reject(erro)
    }
  })
}

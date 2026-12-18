import { vi } from "vitest"

import { type PlataformaAudio } from "../../src/audio/sessao/SessaoAudio"

export function pendente<T>() {
  let resolver!: (valor: T) => void
  const promessa = new Promise<T>((resolve) => {
    resolver = resolve
  })
  return { promessa, resolver }
}

export function entradaFalsa() {
  const leitor = new EventTarget() as MediaStreamTrack
  Object.defineProperty(leitor, "readyState", { configurable: true, value: "live" })
  leitor.stop = vi.fn()
  const stream = {
    getTracks: () => [leitor],
    getAudioTracks: () => [leitor],
  } as unknown as MediaStream
  return { leitor, stream }
}

export function bufferFalso(duracao = 2, canais = 1) {
  const pcm = new Float32Array(960)
  pcm[0] = -0.3
  pcm[1] = 0.3
  return {
    duration: duracao,
    length: pcm.length,
    sampleRate: 48000,
    numberOfChannels: canais,
    getChannelData: () => pcm,
  } as unknown as AudioBuffer
}

export function plataformaFalsa() {
  const entrada = entradaFalsa()
  const fontes: Array<{
    start: ReturnType<typeof vi.fn>
    stop: ReturnType<typeof vi.fn>
    onended: (() => void) | null
    disconnect: ReturnType<typeof vi.fn>
  }> = []
  const estado = { currentTime: 0 }
  const medidor = {
    fftSize: 4096,
    connect: vi.fn(),
    disconnect: vi.fn(),
    getFloatTimeDomainData: vi.fn(),
  }
  const silencio = { gain: { value: 1 }, connect: vi.fn(), disconnect: vi.fn() }
  const noEntrada = { connect: vi.fn(), disconnect: vi.fn() }
  const ctx = {
    ...estado,
    state: "running",
    sampleRate: 48000,
    destination: {},
    resume: vi.fn(async () => {}),
    close: vi.fn(async () => {}),
    createGain: vi.fn(() => silencio),
    createAnalyser: vi.fn(() => medidor),
    createMediaStreamSource: vi.fn(() => noEntrada),
    decodeAudioData: vi.fn(async (_dados: ArrayBuffer) => bufferFalso()),
    createBufferSource: vi.fn(() => {
      const fonte = {
        start: vi.fn(),
        stop: vi.fn(),
        disconnect: vi.fn(),
        connect: vi.fn(),
        onended: null,
      }
      fontes.push(fonte)
      return fonte
    }),
  }
  const concluir = vi.fn()
  const cancelar = vi.fn()
  const plataforma: PlataformaAudio = {
    contexto: vi.fn(() => ctx as unknown as AudioContext),
    solicitar: vi.fn(async () => entrada.stream),
    gravar: vi.fn(() => ({ concluir, cancelar })),
    duracao: vi.fn(async () => 0.5),
    agora: () => 10,
  }
  return { ctx, plataforma, entrada, fontes, noEntrada, medidor, silencio, concluir, cancelar }
}

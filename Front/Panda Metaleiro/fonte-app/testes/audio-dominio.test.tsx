// @vitest-environment node
import { describe, expect, test, vi } from "vitest"

import {
  cordas,
  criarEstimador,
  filtroEstavel,
  medirAfinacao,
  nomeNota,
} from "../src/audio/afinador/pitch"
import { MAX_BYTES, inspecionarMidia, validarPCM } from "../src/audio/navegador/formatos"
import { medirNivel } from "../src/audio/visualizacao/Medidor"
import { wavPCM } from "./fixtures/audio"

const freqs = cordas.map((midi) => 440 * 2 ** ((midi - 69) / 12))
function seno(hz: number, taxa: number, quadro = 0, harmonicos = false) {
  return Float32Array.from({ length: 4096 }, (_, i) => {
    const x = (2 * Math.PI * hz * (i + quadro * taxa * 0.048)) / taxa
    return harmonicos
      ? 0.22 * Math.sin(x) + 0.15 * Math.sin(2 * x) + 0.06 * Math.sin(3 * x)
      : 0.26 * Math.sin(x)
  })
}

describe("análise monofônica", () => {
  test.each([44100, 48000, 96000])(
    "mede as cordas E2–E4 a %i Hz, com harmônicos e silêncio",
    (taxa) => {
      const medir = criarEstimador(taxa, 4096)
      const erros = freqs.map((hz, i) => {
        const leitura = medir(seno(hz, taxa, i, true))
        expect(leitura).not.toBeNull()
        const afinacao = medirAfinacao(leitura!, 440, null)
        expect(afinacao.nota).toBe(nomeNota(cordas[i]))
        expect(leitura!.confianca).toBeGreaterThan(0.85)
        return Math.abs(afinacao.cents)
      })
      expect(Math.max(...erros)).toBeLessThan(5)
      expect(medir(new Float32Array(4096))).toBeNull()
      expect(medir(new Float32Array(4096).fill(0.12))).toBeNull()
    },
  )

  test("estabiliza em três janelas e retorna ao silêncio sem nota residual", () => {
    const medir = criarEstimador(48000, 4096)
    const estabilizar = filtroEstavel()
    const leituras = Array.from({ length: 3 }, (_, i) =>
      estabilizar(medir(seno(freqs[0], 48000, i))),
    )
    expect(leituras.slice(0, 2)).toEqual([null, null])
    expect(leituras[2]?.hz).toBeCloseTo(freqs[0], 1)
    expect(estabilizar(null)).toBeNull()
    expect(estabilizar({ hz: freqs[0], confianca: 1 })).toBeNull()
  })

  test("aplica calibração A4 e respeita a corda manual", () => {
    const hz = 442 * 2 ** ((40 - 69) / 12)
    expect(medirAfinacao({ hz, confianca: 1 }, 442, 40).cents).toBeCloseTo(0, 5)
    expect(medirAfinacao({ hz: 110, confianca: 1 }, 440, 40).cents).toBeCloseTo(500, 5)
  })

  test("calcula RMS, pico e dBFS a partir da mesma janela", () => {
    expect(medirNivel(new Float32Array([0.5, -0.5]))).toEqual({
      rms: 0.5,
      pico: 0.5,
      db: 20 * Math.log10(0.5),
    })
    expect(medirNivel(new Float32Array(16))).toEqual({ rms: 0, pico: 0, db: -Infinity })
  })
})

describe("fronteira de mídia", () => {
  test("valida WAV por assinatura, duração e canais, independentemente da extensão", async () => {
    const wav = new File([wavPCM({ canais: 2, taxa: 44100 })], "falso.mp3")
    expect(await inspecionarMidia(wav)).toMatchObject({ formato: "WAV", canais: 2, segundos: 0.5 })
  })

  test("recusa arquivo vazio, cabeçalho truncado, tamanho, canal extra e orçamento de PCM", async () => {
    await expect(inspecionarMidia(new Blob())).rejects.toThrow("vazio")
    const wav = new Blob([wavPCM()])
    await expect(inspecionarMidia(wav.slice(0, 43))).rejects.toThrow(/incompleto/)
    await expect(inspecionarMidia({ size: MAX_BYTES + 1 } as Blob)).rejects.toThrow("64 MiB")
    await expect(inspecionarMidia(new Blob([wavPCM({ canais: 3 })]))).rejects.toThrow("dois canais")
    expect(() => validarPCM(361, 1, 48000)).toThrow("6 minutos")
    expect(() => validarPCM(360, 2, 96000)).toThrow("memória")
  })

  test("identifica codecs de áudio antes de tentar decodificar", async () => {
    expect(await inspecionarMidia(new Blob(["ID3"]))).toMatchObject({ formato: "MP3" })
    expect(await inspecionarMidia(new Blob(["OggS", "OpusHead"]))).toMatchObject({
      mime: 'audio/ogg; codecs="opus"',
    })
    expect(
      await inspecionarMidia(
        new Blob([new Uint8Array([0x1a, 0x45, 0xdf, 0xa3]), "webm", "A_VORBIS"]),
      ),
    ).toMatchObject({ mime: 'audio/webm; codecs="vorbis"' })
    await expect(inspecionarMidia(new Blob(["OggS", "Speex"]))).rejects.toThrow("Opus ou Vorbis")
    await expect(inspecionarMidia(new Blob(["falso"]))).rejects.toThrow("Formato")
  })
})

test("aceita musica de seis minutos dentro dos novos limites de PCM", () => {
  expect(MAX_BYTES).toBe(64 * 1024 * 1024)
  expect(() => validarPCM(360, 2, 48000)).not.toThrow()
  expect(() => validarPCM(360.001, 2, 48000)).toThrow("6 minutos")
})

test("modo gateway dobra tamanho, duracao e memoria para musicas locais", async () => {
  vi.stubEnv("MODE", "gateway")
  vi.resetModules()
  try {
    const limites = await import("../src/audio/navegador/formatos")
    expect(limites.MAX_BYTES).toBe(4 * 1024 * 1024 * 1024)
    expect(limites.MAX_SEGUNDOS).toBe(14400)
    expect(limites.LIMITE_TAMANHO).toBe("4 GiB")
    expect(() => limites.validarPCM(14400, 2, 48000)).not.toThrow()
    expect(() => limites.validarPCM(14400.001, 2, 48000)).toThrow("4 horas")
  } finally {
    vi.unstubAllEnvs()
    vi.resetModules()
  }
})

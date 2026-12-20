// @vitest-environment node
import { describe, expect, test } from "vitest"

import { criarEstimador } from "../src/audio/afinador/pitch"
import { adaptarPreset, esquemaPresetEstudo, identificar } from "../src/audio/estudo/preset"
import { type Ajuste, frameDaPosicao, pulso, validarAjuste } from "../src/audio/estudo/regiao"
import { esticar, tamanhoPreparacao } from "../src/audio/estudo/time-stretch"
import type { Take } from "../src/audio/sessao/SessaoAudio"
import { esquemaPreset, presetsIniciais } from "../src/modulos/tutor/presets/esquemas"

const ajuste: Ajuste = {
  regiao: { inicio: 11, fim: 807 },
  modo: "taxa",
  bpm: 96,
  compasso: "4/4",
  contagem: "4",
  repetir: true,
  cliques: 50,
  velocidade: 100,
}
const take: Take = {
  id: 1,
  nome: "teste.wav",
  taxa: 48000,
  duracao: 60,
  canais: 1,
  formato: "WAV",
  origem: "arquivo",
  picos: [new Float32Array([0.25, -0.3])],
}

describe("transporte de estudo", () => {
  test("aplica [início, fim) durante 100 voltas e termina no fim no modo linear", () => {
    const tamanho = 796
    for (let i = 1; i <= 100; i++) {
      expect(frameDaPosicao(ajuste, 11, i * tamanho - 1)).toBe(806)
      expect(frameDaPosicao(ajuste, 11, i * tamanho)).toBe(11)
    }
    expect(frameDaPosicao({ ...ajuste, repetir: false }, 11, 900)).toBe(807)
  })

  test("rejeita inversão, valores fracionários, extrapolação e taxa incompatível com pitch lock", () => {
    expect(() => validarAjuste({ ...ajuste, regiao: { inicio: 8, fim: 7 } }, 901)).toThrow()
    expect(() => validarAjuste({ ...ajuste, regiao: { inicio: 8.5, fim: 81 } }, 901)).toThrow()
    expect(() => validarAjuste(ajuste, 400)).toThrow(/ultrapassa/)
    expect(() => validarAjuste({ ...ajuste, velocidade: 140, modo: "pitch-lock" }, 901)).toThrow(
      /75%/,
    )
  })

  test("escala a batida pela velocidade e interpreta 6/8 em dois pulsos", () => {
    expect(pulso(ajuste)).toEqual({ segundos: 0.625, porCompasso: 4 })
    expect(pulso({ ...ajuste, velocidade: 125, compasso: "6/8" })).toEqual({
      segundos: 0.5,
      porCompasso: 2,
    })
    expect(pulso({ ...ajuste, compasso: "3/4" }).porCompasso).toBe(3)
  })

  test("preserva presets da Etapa 3 e converte segundos legados ao aplicar", () => {
    const original = esquemaPreset.parse(presetsIniciais.refrao)
    expect(original.estudo).toBeUndefined()
    const convertido = adaptarPreset(take, { legado: original, nome: original.nome })
    expect(convertido.regiao).toEqual({ inicio: 864000, fim: 2016000 })
    expect(() =>
      adaptarPreset({ ...take, duracao: 20 }, { legado: original, nome: original.nome }),
    ).toThrow(/duração/)
  })

  test("preserva campos v2 no IndexedDB e recalcula os frames para outro take após confirmar", () => {
    const registro = esquemaPresetEstudo.parse({ versao: 2, origem: identificar(take), ajuste })
    const preset = esquemaPreset.parse({ ...presetsIniciais.refrao, estudo: registro })
    expect(preset.estudo).toEqual(registro)
    expect(
      adaptarPreset(
        { ...take, taxa: 96000 },
        { ...{ legado: preset, nome: preset.nome }, estudo: registro },
      ).regiao,
    ).toEqual({ inicio: 22, fim: 1614 })
  })
})

describe("WSOLA", () => {
  test.each([0.75, 1, 1.25])(
    "preserva tom e estéreo e entrega a duração exata a %s×",
    (velocidade) => {
      const taxa = 48000,
        frequencia = 164.81378,
        tamanho = taxa * 2
      const esq = Float32Array.from(
        { length: tamanho },
        (_, i) => Math.sin((Math.PI * 2 * frequencia * i) / taxa) * 0.5,
      )
      const dir = Float32Array.from(esq, (v) => -0.5 * v)
      const [a, b] = esticar([esq, dir], taxa, velocidade)
      expect(a.length).toBe(Math.round(tamanho / velocidade))
      expect(b.length).toBe(a.length)
      for (let i = 2000; i < a.length - 2000; i += 257) expect(b[i]).toBeCloseTo(-0.5 * a[i], 5)
      const estimar = criarEstimador(taxa, 4096)
      for (const i of [9000, Math.floor(a.length / 2), a.length - 6000]) {
        const medicao = estimar(a.subarray(i, i + 4096))
        expect(medicao).not.toBeNull()
        expect(Math.abs(1200 * Math.log2(medicao!.hz / frequencia))).toBeLessThan(10)
      }
    },
  )

  test("limita tempo, taxa e orçamento de buffers", () => {
    expect(() => tamanhoPreparacao(16, 1, 48000, 1)).toThrow()
    expect(() => tamanhoPreparacao(31 * 48000, 1, 48000, 1)).toThrow()
    expect(() => tamanhoPreparacao(30 * 192000, 2, 192000, 0.75)).toThrow(/64 MiB/)
  })
})

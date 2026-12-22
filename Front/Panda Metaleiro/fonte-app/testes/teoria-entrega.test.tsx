import { describe, expect, it } from "vitest"
import { construirEscala, notaParaSemitom, sequenciaParaFrequencias, spell } from "../src/modulos/mochila/dados/teoria"
describe("Entrega integrada — notas locais", () => {
  it.each([["Do", "Dó", 0], ["Re", "Ré", 2], ["Fa", "Fá", 5], ["La", "Lá", 9]])("normaliza %s e %s", (ascii, acentuada, semitom) => {
    expect(notaParaSemitom(String(ascii))).toBe(semitom)
    expect(notaParaSemitom(String(acentuada))).toBe(semitom)
  })
  it("conserva grafia diatonica e acidentes da tonica", () => {
    expect(spell("Dó", 4, 2)).toBe("Mi")
    expect(spell("Fá", 5, 3)).toBe("Si♭")
    expect(construirEscala("Fa♯", "Maior")).toEqual(["Fá♯", "Sol♯", "Lá♯", "Si", "Dó♯", "Ré♯", "Mi♯"])
    expect(spell("Si♭", 4, 2)).toBe("Ré")
  })
  it("nao transforma alias ASCII em Do ao calcular frequencia", () => {
    expect(sequenciaParaFrequencias(["La"], 4)).toEqual([440])
    expect(sequenciaParaFrequencias(["Re"], 4)).toEqual(sequenciaParaFrequencias(["Ré"], 4))
  })
})

import { z } from "zod"

export const modos = ["taxa", "pitch-lock"] as const
export type Modo = (typeof modos)[number]

export const esquemaRegiao = z
  .object({
    inicio: z.number().int().nonnegative(),
    fim: z.number().int().positive(),
  })
  .refine((v) => v.fim > v.inicio, "O fim deve estar depois do início.")
export type Regiao = z.infer<typeof esquemaRegiao>
export const esquemaAjuste = z.object({
  regiao: esquemaRegiao,
  modo: z.enum(modos),
  velocidade: z.number().int().min(25).max(150),
  bpm: z.number().int().min(30).max(300),
  compasso: z.enum(["4/4", "3/4", "6/8"]),
  contagem: z.enum(["0", "2", "4"]),
  repetir: z.boolean(),
  cliques: z.number().int().min(0).max(100),
})
export type Ajuste = z.infer<typeof esquemaAjuste>

export function validarAjuste(original: Ajuste, frames: number): Ajuste {
  const ajuste = esquemaAjuste.parse(original)
  if (ajuste.regiao.fim > frames) throw new Error("A região ultrapassa o take.")
  if (ajuste.modo === "pitch-lock" && (ajuste.velocidade < 75 || ajuste.velocidade > 125)) {
    throw new Error("O pitch lock aceita velocidades de 75% a 125%.")
  }
  return ajuste
}

export function limitarFrame(frame: number, regiao: Regiao) {
  return Math.min(regiao.fim - 1, Math.max(regiao.inicio, Math.round(frame)))
}

export function frameDaPosicao(ajuste: Ajuste, partida: number, avancados: number) {
  const { inicio, fim } = ajuste.regiao
  const atual = Math.max(0, avancados) + partida
  return ajuste.repetir ? inicio + ((atual - inicio) % (fim - inicio)) : Math.min(fim, atual)
}

export function pulso(ajuste: Ajuste) {
  return {
    segundos: 60 / ((ajuste.bpm * ajuste.velocidade) / 100),
    porCompasso: ajuste.compasso === "6/8" ? 2 : Number(ajuste.compasso[0]),
  }
}

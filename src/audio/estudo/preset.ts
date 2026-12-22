import { z } from "zod"

import type { Take } from "../sessao/SessaoAudio"
import { type Ajuste, esquemaAjuste, validarAjuste } from "./regiao"

export const esquemaPresetEstudo = z
  .object({
    versao: z.literal(2),
    origem: z.object({
      nome: z.string().max(255),
      taxa: z.number().int().positive(),
      frames: z.number().int().positive(),
      canais: z.number().int().min(1).max(2),
      assinatura: z.string().regex(/^[0-9a-f]+$/),
    }),
    ajuste: esquemaAjuste,
  })
  .refine(
    (v) => v.ajuste.regiao.fim <= v.origem.frames,
    "A região do preset excede o take de origem.",
  )
export type PresetEstudo = z.infer<typeof esquemaPresetEstudo>
type Legado = Pick<
  Ajuste,
  "bpm" | "cliques" | "compasso" | "contagem" | "repetir" | "velocidade"
> & { inicio: number; fim: number }
export type SugestaoEstudo = { estudo?: PresetEstudo; legado: Legado; nome: string }

export function framesDoTake(take: Take) {
  return Math.round(take.duracao * take.taxa)
}
export function identificar(take: Take): PresetEstudo["origem"] {
  let hash = 2166136261
  for (const canal of take.picos) {
    for (const pico of canal) hash = Math.imul(hash ^ Math.round(pico * 32767), 16777619)
  }
  return {
    nome: take.nome.slice(0, 255),
    taxa: take.taxa,
    frames: framesDoTake(take),
    canais: take.canais,
    assinatura: (hash >>> 0).toString(16),
  }
}

export function adaptarPreset(take: Take, sugestao: SugestaoEstudo): Ajuste {
  const frames = framesDoTake(take)
  const registro = sugestao.estudo
  const origemTaxa = registro?.origem.taxa ?? 1
  const inicio = Math.round(
    ((registro?.ajuste.regiao.inicio ?? sugestao.legado.inicio) / origemTaxa) * take.taxa,
  )
  const fim = Math.round(
    ((registro?.ajuste.regiao.fim ?? sugestao.legado.fim) / origemTaxa) * take.taxa,
  )
  if (inicio >= frames || fim > frames)
    throw new Error("O ajuste excede a duração deste take. Ajuste os marcadores antes de aplicar.")
  const dados = registro?.ajuste ?? { ...sugestao.legado, modo: "taxa" as const }
  return validarAjuste({ ...dados, regiao: { inicio, fim } }, frames)
}

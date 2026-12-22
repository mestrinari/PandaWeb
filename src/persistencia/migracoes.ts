import { z } from "zod"

import { esquemaPreset, esquemaSessao } from "../modulos/tutor/presets/esquemas"
import { VERSAO, envelope } from "./contratos"

const legado = z.object({
  chave: z.string().min(1),
  versao: z.literal(1),
  revisao: z.number().int().nonnegative(),
  atualizadoEm: z.number().int().nonnegative(),
  dados: z.unknown(),
})

export function migrarRegistro(valor: unknown) {
  if (envelope.safeParse(valor).success) return valor
  const anterior = legado.parse(valor)
  const chave = anterior.chave
  const esquema = chave.startsWith("campo/")
        ? esquemaPreset
        : chave === "tutor/sessao"
          ? esquemaSessao
          : null
  return envelope.parse({
    ...anterior,
    versao: VERSAO,
    removido: false,
    dados: esquema ? esquema.parse(anterior.dados) : anterior.dados,
  })
}

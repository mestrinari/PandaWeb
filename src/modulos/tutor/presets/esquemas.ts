import { z } from "zod"

import { esquemaPresetEstudo } from "../../../audio/estudo/preset"

export const esquemaNome = z
  .string()
  .trim()
  .min(1, "Informe um nome.")
  .max(80, "Use até 80 caracteres.")
export const esquemaSessao = z.object({ nome: esquemaNome })
export const esquemaPreset = z
  .object({
    nome: esquemaNome,
    inicio: z.number().int().min(0).max(101),
    fim: z.number().int().min(1).max(102),
    velocidade: z.number().int().min(25).max(150),
    cliques: z.number().int().min(0).max(100),
    bpm: z.number().int().min(30, "Informe de 30 a 300 BPM.").max(300, "Informe de 30 a 300 BPM."),
    compasso: z.enum(["4/4", "3/4", "6/8"]),
    contagem: z.enum(["0", "2", "4"]),
    repetir: z.boolean(),
    estudo: esquemaPresetEstudo.optional(),
  })
  .refine((v) => v.fim > v.inicio, { path: ["fim"], message: "O fim deve ser maior que o início." })

export type Preset = z.infer<typeof esquemaPreset>
export const presetsIniciais: Record<string, Preset> = {
  refrao: {
    nome: "Refrão sem tropeçar",
    inicio: 18,
    fim: 42,
    velocidade: 85,
    cliques: 62,
    bpm: 96,
    compasso: "4/4",
    contagem: "4",
    repetir: true,
  },
  troca: {
    nome: "Troca G → D",
    inicio: 6,
    fim: 12,
    velocidade: 70,
    cliques: 62,
    bpm: 96,
    compasso: "4/4",
    contagem: "4",
    repetir: true,
  },
}

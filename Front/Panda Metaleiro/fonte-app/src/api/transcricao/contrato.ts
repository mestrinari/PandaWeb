import { z } from "zod"

export const idSchema = z.uuid()
export const mimeWav = "audio/wav"
export const capacidadeSchema = z.object({
  nome: z.string().trim().min(1).max(160),
  formato: z.literal(mimeWav),
  maxBytes: z.number().int().min(46),
  maxSegundos: z.number().positive(),
  cancelar: z.boolean(),
  intervaloMs: z.number().int().min(1000).max(30000),
})
export const midiaSchema = z.object({
  takeId: z.number().int().positive(),
  origem: z.enum(["microfone", "arquivo"]),
  formato: z.literal(mimeWav),
  bytes: z.number().int().min(46),
  segundos: z.number().positive(),
})
const segmento = z.object({
  inicio: z.number().nonnegative(),
  fim: z.number().positive(),
  texto: z.string().min(1),
})
const base = z.object({
  id: idSchema,
  tentativa: idSchema,
  revisao: z.number().int().nonnegative(),
  atualizadoEm: z.iso.datetime(),
  segundos: z.number().positive().max(180),
  filaMs: z.number().nonnegative().optional(),
  processamentoMs: z.number().nonnegative().optional(),
})
export const jobSchema = z.discriminatedUnion("estado", [
  base.extend({ estado: z.literal("enfileirado") }),
  base.extend({ estado: z.literal("processando"), progresso: z.number().min(0).max(1).optional() }),
  base.extend({ estado: z.literal("cancelado") }),
  base.extend({ estado: z.literal("falhou"), motivo: z.enum(["motor", "prazo"]) }),
  base
    .extend({
      estado: z.literal("concluido"),
      texto: z.string().max(120000),
      segmentos: z.array(segmento).max(5000),
    })
    .refine(
      (job) =>
        job.segmentos.every(
          (s, i) =>
            s.fim > s.inicio &&
            s.fim <= job.segundos + 0.001 &&
            (i === 0 || s.inicio >= job.segmentos[i - 1].fim - 0.001),
        ),
      "Intervalos inválidos.",
    ),
])

export type Capacidade = z.infer<typeof capacidadeSchema>
export type Midia = z.infer<typeof midiaSchema>
export type Job = z.infer<typeof jobSchema>
export type Envio = { tentativa: string; midia: Midia; audio: Blob }

export interface ServicoTranscricao {
  identidade: string
  destino: string
  capacidade(sinal: AbortSignal): Promise<Capacidade>
  criar(envio: Envio, sinal: AbortSignal): Promise<Job>
  porTentativa(chave: string, sinal: AbortSignal): Promise<Job>
  consultar(id: string, sinal: AbortSignal): Promise<Job>
  cancelar(id: string, sinal: AbortSignal): Promise<Job>
}

export function terminal(job?: Job) {
  return job?.estado === "concluido" || job?.estado === "falhou" || job?.estado === "cancelado"
}

export function conciliar(anterior: Job | undefined, proximo: Job): Job {
  if (!anterior || anterior.id !== proximo.id || terminal(anterior)) return anterior ?? proximo
  if (
    proximo.revisao <= anterior.revisao ||
    Date.parse(proximo.atualizadoEm) < Date.parse(anterior.atualizadoEm)
  )
    return anterior
  if (anterior.estado === "processando" && proximo.estado === "enfileirado") return anterior
  if (
    anterior.estado === "processando" &&
    proximo.estado === "processando" &&
    (proximo.progresso ?? 0) < (anterior.progresso ?? 0)
  )
    return anterior
  return proximo
}

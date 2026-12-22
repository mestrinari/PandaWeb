import { z } from "zod"

export const idSchema = z.uuid()
export const operacaoMusicaSchema = z.enum([
  "tuner",
  "chords",
  "structure",
  "loudness",
  "rhythm",
  "stems",
  "guitar_suggest",
  "guitar_separate",
])
export type OperacaoMusica = z.infer<typeof operacaoMusicaSchema>

export const motorSaudeSchema = z.object({
  ok: z.boolean(),
  status: z.enum(["pronto", "ausente", "erro"]),
  detalhes: z.record(z.string(), z.unknown()),
  avisos: z.array(z.string()),
})

export const saudeLocalSchema = z.object({
  versao: z.number().int(),
  verificadoEm: z.iso.datetime(),
  host: z.string(),
  wslDisponivel: z.boolean(),
  motores: z.record(z.string(), motorSaudeSchema),
})

export const capacidadeMusicaSchema = z.object({
  nome: z.string().trim().min(1).max(160),
  formato: z.literal("audio/wav"),
  maxBytes: z.number().int().positive(),
  maxSegundos: z.number().positive(),
  cancelar: z.boolean(),
  intervaloMs: z.number().int().min(200).max(30000),
  operacoes: z.array(operacaoMusicaSchema),
})

export const takeEnviadoSchema = z.object({
  takeToken: idSchema,
  segundos: z.number().positive(),
  taxa: z.number().int().positive(),
  canais: z.number().int().min(1).max(2),
  bytes: z.number().int().positive(),
})

export const harmoniaResultadoSchema = z.object({
  tonalidade: z.string(),
  acordeBase: z.string(),
  confiancaTonalidade: z.number(),
  acordesDistintos: z.number().int().nonnegative(),
  acordoMedioPct: z.number(),
  sequencia: z.array(
    z.object({
      inicio: z.number(),
      fim: z.number(),
      acorde: z.string(),
      duracao: z.number(),
    }),
  ),
  comparativo: z.array(
    z.object({
      inicio: z.number(),
      fim: z.number(),
      chordino: z.string(),
      btc: z.string(),
      acordoPct: z.number(),
    }),
  ),
  motores: z.object({ chordino: z.boolean(), btc: z.boolean() }),
})

export const estruturaResultadoSchema = z.object({
  engine: z.string(),
  duracao: z.number(),
  gruposDistintos: z.number().int().nonnegative(),
  secoes: z.array(
    z.object({
      id: z.string(),
      grupo: z.string(),
      rotulo: z.string(),
      inicio: z.number(),
      fim: z.number(),
      duracao: z.number(),
    }),
  ),
})

export const loudnessResultadoSchema = z.object({
  schemaVersion: z.number().int().optional(),
  durationSeconds: z.number(),
  integratedLufs: z.number().nullable(),
  samplePeakDbfs: z.number().nullable(),
})

export const afinadorMotorSchema = z.object({
  medianaHz: z.number(),
  nota: z.string(),
  cents: z.number(),
  confiancaMedia: z.number(),
  framesValidos: z.number().int(),
  latenciaMs: z.number(),
})

export const afinadorResultadoSchema = z.object({
  motores: z.record(z.string(), afinadorMotorSchema),
  diferencaCents: z.number().nullable(),
})

export const ritmoResultadoSchema = z.object({
  bpm: z.number(),
  compasso: z.enum(["4/4", "3/4", "6/8"]),
  modo: z.enum(["direct", "hpss"]),
  totalBeats: z.number().int().nonnegative(),
  totalDownbeats: z.number().int().nonnegative(),
  totalOnsets: z.number().int().nonnegative(),
  duracao: z.number(),
  beats: z.array(z.number().nonnegative()).optional().default([]),
  downbeats: z.array(z.number().nonnegative()).optional().default([]),
  trechos: z.array(
    z.object({
      rotulo: z.string(),
      inicio: z.number(),
      fim: z.number(),
      bpm: z.number(),
    }),
  ),
})

export const stemItemSchema = z.object({
  id: z.string(),
  nome: z.string(),
  arquivo: z.string(),
  url: z.string(),
  bytes: z.number().int().nonnegative(),
})

export const stemsResultadoSchema = z.object({
  jobId: idSchema,
  model: z.string(),
  latencyMs: z.number(),
  pasta: z.string(),
  itens: z.array(stemItemSchema),
})

export const guitarSuggestSchema = z.object({
  references: z.array(z.number()).length(4).nullable(),
})

export const guitarSeparateSchema = z.object({
  jobId: idSchema,
  pasta: z.string(),
  itens: z.array(stemItemSchema),
})

export const youtubeResolvidoSchema = z.object({
  streamId: idSchema,
  titulo: z.string(),
  duracao: z.number(),
  streamPath: z.string(),
})

export const youtubeBaixadoSchema = z.object({
  downloadId: idSchema,
  titulo: z.string(),
  arquivo: z.string(),
  mime: z.string(),
  url: z.string(),
})

export const resultadoMusicaSchema = z.object({
  chords: harmoniaResultadoSchema.optional(),
  structure: estruturaResultadoSchema.optional(),
  loudness: loudnessResultadoSchema.optional(),
  tuner: afinadorResultadoSchema.optional(),
  rhythm: ritmoResultadoSchema.optional(),
  stems: stemsResultadoSchema.optional(),
  guitarSuggest: guitarSuggestSchema.optional(),
  guitarSeparate: guitarSeparateSchema.optional(),
  warnings: z.array(z.string()).optional(),
})

const baseJob = z.object({
  id: idSchema,
  tentativa: idSchema,
  operacao: operacaoMusicaSchema,
  revisao: z.number().int().nonnegative(),
  atualizadoEm: z.iso.datetime(),
  filaMs: z.number().nonnegative().optional(),
  processamentoMs: z.number().nonnegative().optional(),
})

export const jobMusicaSchema = z.discriminatedUnion("estado", [
  baseJob.extend({ estado: z.literal("enfileirado") }),
  baseJob.extend({ estado: z.literal("processando") }),
  baseJob.extend({ estado: z.literal("cancelado") }),
  baseJob.extend({
    estado: z.literal("falhou"),
    motivo: z.enum(["motor", "prazo"]),
    detalhe: z.string().optional(),
  }),
  baseJob.extend({ estado: z.literal("concluido"), resultado: resultadoMusicaSchema }),
])

export type SaudeLocal = z.infer<typeof saudeLocalSchema>
export type CapacidadeMusica = z.infer<typeof capacidadeMusicaSchema>
export type TakeEnviado = z.infer<typeof takeEnviadoSchema>
export type HarmoniaResultado = z.infer<typeof harmoniaResultadoSchema>
export type EstruturaResultado = z.infer<typeof estruturaResultadoSchema>
export type LoudnessResultado = z.infer<typeof loudnessResultadoSchema>
export type AfinadorResultado = z.infer<typeof afinadorResultadoSchema>
export type RitmoResultado = z.infer<typeof ritmoResultadoSchema>
export type StemItem = z.infer<typeof stemItemSchema>
export type StemsResultado = z.infer<typeof stemsResultadoSchema>
export type GuitarSuggestResultado = z.infer<typeof guitarSuggestSchema>
export type GuitarSeparateResultado = z.infer<typeof guitarSeparateSchema>
export type YoutubeResolvido = z.infer<typeof youtubeResolvidoSchema>
export type YoutubeBaixado = z.infer<typeof youtubeBaixadoSchema>
export type JobMusica = z.infer<typeof jobMusicaSchema>

export type ArtefatoRef = { jobId: string; arquivo: string }

export interface ServicoMusica {
  destino: string
  saude(atualizar: boolean, sinal: AbortSignal): Promise<SaudeLocal>
  capacidade(sinal: AbortSignal): Promise<CapacidadeMusica>
  enviarTake(wav: Blob, sinal: AbortSignal): Promise<TakeEnviado>
  criarJob(
    operacao: OperacaoMusica,
    takeToken: string,
    tentativa: string,
    config: Record<string, unknown>,
    sinal: AbortSignal,
    artefatoRef?: ArtefatoRef,
  ): Promise<JobMusica>
  consultarJob(id: string, sinal: AbortSignal): Promise<JobMusica>
  cancelarJob(id: string, sinal: AbortSignal): Promise<JobMusica>
  abrirPasta(jobId: string, sinal: AbortSignal): Promise<{ ok: boolean; pasta: string }>
  resolverYoutube(url: string, sinal: AbortSignal): Promise<YoutubeResolvido>
  baixarYoutube(url: string, formato: "mp3" | "wav", sinal: AbortSignal): Promise<YoutubeBaixado>
}

export function jobMusicaTerminal(job?: JobMusica) {
  return job?.estado === "concluido" || job?.estado === "falhou" || job?.estado === "cancelado"
}

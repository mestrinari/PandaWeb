import { z } from "zod";

export const EstadoAnaliseSchema = z.union([
  z.literal("pendente"),
  z.literal("processando"),
  z.literal("concluido"),
  z.literal("erro"),
  z.string(),
]);

export const ReferenciaAnaliseSchema = z.object({
  tonalidade: z.string().min(1),
  versao: z.number().int().nonnegative(),
});

export const NotaTranscritaSchema = z.object({
  notaOriginal: z.string().min(1),
  midi: z.number().int().min(0).max(127),
  oitava: z.number().int().min(-1).max(10),
  inicio: z.number().nonnegative(),
  fim: z.number().nonnegative(),
});

export const SegmentoChordinoSchema = z.object({
  inicio: z.number().nonnegative(),
  fim: z.number().nonnegative(),
  rotuloOriginal: z.string().min(1),
  notasTranscritas: z.array(NotaTranscritaSchema),
});

export const BlocoChordinoSchema = z.object({
  estado: EstadoAnaliseSchema,
  segmentos: z.array(SegmentoChordinoSchema),
});

export const AnaliseMusicalResponseSchema = z.object({
  analiseId: z.string().uuid(),
  estado: EstadoAnaliseSchema,
  referencia: ReferenciaAnaliseSchema,
  chordino: BlocoChordinoSchema,
});

export type EstadoAnalise = z.infer<typeof EstadoAnaliseSchema>;
export type ReferenciaAnalise = z.infer<typeof ReferenciaAnaliseSchema>;
export type NotaTranscrita = z.infer<typeof NotaTranscritaSchema>;
export type SegmentoChordino = z.infer<typeof SegmentoChordinoSchema>;
export type BlocoChordino = z.infer<typeof BlocoChordinoSchema>;
export type AnaliseMusicalResponse = z.infer<typeof AnaliseMusicalResponseSchema>;

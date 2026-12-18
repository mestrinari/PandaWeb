import { z } from "zod"

export const anotacaoSchema = z.object({
  publicId: z.string().uuid(),
  titulo: z.string().nullable(),
  texto: z.string(),
  criadoEm: z.string(),
  atualizadoEm: z.string(),
  arquivadoEm: z.string().nullable(),
  versao: z.string(),
})
export type Anotacao = z.infer<typeof anotacaoSchema>
export type SessaoAnotacoes = Readonly<{
  uid: string
  projeto: string
  ambiente: string
  obterToken: (renovar?: boolean) => Promise<string>
}>
export const particaoSessao = (s: SessaoAnotacoes) => JSON.stringify([s.projeto, s.ambiente, s.uid])
export const comandoSchema = z.object({
  chave: z.string().uuid(),
  metodo: z.enum(["POST", "PATCH", "PUT", "DELETE"]),
  titulo: z.string().nullable(),
  texto: z.string(),
  versao: z.string().nullable(),
  arquivado: z.boolean(),
})
export type Comando = z.infer<typeof comandoSchema>
export const rascunhoSchema = z
  .object({
    chave: z.string(),
    particao: z.string(),
    publicId: z.string().uuid(),
    titulo: z.string().nullable(),
    texto: z.string(),
    versao: z.string().nullable(),
    arquivadoEm: z.string().nullable(),
    revisao: z.number().int(),
    alterado: z.boolean(),
    excluido: z.boolean(),
    pendente: comandoSchema.nullable(),
    conflito: anotacaoSchema.nullable(),
    erro: z.string().nullable(),
    tentativas: z.number().int().nonnegative().optional(),
    proximaTentativa: z.number().optional(),
    retryObrigatorioAte: z.number().optional(),
  })
  .strict()
export type Rascunho = z.infer<typeof rascunhoSchema>
export const chaveRascunho = (particao: string, id: string) => JSON.stringify([particao, id])

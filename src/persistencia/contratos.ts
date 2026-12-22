import { z } from "zod"

export const VERSAO = 2
export const BANCO = "panda-metaleiro"
export const REGISTROS = "registros"
export const HISTORICO = "historico"

export const envelope = z.object({
  chave: z.string().min(1),
  versao: z.literal(VERSAO),
  revisao: z.number().int().nonnegative(),
  atualizadoEm: z.number().int().nonnegative(),
  removido: z.boolean(),
  dados: z.unknown(),
})

export type Registro<T> = Omit<z.infer<typeof envelope>, "dados"> & { dados: T | null }
export type Evento = {
  id?: number
  chave: string
  acao: "salvar" | "renomear" | "excluir"
  instante: number
  nome: string
}

export class ConflitoDeRevisao extends Error {
  constructor() {
    super("O registro foi alterado em outra aba.")
  }
}

export type Repositorio = {
  ler<T>(chave: string, schema: z.ZodType<T>): Promise<Registro<T> | null>
  listar<T>(prefixo: string, schema: z.ZodType<T>): Promise<Registro<T>[]>
  gravar<T>(
    chave: string,
    schema: z.ZodType<T>,
    dados: T | null,
    revisao: number,
    evento?: Omit<Evento, "chave" | "instante">,
  ): Promise<Registro<T>>
  historico(): Promise<Evento[]>
  limparHistorico(): Promise<void>
}

export function validarRegistro<T>(valor: unknown, schema: z.ZodType<T>): Registro<T> {
  const r = envelope.parse(valor)
  return { ...r, dados: r.removido ? null : schema.parse(r.dados) }
}

export function conflitos(revisao: number, anterior?: unknown) {
  if ((anterior === undefined ? 0 : envelope.parse(anterior).revisao) !== revisao) {
    throw new ConflitoDeRevisao()
  }
}

export function tornarRegistro<T>(
  chave: string,
  schema: z.ZodType<T>,
  dados: T | null,
  revisao: number,
): Registro<T> {
  return {
    chave,
    versao: VERSAO,
    revisao: revisao + 1,
    atualizadoEm: Date.now(),
    removido: dados === null,
    dados: dados === null ? null : schema.parse(dados),
  }
}

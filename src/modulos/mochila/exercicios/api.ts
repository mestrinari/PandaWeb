import { z } from "zod"

import type { SessaoAnotacoes } from "../anotacoes/contratos"
import { transporteEstudo } from "../sincronizacao/transporte"

const uuid = z.uuid()
const resumo = z.object({
  publicId: uuid,
  origem: z.enum(["OFICIAL", "PESSOAL"]),
  codigo: z.string().nullable(),
  categoriaId: z.number().int().positive(),
  titulo: z.string(),
  descricao: z.string().nullable(),
  objetivo: z.string().nullable().optional(),
  duracaoSegundos: z.number().int().nonnegative().nullable(),
  bpm: z.number().int().positive().nullable(),
  ativo: z.boolean(),
  atualizadoEm: z.string(),
  versao: z.string(),
})
const blocoResumo = z.object({
  publicId: uuid,
  tipoConteudoId: z.number().int(),
  titulo: z.string().nullable(),
  ordem: z.number().int().positive(),
})
export const blocoSchema = blocoResumo.extend({ conteudo: z.string() })
const detalhe = z.object({
  ficha: resumo,
  objetivo: z.string().nullable(),
  criadoEm: z.string(),
  instrumentoIds: z.array(z.number().int().positive()),
  estiloMusicalIds: z.array(z.number().int().positive()),
  conteudos: z.array(blocoResumo),
})
export type Exercicio = z.infer<typeof detalhe>
export type ResumoExercicio = z.infer<typeof resumo>
export type Bloco = z.infer<typeof blocoSchema>
export type Referencia = {
  id: number
  nome: string
  codigo: string
  ativo: boolean
  descricao: string | null
}
export type EnvioExercicio = {
  metodo: "POST" | "PATCH" | "PUT" | "DELETE"
  rota: string
  corpo?: unknown
  versao?: string
  chave: string
  dependeDe?: string
  atividadeOrigem?: string
  baseAtividade?: Record<string, unknown>
}
export class ErroExercicio extends Error {
  readonly status: number

  constructor(
    status: number,
    mensagem: string,
  ) {
    super(mensagem)
    this.status = status
  }
}
export function criarApiExercicios(sessao: SessaoAnotacoes, signal: AbortSignal) {
  async function requisitar(rota: string, metodo = "GET", corpo?: unknown, envio?: EnvioExercicio) {
    const r = await transporteEstudo(sessao, signal, rota, metodo, corpo, envio)
    if (!r.ok)
      throw new ErroExercicio(
        r.status,
        r.status === 412
          ? "A ficha foi alterada. Sua edição continua no formulário; releia a ficha antes de enviar uma nova operação."
          : r.status === 404
            ? "Exercício indisponível ou sem acesso."
            : "Não foi possível confirmar a operação (" + r.status + ").",
      )
    return r.json()
  }
  return {
    provisionar: () => requisitar("usuarios/me/provisionar", "POST"),
    listar: async (pagina: number, origem: string, busca: string, incluirInativos: boolean) =>
      z
        .object({
          itens: z.array(resumo),
          total: z.number().int(),
          pagina: z.number().int(),
          tamanho: z.number().int(),
        })
        .parse(
          await requisitar(
            "exercicios?" +
              new URLSearchParams({
                pagina: String(pagina),
                origem,
                busca,
                incluirInativos: String(incluirInativos),
              }),
          ),
        ),
    obter: async (id: string) => detalhe.parse(await requisitar("exercicios/" + id)),
    conteudos: async (id: string) =>
      z.array(blocoSchema).parse(await requisitar("exercicios/" + id + "/conteudos")),
    catalogo: async (nome: string): Promise<Referencia[]> =>
      z
        .array(
          z.object({
            id: z.number().int().positive(),
            nome: z.string(),
            codigo: z.string(),
            ativo: z.boolean(),
            descricao: z.string().nullable(),
          }),
        )
        .parse(await requisitar("catalogos/" + nome)),
    enviar: async (envio: EnvioExercicio) =>
      z
        .object({ operacaoId: uuid, recursoPublicId: uuid, status: z.enum(["OK", "CRIADO"]) })
        .parse(await requisitar(envio.rota, envio.metodo, envio.corpo, envio)),
  }
}

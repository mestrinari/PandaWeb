import { z } from "zod"

import type { SessaoAnotacoes } from "../anotacoes/contratos"
import type { EnvioExercicio, Referencia } from "../exercicios/api"
import { transporteEstudo } from "../sincronizacao/transporte"

const resumo = z.object({
  publicId: z.uuid(),
  tipoPlanoId: z.number().int().positive(),
  titulo: z.string(),
  ativo: z.boolean(),
  dataInicio: z.string().nullable(),
  dataFim: z.string().nullable(),
  fusoHorario: z.string().nullable(),
  arquivadoEm: z.string().nullable(),
  atualizadoEm: z.string(),
  versao: z.string(),
  duracaoPrevistaSegundos: z.number().nonnegative(),
})
const atividade = z.object({
  publicId: z.uuid(),
  vinculada: z.boolean(),
  exercicioPublicId: z.uuid().nullable(),
  exercicioDisponivel: z.boolean(),
  titulo: z.string(),
  descricao: z.string().nullable(),
  duracaoSegundos: z.number().int().nonnegative().nullable(),
  bpm: z.number().int().positive().nullable(),
  ordem: z.number().int().positive(),
})
const slot = z.object({
  publicId: z.uuid(),
  diaSemana: z.number().int().min(1).max(7),
  horario: z.string().nullable(),
  ativo: z.boolean(),
})
const detalhe = z.object({
  plano: resumo,
  descricao: z.string().nullable(),
  objetivo: z.string().nullable(),
  criadoEm: z.string(),
  instrumentoIds: z.array(z.number().int()),
  estiloMusicalIds: z.array(z.number().int()),
  atividades: z.array(atividade),
  agenda: z.array(slot),
})
export type Plano = z.infer<typeof detalhe>
export type AtividadePlano = z.infer<typeof atividade>
export type SlotPlano = z.infer<typeof slot>
export type ResumoPlano = z.infer<typeof resumo>
export type EnvioPlano = EnvioExercicio
export class ErroPlano extends Error {
  readonly status: number

  constructor(
    status: number,
    mensagem: string,
  ) {
    super(mensagem)
    this.status = status
  }
}
export function criarApiPlanos(sessao: SessaoAnotacoes, signal: AbortSignal) {
  async function request(rota: string, metodo = "GET", corpo?: unknown, envio?: EnvioPlano) {
    const r = await transporteEstudo(sessao, signal, rota, metodo, corpo, envio)
    if (!r.ok) {
      let mensagem = ""
      try {
        const erro = await r.json()
        if (typeof erro.mensagem === "string" && erro.mensagem.length <= 500)
          mensagem = erro.mensagem
      } catch {
        /* resposta sem envelope */
      }
      throw new ErroPlano(
        r.status,
        r.status === 412
          ? "O plano foi alterado. Seu formulário foi preservado; releia explicitamente antes de enviar outra edição."
          : mensagem ||
              (r.status === 409
                ? "Identidade, operação ou slot já utilizado. Uma regra inativa também ocupa seu horário."
                : r.status === 422
                  ? "Regra do plano ou referência indisponível. Confira modalidade, atividades e agenda."
                  : "Operação não confirmada (" + r.status + "). Confira os campos e a conexão."),
      )
    }
    return r.json()
  }
  return {
    provisionar: () => request("usuarios/me/provisionar", "POST"),
    listar: async (pagina: number, estado: string, inativos: boolean) =>
      z
        .object({
          itens: z.array(resumo),
          total: z.number().int(),
          pagina: z.number().int(),
          tamanho: z.number().int(),
        })
        .parse(
          await request(
            "planos-estudo?" +
              new URLSearchParams({
                pagina: String(pagina),
                estado,
                incluirInativos: String(inativos),
              }),
          ),
        ),
    obter: async (id: string) => detalhe.parse(await request("planos-estudo/" + id)),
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
        .parse(await request("catalogos/" + nome)),
    exercicios: async (pagina = 1) =>
      z
        .object({
          total: z.number().int().optional(),
          itens: z.array(
            z.object({
              publicId: z.uuid(),
              titulo: z.string(),
              bpm: z.number().nullable(),
              duracaoSegundos: z.number().nullable(),
            }),
          ),
        })
        .parse(await request("exercicios?tamanho=100&pagina=" + pagina)),
    enviar: async (envio: EnvioPlano) =>
      z
        .object({
          operacaoId: z.uuid(),
          recursoPublicId: z.uuid(),
          status: z.enum(["CRIADO", "OK"]),
        })
        .parse(await request(envio.rota, envio.metodo, envio.corpo, envio)),
  }
}

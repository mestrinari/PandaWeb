import { z } from "zod"

import {
  type Envio,
  type ServicoTranscricao,
  capacidadeSchema,
  idSchema,
  jobSchema,
  midiaSchema,
  mimeWav,
} from "./contrato"

const mensagens: Record<number, string> = {
  400: "O serviço rejeitou os dados do pedido. Confira o take e tente novamente.",
  401: "A sessão do serviço expirou. Reconecte para consultar ou enviar.",
  403: "A origem não foi autorizada pelo serviço de transcrição.",
  404: "Não há registro dessa tentativa. Aguarde e consulte antes de reenviar.",
  409: "A tentativa conflita com um pedido registrado. Consulte o andamento.",
  413: "O áudio excede os limites do serviço. Encurte o take.",
  415: "O serviço rejeitou o formato de áudio.",
  429: "O serviço está ocupado. Aguarde o intervalo anunciado.",
}
export class ErroTranscricao extends Error {
  readonly status: number
  readonly aguardarMs?: number

  constructor(status: number, mensagem: string, aguardarMs?: number) {
    super(mensagem)
    this.status = status
    this.aguardarMs = aguardarMs
  }
}

export const erroContrato = () =>
  new ErroTranscricao(
    0,
    "O serviço retornou uma resposta incompatível. Consulte a tentativa antes de reenviar.",
  )

function retryAfter(valor: string | null) {
  if (!valor) return
  const segundos = Number(valor)
  const ms = Number.isFinite(segundos) ? segundos * 1000 : Date.parse(valor) - Date.now()
  return Number.isFinite(ms) ? Math.max(0, ms) : undefined
}

export function criarClienteHttp(
  origem: string,
  fetcher = fetch,
  prazo = 15000,
): ServicoTranscricao {
  const urlOrigem = new URL(origem).origin
  const base = new URL("/api/transcricao/v1/", urlOrigem)
  async function pedir<T>(
    caminho: string,
    schema: z.ZodType<T>,
    sinal: AbortSignal,
    init: RequestInit = {},
  ) {
    const limite = new AbortController()
    const timer = setTimeout(() => limite.abort(), prazo)
    try {
      const resposta = await fetcher(new URL(caminho, base), {
        ...init,
        signal: AbortSignal.any([sinal, limite.signal]),
        credentials: "same-origin",
        redirect: "error",
        cache: "no-store",
      })
      if (!resposta.ok)
        throw new ErroTranscricao(
          resposta.status,
          mensagens[resposta.status] ??
            "Serviço de transcrição indisponível. Consulte a tentativa após restabelecer a conexão.",
          retryAfter(resposta.headers.get("Retry-After")),
        )
      const dados = schema.safeParse(await resposta.json())
      if (!dados.success) throw erroContrato()
      return dados.data
    } catch (erro) {
      sinal.throwIfAborted()
      if (limite.signal.aborted)
        throw new ErroTranscricao(
          0,
          "O serviço excedeu o prazo. Consulte a tentativa antes de reenviar.",
        )
      if (erro instanceof ErroTranscricao) throw erro
      if (erro instanceof SyntaxError) throw erroContrato()
      throw new ErroTranscricao(
        0,
        "Falha de conexão com o serviço. Consulte a tentativa antes de reenviar.",
      )
    } finally {
      clearTimeout(timer)
    }
  }
  const consultarPorId = async (id: string, sinal: AbortSignal, cancelar = false) => {
    const job = await pedir(
      "jobs/" + idSchema.parse(id),
      jobSchema,
      sinal,
      cancelar ? { method: "DELETE" } : {},
    )
    if (job.id !== id) throw erroContrato()
    return job
  }

  return {
    identidade: base.href,
    destino: urlOrigem,
    capacidade: (sinal) => pedir("capacidade", capacidadeSchema, sinal),
    async criar(envio: Envio, sinal: AbortSignal) {
      const midia = midiaSchema.parse(envio.midia)
      if (envio.audio.size !== midia.bytes || envio.audio.type !== mimeWav) throw erroContrato()
      const job = await pedir("jobs", jobSchema, sinal, {
        method: "POST",
        body: envio.audio,
        headers: { "Content-Type": mimeWav, "Idempotency-Key": idSchema.parse(envio.tentativa) },
      })
      if (job.tentativa !== envio.tentativa || Math.abs(job.segundos - midia.segundos) > 0.001)
        throw erroContrato()
      return job
    },
    async porTentativa(chave, sinal) {
      const job = await pedir("tentativas/" + idSchema.parse(chave), jobSchema, sinal)
      if (job.tentativa !== chave) throw erroContrato()
      return job
    },
    consultar: consultarPorId,
    cancelar: (id, sinal) => consultarPorId(id, sinal, true),
  }
}

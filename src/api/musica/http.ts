import { z } from "zod"

import {
  type ArtefatoRef,
  type OperacaoMusica,
  type ServicoMusica,
  capacidadeMusicaSchema,
  idSchema,
  jobMusicaSchema,
  saudeLocalSchema,
  takeEnviadoSchema,
  youtubeBaixadoSchema,
  youtubeResolvidoSchema,
} from "./contrato"

const mensagens: Record<number, string> = {
  400: "O gateway local rejeitou os parâmetros da análise.",
  401: "Sessão local expirada. Verifique a conexão novamente.",
  403: "Origem não autorizada pelo gateway local.",
  404: "Take ou job não encontrado no gateway local.",
  409: "Conflito de tentativa ao enviar a análise.",
  413: "O áudio excede o limite do gateway local.",
  415: "Formato de áudio não aceito pelo gateway local.",
  429: "Fila de análises cheia. Aguarde alguns segundos.",
}

export class ErroMusica extends Error {
   readonly status: number
  readonly aguardarMs?: number
  constructor(
     status: number,
    mensagem: string,
  ) {
    super(mensagem)
    this.status = status
  }
}

export function criarClienteMusica(origem: string, fetcher = fetch, prazo = 120000): ServicoMusica {
  const urlOrigem = new URL(origem).origin

  async function pedir<T>(
    caminho: string,
    schema: z.ZodType<T>,
    sinal: AbortSignal,
    init: RequestInit = {},
    prazoOverride?: number,
  ) {
    const limite = new AbortController()
    const timer = setTimeout(() => limite.abort(), prazoOverride ?? prazo)
    try {
      const resposta = await fetcher(new URL(caminho, urlOrigem), {
        ...init,
        signal: AbortSignal.any([sinal, limite.signal]),
        credentials: "same-origin",
        redirect: "error",
        cache: "no-store",
      })
      if (!resposta.ok) {
        throw new ErroMusica(
          resposta.status,
          mensagens[resposta.status] ?? "Serviço musical local indisponível.",
        )
      }
      const dados = schema.safeParse(await resposta.json())
      if (!dados.success) throw new ErroMusica(0, "Resposta incompatível do gateway local.")
      return dados.data
    } catch (erro) {
      sinal.throwIfAborted()
      if (limite.signal.aborted)
        throw new ErroMusica(0, "Tempo limite esgotado ao comunicar com o gateway local.")
      if (erro instanceof ErroMusica) throw erro
      throw new ErroMusica(0, "Gateway local offline ou inacessível.")
    } finally {
      clearTimeout(timer)
    }
  }

  return {
    destino: urlOrigem,
    saude: (atualizar, sinal) =>
      pedir(
        `/api/local/v1/saude${atualizar ? "?atualizar=1" : ""}`,
        saudeLocalSchema,
        sinal,
        {},
        60000,
      ),
    capacidade: (sinal) => pedir("/api/musica/v1/capacidade", capacidadeMusicaSchema, sinal),
    enviarTake: (wav, sinal) =>
      pedir("/api/musica/v1/takes", takeEnviadoSchema, sinal, {
        method: "POST",
        body: wav,
        headers: { "Content-Type": "audio/wav" },
      }),
    criarJob: (
      operacao: OperacaoMusica,
      takeToken: string,
      tentativa: string,
      config: Record<string, unknown>,
      sinal: AbortSignal,
      artefatoRef?: ArtefatoRef,
    ) =>
      pedir("/api/musica/v1/jobs", jobMusicaSchema, sinal, {
        method: "POST",
        body: JSON.stringify({
          operacao,
          takeToken,
          config,
          ...(artefatoRef ? { artefatoRef } : {}),
        }),
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idSchema.parse(tentativa),
        },
      }),
    consultarJob: (id, sinal) =>
      pedir(`/api/musica/v1/jobs/${idSchema.parse(id)}`, jobMusicaSchema, sinal),
    cancelarJob: (id, sinal) =>
      pedir(`/api/musica/v1/jobs/${idSchema.parse(id)}`, jobMusicaSchema, sinal, {
        method: "DELETE",
      }),
    abrirPasta: (id, sinal) =>
      pedir(
        `/api/musica/v1/jobs/${idSchema.parse(id)}/abrir-pasta`,
        z.object({ ok: z.boolean(), pasta: z.string() }),
        sinal,
        { method: "POST" },
      ),
    resolverYoutube: (url, sinal) =>
      pedir("/api/musica/v1/youtube/resolver", youtubeResolvidoSchema, sinal, {
        method: "POST",
        body: JSON.stringify({ url }),
        headers: { "Content-Type": "application/json" },
      }),
    baixarYoutube: (url, formato, sinal) =>
      pedir(
        "/api/musica/v1/youtube/baixar",
        youtubeBaixadoSchema,
        sinal,
        {
          method: "POST",
          body: JSON.stringify({ url, formato }),
          headers: { "Content-Type": "application/json" },
        },
        300000,
      ),
  }
}

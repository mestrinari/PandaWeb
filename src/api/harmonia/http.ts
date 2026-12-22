import { type AnaliseMusicalResponse, AnaliseMusicalResponseSchema } from "./contrato"

export const CAMINHO_ANALISE_HARMONIA = "/api/harmonia/v1/analises"
export const ENDPOINT_HARMONIA_DIRETO = `https://localhost:7174${CAMINHO_ANALISE_HARMONIA}`

export class ErroHarmoniaApi extends Error {
  readonly status: number
  
  constructor(
     status: number,
    mensagem: string,
  ) {
    super(mensagem)
    this.status = status

  }
}

export type ResultadoTesteConexao = {
  ok: boolean
  status: number
  latenciaMs: number
  endpoint: string
  mensagem: string
}

export function resolverEndpointAnaliseHarmonia(): string {
  return import.meta.env.VITE_HARMONIA_API_URL?.trim() || ENDPOINT_HARMONIA_DIRETO
}

export function normalizarEndpointAnaliseHarmonia(entrada?: string): string {
  const limpa = entrada?.trim() ?? ""
  if (!limpa) return resolverEndpointAnaliseHarmonia()

  let url: URL
  try {
    url = new URL(limpa)
  } catch {
    throw new ErroHarmoniaApi(0, "Informe uma URL válida começando com http:// ou https://.")
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new ErroHarmoniaApi(0, "Informe uma URL válida começando com http:// ou https://.")
  }

  if (url.pathname === "" || url.pathname === "/") {
    url.pathname = CAMINHO_ANALISE_HARMONIA
  }

  return url.toString()
}

export function normalizarNomeArquivoWav(nome?: string): string {
  const limpo = nome?.trim() ?? ""
  if (!limpo) return "take.wav"
  if (/\.wav$/i.test(limpo)) return limpo
  if (/\.(mp3|ogg|webm|m4a|flac)$/i.test(limpo)) {
    return limpo.replace(/\.(mp3|ogg|webm|m4a|flac)$/i, ".wav")
  }
  return `${limpo}.wav`
}

const mensagensHttp: Record<number, string> = {
  400: "A API de harmonia rejeitou a requisição enviada.",
  401: "Não autorizado pela API de harmonia.",
  403: "Acesso negado pela API de harmonia.",
  404: "Endpoint de análise de harmonia não encontrado.",
  413: "O áudio excede o tamanho aceito pela API de harmonia.",
  415: "Formato de áudio não aceito pela API de harmonia.",
  429: "Muitas requisições para a API de harmonia. Aguarde e tente novamente.",
}

export async function testarConexaoHarmonia(
  entradaUrl: string,
  sinal: AbortSignal,
  opcoes?: { fetcher?: typeof fetch; prazoMs?: number },
): Promise<ResultadoTesteConexao> {
  const fetcher = opcoes?.fetcher ?? fetch
  const prazoMs = opcoes?.prazoMs ?? 10000

  let endpoint: string
  try {
    endpoint = normalizarEndpointAnaliseHarmonia(entradaUrl)
  } catch (erro) {
    return {
      ok: false,
      status: 0,
      latenciaMs: 0,
      endpoint: entradaUrl.trim(),
      mensagem: erro instanceof Error ? erro.message : "URL inválida.",
    }
  }

  const limite = new AbortController()
  const timer = setTimeout(() => limite.abort(), prazoMs)
  const inicio = performance.now()

  try {
    const resposta = await fetcher(endpoint, {
      method: "GET",
      headers: { accept: "*/*" },
      signal: AbortSignal.any([sinal, limite.signal]),
    })

    const latenciaMs = Math.max(0, Math.round(performance.now() - inicio))

    if (resposta.ok) {
      return {
        ok: true,
        status: resposta.status,
        latenciaMs,
        endpoint,
        mensagem: `Conexão OK (HTTP ${resposta.status} · ${latenciaMs} ms).`,
      }
    }

    if (resposta.status === 405) {
      return {
        ok: true,
        status: 405,
        latenciaMs,
        endpoint,
        mensagem: `Conexão OK — endpoint ativo para POST (HTTP 405 no GET · ${latenciaMs} ms).`,
      }
    }

    if (resposta.status === 401 || resposta.status === 403) {
      return {
        ok: false,
        status: resposta.status,
        latenciaMs,
        endpoint,
        mensagem: `Servidor respondeu, mas recusou acesso (HTTP ${resposta.status} · ${latenciaMs} ms).`,
      }
    }

    if (resposta.status === 404) {
      return {
        ok: false,
        status: 404,
        latenciaMs,
        endpoint,
        mensagem: `Servidor acessível, mas a rota não foi encontrada (HTTP 404 · ${latenciaMs} ms).`,
      }
    }

    return {
      ok: false,
      status: resposta.status,
      latenciaMs,
      endpoint,
      mensagem: `Servidor acessível, mas retornou HTTP ${resposta.status} (${latenciaMs} ms).`,
    }
  } catch {
    sinal.throwIfAborted()
    const latenciaMs = Math.max(0, Math.round(performance.now() - inicio))
    if (limite.signal.aborted) {
      return {
        ok: false,
        status: 0,
        latenciaMs,
        endpoint,
        mensagem: "Tempo limite esgotado ao testar conexão com a API.",
      }
    }
    return {
      ok: false,
      status: 0,
      latenciaMs,
      endpoint,
      mensagem: `Não foi possível conectar a ${endpoint} (verifique URL, HTTPS e CORS).`,
    }
  } finally {
    clearTimeout(timer)
  }
}

export async function enviarAnaliseHarmonia(
  wav: Blob,
  nomeArquivo: string,
  sinal: AbortSignal,
  opcoes?: { endpoint?: string; fetcher?: typeof fetch; prazoMs?: number },
): Promise<AnaliseMusicalResponse> {
  const fetcher = opcoes?.fetcher ?? fetch
  const endpoint = normalizarEndpointAnaliseHarmonia(opcoes?.endpoint)
  const prazoMs = opcoes?.prazoMs ?? 180000

  const formData = new FormData()
  formData.append("audio", wav, normalizarNomeArquivoWav(nomeArquivo))

  const limite = new AbortController()
  const timer = setTimeout(() => limite.abort(), prazoMs)

  try {
    const resposta = await fetcher(endpoint, {
      method: "POST",
      body: formData,
      headers: {
        accept: "*/*",
      },
      signal: AbortSignal.any([sinal, limite.signal]),
    })

    if (!resposta.ok) {
      let detalhe = ""
      try {
        detalhe = (await resposta.text()).trim().slice(0, 300)
      } catch {
        detalhe = ""
      }
      const base =
        mensagensHttp[resposta.status] ??
        `Erro HTTP ${resposta.status} ao analisar harmonia na API.`
      throw new ErroHarmoniaApi(resposta.status, detalhe ? `${base} (${detalhe})` : base)
    }

    let json: unknown
    try {
      json = await resposta.json()
    } catch {
      throw new ErroHarmoniaApi(0, "Resposta da API de harmonia não está em JSON válido.")
    }

    const dados = AnaliseMusicalResponseSchema.safeParse(json)
    if (!dados.success) {
      const resumo = dados.error.issues
        .slice(0, 4)
        .map((issue) => `${issue.path.join(".") || "raiz"}: ${issue.message}`)
        .join("; ")
      throw new ErroHarmoniaApi(
        0,
        `Resposta da API de harmonia fora do contrato esperado (${resumo}).`,
      )
    }

    return dados.data
  } catch (erro) {
    sinal.throwIfAborted()
    if (limite.signal.aborted) {
      throw new ErroHarmoniaApi(0, "Tempo limite esgotado ao aguardar a API de harmonia.")
    }
    if (erro instanceof ErroHarmoniaApi) throw erro
    throw new ErroHarmoniaApi(0, `Não foi possível conectar à API de harmonia (${endpoint}).`)
  } finally {
    clearTimeout(timer)
  }
}

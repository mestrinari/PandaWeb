import { AnaliseMusicalResponseSchema, type AnaliseMusicalResponse } from "./contrato";

export const ENDPOINT_HARMONIA_DIRETO = "https://localhost:7174/api/harmonia/v1/analises";

export class ErroHarmoniaApi extends Error {
  constructor(
    readonly status: number,
    mensagem: string,
  ) {
    super(mensagem);
  }
}

export function resolverEndpointAnaliseHarmonia(): string {
  return import.meta.env.VITE_HARMONIA_API_URL?.trim() || ENDPOINT_HARMONIA_DIRETO;
}

export function normalizarNomeArquivoWav(nome?: string): string {
  const limpo = nome?.trim() ?? "";
  if (!limpo) return "take.wav";
  if (/\.wav$/i.test(limpo)) return limpo;
  if (/\.(mp3|ogg|webm|m4a|flac)$/i.test(limpo)) {
    return limpo.replace(/\.(mp3|ogg|webm|m4a|flac)$/i, ".wav");
  }
  return `${limpo}.wav`;
}

const mensagensHttp: Record<number, string> = {
  400: "A API de harmonia rejeitou a requisição enviada.",
  401: "Não autorizado pela API de harmonia.",
  403: "Acesso negado pela API de harmonia.",
  404: "Endpoint de análise de harmonia não encontrado.",
  413: "O áudio excede o tamanho aceito pela API de harmonia.",
  415: "Formato de áudio não aceito pela API de harmonia.",
  429: "Muitas requisições para a API de harmonia. Aguarde e tente novamente.",
};

export async function enviarAnaliseHarmonia(
  wav: Blob,
  nomeArquivo: string,
  sinal: AbortSignal,
  opcoes?: { endpoint?: string; fetcher?: typeof fetch; prazoMs?: number },
): Promise<AnaliseMusicalResponse> {
  const fetcher = opcoes?.fetcher ?? fetch;
  const endpoint = opcoes?.endpoint ?? resolverEndpointAnaliseHarmonia();
  const prazoMs = opcoes?.prazoMs ?? 180000;

  const formData = new FormData();
  formData.append("audio", wav, normalizarNomeArquivoWav(nomeArquivo));

  const limite = new AbortController();
  const timer = setTimeout(() => limite.abort(), prazoMs);

  try {
    const resposta = await fetcher(endpoint, {
      method: "POST",
      body: formData,
      headers: {
        accept: "*/*",
      },
      cache: "no-store",
      signal: AbortSignal.any([sinal, limite.signal]),
    });

    if (!resposta.ok) {
      let detalhe = "";
      try {
        detalhe = (await resposta.text()).trim().slice(0, 300);
      } catch {
        detalhe = "";
      }
      const base = mensagensHttp[resposta.status] ?? `Erro HTTP ${resposta.status} ao analisar harmonia na API.`;
      throw new ErroHarmoniaApi(resposta.status, detalhe ? `${base} (${detalhe})` : base);
    }

    let json: unknown;
    try {
      json = await resposta.json();
    } catch {
      throw new ErroHarmoniaApi(0, "Resposta da API de harmonia não está em JSON válido.");
    }

    const dados = AnaliseMusicalResponseSchema.safeParse(json);
    if (!dados.success) {
      const resumo = dados.error.issues
        .slice(0, 4)
        .map((issue) => `${issue.path.join(".") || "raiz"}: ${issue.message}`)
        .join("; ");
      throw new ErroHarmoniaApi(0, `Resposta da API de harmonia fora do contrato esperado (${resumo}).`);
    }

    return dados.data;
  } catch (erro) {
    sinal.throwIfAborted();
    if (limite.signal.aborted) {
      throw new ErroHarmoniaApi(0, "Tempo limite esgotado ao aguardar a API de harmonia.");
    }
    if (erro instanceof ErroHarmoniaApi) throw erro;
    throw new ErroHarmoniaApi(0, "Não foi possível conectar à API de harmonia em localhost:7174.");
  } finally {
    clearTimeout(timer);
  }
}

import { isResponseError } from "../kubb/.kubb/client";

export type DetalhesErroMaestro = Record<string, string[]> | null;

export class MaestroError extends Error {
  public readonly status: number;
  public readonly codigo: string;
  public readonly detalhes: DetalhesErroMaestro;
  public readonly correlacaoId: string | null;

  constructor(
    status: number,
    payload: {
      codigo?: string;
      mensagem?: string;
      detalhes?: DetalhesErroMaestro;
      correlacaoId?: string | null;
    } = {},
  ) {
    super(payload.mensagem || `Erro HTTP ${status}`);
    this.name = "MaestroError";
    this.status = status;
    this.codigo = payload.codigo || (status === 0 ? "ERRO_REDE" : `HTTP_${status}`);
    this.detalhes = payload.detalhes ?? null;
    this.correlacaoId = payload.correlacaoId ?? null;
  }

  get ehParametroInvalido(): boolean {
    return this.status === 400;
  }

  get ehNaoEncontrado(): boolean {
    return this.status === 404;
  }

  get ehNaoRepresentavel(): boolean {
    return this.status === 422 || this.codigo === "RESULTADO_NAO_REPRESENTAVEL";
  }

  get ehErroInterno(): boolean {
    return this.status >= 500;
  }
}

export function ehAbortError(erro: unknown): boolean {
  return (
    (erro instanceof DOMException && erro.name === "AbortError") ||
    (erro instanceof Error && erro.name === "AbortError") ||
    (typeof erro === "object" && erro !== null && "name" in erro && erro.name === "AbortError")
  );
}

export function normalizarErroMaestro(erro: unknown): MaestroError {
  if (erro instanceof MaestroError) return erro;

  if (isResponseError(erro)) {
    const status = erro.status ?? erro.response?.status ?? 500;
    const corpo = erro.data;
    if (typeof corpo === "object" && corpo !== null) {
      const dto = corpo as {
        codigo?: string;
        mensagem?: string;
        detalhes?: DetalhesErroMaestro;
        correlacaoId?: string | null;
      };
      return new MaestroError(status, {
        codigo: dto.codigo,
        mensagem: dto.mensagem,
        detalhes: dto.detalhes ?? null,
        correlacaoId: dto.correlacaoId ?? null,
      });
    }
    if (typeof corpo === "string" && corpo.trim()) {
      return new MaestroError(status, { mensagem: corpo.trim() });
    }
    return new MaestroError(status, {
      mensagem: `Falha HTTP ${status} (resposta sem JSON estruturado).`,
    });
  }

  if (erro instanceof Error) {
    return new MaestroError(0, {
      codigo: "ERRO_REDE",
      mensagem: erro.message || "Falha de rede ao conectar com o Maestro.",
    });
  }

  return new MaestroError(0, {
    codigo: "ERRO_DESCONHECIDO",
    mensagem: "Erro inesperado ao comunicar com o Maestro.",
  });
}

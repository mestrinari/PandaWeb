import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { create } from "zustand";
import type { Transport } from "../kubb/.kubb/client";
import { getApiV1TeoriaMusicalInicializacao } from "../kubb/clients/getApiV1TeoriaMusicalInicializacao";
import { getApiV1TeoriaMusicalResumo } from "../kubb/clients/getApiV1TeoriaMusicalResumo";
import type { InicializacaoTeoriaDto } from "../kubb/types/InicializacaoTeoriaDto";
import {
  MAESTRO_REFERENCIA_PADRAO,
  MAESTRO_URL_PADRAO,
  criarClienteMaestro,
  normalizarBaseUrlMaestro,
  normalizarReferenciaMaestro,
  obterUrlMaestroSalva,
  salvarUrlMaestro,
} from "./cliente";
import { MaestroError, normalizarErroMaestro } from "./erros";

interface MaestroConfigState {
  baseURL: string;
  referenciaHz: number;
  setBaseURL: (url: string) => void;
  setReferenciaHz: (hz: number) => void;
  resetarConfig: () => void;
}

export const useMaestroConfigStore = create<MaestroConfigState>((set) => ({
  baseURL: obterUrlMaestroSalva(),
  referenciaHz: MAESTRO_REFERENCIA_PADRAO,
  setBaseURL: (url) => set({ baseURL: salvarUrlMaestro(url) }),
  setReferenciaHz: (hz) => set({ referenciaHz: normalizarReferenciaMaestro(hz) }),
  resetarConfig: () => {
    salvarUrlMaestro(MAESTRO_URL_PADRAO);
    set({
      baseURL: MAESTRO_URL_PADRAO,
      referenciaHz: MAESTRO_REFERENCIA_PADRAO,
    });
  },
}));

export function criarQueryKeyMaestro(
  operacao: string,
  baseURL: string,
  params?: Record<string, unknown>,
  referenciaHz?: number,
) {
  return [
    "maestro",
    operacao,
    normalizarBaseUrlMaestro(baseURL),
    ...(referenciaHz !== undefined ? [{ referenciaHz: normalizarReferenciaMaestro(referenciaHz) }] : []),
    ...(params ? [params] : []),
  ] as const;
}

export interface ResultadoTesteConexaoMaestro {
  ok: boolean;
  latenciaMs: number;
  totalRegistros?: string;
  totalTabelas?: number;
  erro?: MaestroError;
}

export function useMaestroSessao(
  opcoes: { enabled?: boolean; transport?: Transport } = {},
) {
  const baseURL = useMaestroConfigStore((s) => s.baseURL);
  const referenciaHz = useMaestroConfigStore((s) => s.referenciaHz);
  const setBaseURL = useMaestroConfigStore((s) => s.setBaseURL);
  const setReferenciaHz = useMaestroConfigStore((s) => s.setReferenciaHz);

  const [testandoConexao, setTestandoConexao] = useState(false);
  const [ultimoTeste, setUltimoTeste] = useState<ResultadoTesteConexaoMaestro | null>(null);

  const cliente = useMemo(
    () => criarClienteMaestro({ baseURL, transport: opcoes.transport }),
    [baseURL, opcoes.transport],
  );

  const consultaInicializacao = useQuery<InicializacaoTeoriaDto, MaestroError>({
    queryKey: criarQueryKeyMaestro("T03-inicializacao", baseURL),
    enabled: opcoes.enabled ?? true,
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
    queryFn: async ({ signal }) => {
      try {
        const resposta = await getApiV1TeoriaMusicalInicializacao({
          client: cliente,
          signal,
        });
        if (typeof resposta.data === "string") {
          throw new MaestroError(500, {
            codigo: "RESPOSTA_TEXTUAL_INESPERADA",
            mensagem: resposta.data || "A API retornou texto ao invés de JSON em T03.",
          });
        }
        return resposta.data;
      } catch (erro) {
        throw normalizarErroMaestro(erro);
      }
    },
  });

  const testarConexao = useCallback(async (): Promise<ResultadoTesteConexaoMaestro> => {
    setTestandoConexao(true);
    const inicio = performance.now();
    try {
      const resposta = await getApiV1TeoriaMusicalResumo({ client: cliente });
      const latenciaMs = Math.max(1, Math.round(performance.now() - inicio));
      if (typeof resposta.data === "string") {
        const res: ResultadoTesteConexaoMaestro = {
          ok: false,
          latenciaMs,
          erro: new MaestroError(500, {
            codigo: "RESPOSTA_TEXTUAL_INESPERADA",
            mensagem: resposta.data || "Resposta textual inesperada em T01.",
          }),
        };
        setUltimoTeste(res);
        return res;
      }
      const res: ResultadoTesteConexaoMaestro = {
        ok: true,
        latenciaMs,
        totalRegistros: String(resposta.data.totalRegistros),
        totalTabelas: resposta.data.tabelas.length,
      };
      setUltimoTeste(res);
      return res;
    } catch (erro) {
      const latenciaMs = Math.max(1, Math.round(performance.now() - inicio));
      const res: ResultadoTesteConexaoMaestro = {
        ok: false,
        latenciaMs,
        erro: normalizarErroMaestro(erro),
      };
      setUltimoTeste(res);
      return res;
    } finally {
      setTestandoConexao(false);
    }
  }, [cliente]);

  return {
    baseURL,
    referenciaHz,
    setBaseURL,
    setReferenciaHz,
    cliente,
    inicializacao: consultaInicializacao.data ?? null,
    carregandoInicializacao: consultaInicializacao.isLoading,
    erroInicializacao: consultaInicializacao.error ?? null,
    recarregarInicializacao: consultaInicializacao.refetch,
    testarConexao,
    testandoConexao,
    ultimoTeste,
  };
}

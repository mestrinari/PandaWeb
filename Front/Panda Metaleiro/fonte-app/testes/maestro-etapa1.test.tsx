import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";
import type { Transport } from "../src/api/kubb/.kubb/client";
import { ResponseError } from "../src/api/kubb/.kubb/client";
import {
  ControladorCancelamentoMaestro,
  construirUrlMaestro,
  ehIdNotaValido,
  normalizarBaseUrlMaestro,
  sanitizarQueryMaestro,
  validarNumerosFinitos,
} from "../src/api/maestro/cliente";
import {
  MaestroError,
  ehAbortError,
  normalizarErroMaestro,
} from "../src/api/maestro/erros";
import {
  criarQueryKeyMaestro,
  useMaestroConfigStore,
  useMaestroSessao,
} from "../src/api/maestro/useMaestroSessao";

afterEach(() => {
  cleanup();
  useMaestroConfigStore.getState().resetarConfig();
});

describe("Maestro — Etapa 1 (Cliente, Erros, QueryKeys e Sessão T03/T01)", () => {
  it("valida IDs de nota preservando 0 e IDs > 127", () => {
    expect(ehIdNotaValido(0)).toBe(true);
    expect(ehIdNotaValido(60)).toBe(true);
    expect(ehIdNotaValido(256)).toBe(true);
    expect(ehIdNotaValido(-1)).toBe(false);
    expect(ehIdNotaValido(null)).toBe(false);
    expect(ehIdNotaValido(undefined)).toBe(false);
    expect(ehIdNotaValido(Number.NaN)).toBe(false);
  });

  it("sanitiza queries e constrói URL preservando 0, false e # como %23", () => {
    expect(normalizarBaseUrlMaestro("http://localhost:5187/api/v1/")).toBe(
      "http://localhost:5187",
    );

    const limpa = sanitizarQueryMaestro({
      id: 0,
      somentePrincipais: false,
      acidente: "",
      omitido: undefined,
      nulo: null,
    });
    expect(limpa).toEqual({ id: 0, somentePrincipais: false });

    const url = construirUrlMaestro("http://localhost:5187", "/api/v1/notas/por-cifra", {
      cifra: "C#",
      oitava: 0,
      acidente: "   ",
    });
    expect(url).toBe("http://localhost:5187/api/v1/notas/por-cifra?cifra=C%23&oitava=0");

    expect(() =>
      sanitizarQueryMaestro({ acidente: "dobrado" }),
    ).toThrow(MaestroError);
    expect(() =>
      sanitizarQueryMaestro({ referenciaHz: Number.NaN }),
    ).toThrow(MaestroError);
  });

  it("rejeita NaN e Infinity em payloads JSON antes da serialização", () => {
    expect(validarNumerosFinitos({ ids: [0, 60], referenciaHz: 440 })).toEqual({
      ids: [0, 60],
      referenciaHz: 440,
    });

    expect(() =>
      validarNumerosFinitos({ pares: [{ notaInicialId: 60, notaFinalId: Number.POSITIVE_INFINITY }] }),
    ).toThrow(MaestroError);
  });

  it("normaliza ResponseError 422, 500 e resposta sem JSON de proxy", () => {
    const resp422 = new Response("{}", { status: 422 });
    const erro422 = new ResponseError({
      data: {
        status: 422,
        codigo: "RESULTADO_NAO_REPRESENTAVEL",
        mensagem: "Exige acidente triplo",
        detalhes: { ordem: ["7"] },
        correlacaoId: "corr-422",
      },
      status: 422,
      statusText: "Unprocessable Entity",
      request: new Request("http://localhost:5187/api/v1/escalas/1/gerar"),
      response: resp422,
    });

    const norm422 = normalizarErroMaestro(erro422);
    expect(norm422.ehNaoRepresentavel).toBe(true);
    expect(norm422.detalhes?.ordem).toEqual(["7"]);
    expect(norm422.correlacaoId).toBe("corr-422");

    const erroProxy = new ResponseError({
      data: undefined,
      status: 502,
      statusText: "Bad Gateway",
      request: new Request("http://localhost:5187/api/v1/inexistente"),
      response: new Response("Bad Gateway", { status: 502 }),
    });
    const normProxy = normalizarErroMaestro(erroProxy);
    expect(normProxy.status).toBe(502);
    expect(normProxy.ehErroInterno).toBe(true);
  });

  it("cancela consulta anterior por chave e reconhece AbortError", () => {
    const ctrl = new ControladorCancelamentoMaestro();
    const s1 = ctrl.iniciar("notas");
    const s2 = ctrl.iniciar("notas");

    expect(s1.aborted).toBe(true);
    expect(s2.aborted).toBe(false);
    expect(ehAbortError(new DOMException("Aborted", "AbortError"))).toBe(true);

    ctrl.cancelarTodos();
    expect(s2.aborted).toBe(true);
  });

  it("carrega T03 inicializacao e testa conexão T01 em useMaestroSessao", async () => {
    const transportSimulado: Transport = async (request) => {
      const url = new URL(request.url);
      let payload: unknown = {};

      if (url.pathname.endsWith("/teoria-musical/inicializacao")) {
        payload = {
          escalas: [],
          intervalos: [],
          catalogos: {
            graus: [],
            direcoes: [],
            extensoes: [],
            cardinalidades: [],
            classificacoes: [],
          },
          afinacao: { padraoHz: 440, minimaHz: 420, maximaHz: 460 },
        };
      } else if (url.pathname.endsWith("/teoria-musical/resumo")) {
        payload = {
          tabelas: [{ schema: "teoria", tabela: "notas", quantidade: 180 }],
          totalRegistros: "1280",
          catalogos: {
            graus: [],
            direcoes: [],
            extensoes: [],
            cardinalidades: [],
            classificacoes: [],
          },
        };
      }

      const nativeRequest = new Request(request.url, { method: request.method });
      const response = new Response(JSON.stringify(payload), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
      return { webResponse: response, request: nativeRequest, response };
    };

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    const { result } = renderHook(
      () => useMaestroSessao({ transport: transportSimulado }),
      { wrapper },
    );

    await waitFor(() => {
      expect(result.current.inicializacao).not.toBeNull();
    });
    expect(result.current.inicializacao?.afinacao.padraoHz).toBe(440);

    const teste = await act(() => result.current.testarConexao());
    expect(teste.ok).toBe(true);
    expect(teste.totalRegistros).toBe("1280");
    expect(teste.totalTabelas).toBe(1);

    act(() => {
      result.current.setReferenciaHz(442);
    });
    expect(result.current.referenciaHz).toBe(442);

    const key = criarQueryKeyMaestro(
      "N02-nota",
      result.current.baseURL,
      { id: 0 },
      result.current.referenciaHz,
    );
    expect(key).toContainEqual({ referenciaHz: 442 });
  });
});

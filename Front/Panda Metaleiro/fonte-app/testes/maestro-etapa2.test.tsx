import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useMaestroConfigStore } from "../src/api/maestro/useMaestroSessao";
import TeoriaTab from "../src/modulos/mochila/abas/TeoriaTab";
import { ContextoPersistencia } from "../src/persistencia/contexto";
import { tornarRegistro, type Registro, type Repositorio } from "../src/persistencia/contratos";

afterEach(() => {
  cleanup();
  useMaestroConfigStore.getState().resetarConfig();
});

function criarRepositorioMemoria(): Repositorio {
  const mapa = new Map<string, Registro<unknown>>();
  return {
    async ler(chave) {
      return (mapa.get(chave) as Registro<any> | undefined) ?? null;
    },
    async listar(prefixo) {
      return Array.from(mapa.values()).filter((r) => r.chave.startsWith(prefixo)) as any[];
    },
    async gravar(chave, schema, dados, revisao) {
      const reg = tornarRegistro(chave, schema, dados, revisao);
      mapa.set(chave, reg);
      return reg;
    },
    async historico() {
      return [];
    },
    async limparHistorico() {},
  };
}

function renderTeoriaComContextos() {
  const repo = criarRepositorioMemoria();
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ContextoPersistencia.Provider value={repo}>
        <TeoriaTab />
      </ContextoPersistencia.Provider>
    </QueryClientProvider>,
  );
}

describe("Maestro — Etapa 2 (Teclado T04, Escalas E12 e Referência Hz)", () => {
  it("carrega teclado T04, seleciona enarmonia B#3 por ID e atualiza Hz mantendo seleção", async () => {
    renderTeoriaComContextos();

    const botaoBSharp = await screen.findByRole("button", { name: "B#3" });
    fireEvent.click(botaoBSharp);

    await waitFor(() => {
      expect(screen.getByText(/id 160 · midi 60 ·/i)).toBeTruthy();
      expect(screen.getByText(/261\.63 hz/i)).toBeTruthy();
    });

    // Muda referenciaHz para 442 e confirma que B#3 (ID 160) continua selecionado com Hz atualizado
    fireEvent.change(screen.getByLabelText(/referência global a4 em hz/i), {
      target: { value: "442" },
    });

    await waitFor(() => {
      expect(screen.getByText(/id 160 · midi 60 ·/i)).toBeTruthy();
      expect(screen.getByText(/262\.81 hz/i)).toBeTruthy();
    });
  });

  it("gera escala E12 ascendente e descendente e trata HTTP 422 sem converter enarmonia", async () => {
    renderTeoriaComContextos();

    await waitFor(() => {
      expect(screen.getByLabelText(/notas da escala materializada/i)).toBeTruthy();
    });

    // Troca para direção descendente (em C4, começa em C4 e termina em C3 no fechamento)
    fireEvent.change(screen.getByLabelText(/direção da escala/i), {
      target: { value: "2" },
    });

    await waitFor(() => {
      expect(screen.getByText("C3")).toBeTruthy();
    });

    // Seleciona B#3 (ID 160) na escala Maior -> dispara 422 RESULTADO_NAO_REPRESENTAVEL
    fireEvent.click(await screen.findByRole("button", { name: "B#3" }));

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("RESULTADO_NAO_REPRESENTAVEL");
      expect(screen.getByRole("alert").textContent).toContain("Grau/ordem: 7");
    });
  });

  it("testa conexão com T01 no modo simulado", async () => {
    renderTeoriaComContextos();

    fireEvent.click(screen.getByRole("button", { name: /testar conexão \(t01\)/i }));

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toContain("Conexão Maestro OK");
      expect(screen.getByRole("status").textContent).toContain("1280 registros");
    });
  });
});

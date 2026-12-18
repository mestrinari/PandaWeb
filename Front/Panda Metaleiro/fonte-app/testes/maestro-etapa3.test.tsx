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

function renderTeoria() {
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

describe("Maestro — Etapa 3 (Intervalos I10–I15 e Análise de Escalas E13/E16)", () => {
  it("executa I11 (aplicar), I10 (naoCatalogado), I14 (expandir) e I15 (lote com erro parcial)", async () => {
    renderTeoria();

    fireEvent.click(screen.getByRole("button", { name: /intervalos \(i10–i15\)/i }));

    // I11: F#4 (66) + 5J -> C#5
    fireEvent.click(screen.getByRole("button", { name: /aplicar intervalo \(i11\)/i }));
    await waitFor(() => {
      expect(screen.getByText("C#5")).toBeTruthy();
    });

    // I10: Eb4 (63) -> E4 (64) retorna naoCatalogado com intervalo=null
    fireEvent.click(screen.getByRole("button", { name: /testar não catalogado/i }));
    await waitFor(() => {
      expect(screen.getByText(/estado:/i).textContent).toContain("naoCatalogado");
      expect(screen.getByText(/sem intervalo catalogado \(null\)/i)).toBeTruthy();
    });

    // I14: Expandir além do catálogo (oitavasAdicionais = 2) -> naoCatalogado
    fireEvent.change(screen.getByLabelText(/oitavas adicionais \(i14\)/i), {
      target: { value: "2" },
    });
    fireEvent.click(screen.getByRole("button", { name: /expandir \(i14\)/i }));
    await waitFor(() => {
      expect(screen.getByText(/operação:/i).textContent).toContain("expandir");
      expect(screen.getByText(/operação:/i).textContent).toContain("naoCatalogado");
    });

    // I15: Lote retorna HTTP 200 com item 1 OK (200) e item 2 ausente (404)
    fireEvent.click(screen.getByRole("button", { name: /comparar lote exemplo \(i15\)/i }));
    const listaLote = await screen.findByLabelText(/resultado do lote i15/i);
    expect(listaLote.textContent).toContain("HTTP 200");
    expect(listaLote.textContent).toContain("HTTP 404");
  });

  it("executa E13 (pertenceNaEscrita null vs false) e E16 (estrutural vs classesSonoras)", async () => {
    renderTeoria();

    fireEvent.click(screen.getByRole("button", { name: /pertencimento & comparação \(e13\/e16\)/i }));

    // E13 com E#4 (ID 165) -> grafiaNaoRepresentavel e Limitação de grafia (null)
    fireEvent.click(screen.getByRole("button", { name: /testar e#4 \(grafia null\)/i }));
    await waitFor(() => {
      expect(screen.getByText(/grafiaNaoRepresentavel/i)).toBeTruthy();
      expect(screen.getByText(/limitação de grafia \(null\)/i)).toBeTruthy();
    });

    // E16 sem tônicas -> modo estrutural
    fireEvent.click(screen.getByRole("button", { name: /comparar escalas \(e16\)/i }));
    await waitFor(() => {
      expect(screen.getByText(/modo:/i).textContent).toContain("estrutural");
    });

    // E16 com tônicas C4 (60) Maior vs A4 (69) Menor natural -> classesSonoras
    fireEvent.click(screen.getByLabelText(/incluir tônicas/i));
    fireEvent.click(screen.getByRole("button", { name: /comparar escalas \(e16\)/i }));
    await waitFor(() => {
      expect(screen.getByText(/modo:/i).textContent).toContain("classesSonoras");
      expect(screen.getByText(/mesmas classes sonoras:/i).textContent).toContain("Sim");
    });
  });
});

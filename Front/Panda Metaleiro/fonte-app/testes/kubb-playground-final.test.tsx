import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import RedimensionamentoGlobal from "../src/compartilhado/RedimensionamentoGlobal";
import {
  INVENTARIO_ENDPOINTS,
  INVENTARIO_SCHEMAS,
  testarTodosEndpointsFetch,
  testarTodosEndpointsKy,
  testarTodosEndpointsMcp,
  testarTodosEndpointsMsw,
  testarTodosEndpointsReactQuery,
  testarTodosSchemasValibot,
  testarTodosSchemasZod,
} from "../src/modulos/kubb/inventario-kubb";
import PlaygroundFinal from "../src/modulos/kubb/PlaygroundFinal";

afterEach(() => {
  cleanup();
});

describe("Playground Final Kubb — Inventário e Baterias Completas", () => {
  it("valida todos os 27 schemas no Zod v4 e no Valibot v1", () => {
    expect(INVENTARIO_SCHEMAS).toHaveLength(27);

    const resZod = testarTodosSchemasZod();
    expect(resZod.total).toBe(27);
    expect(resZod.falhas).toBe(0);
    expect(resZod.aprovados).toBe(27);

    const resValibot = testarTodosSchemasValibot();
    expect(resValibot.total).toBe(27);
    expect(resValibot.falhas).toBe(0);
    expect(resValibot.aprovados).toBe(27);
  });

  it("executa todos os 21 endpoints com sucesso em Fetch, Ky, React Query, MSW e MCP", async () => {
    expect(INVENTARIO_ENDPOINTS).toHaveLength(21);

    const resFetch = await testarTodosEndpointsFetch();
    expect(resFetch.detalhes.filter((d) => !d.ok)).toEqual([]);
    expect(resFetch.aprovados).toBe(21);
    expect(resFetch.falhas).toBe(0);

    const resKy = await testarTodosEndpointsKy();
    expect(resKy.aprovados).toBe(21);
    expect(resKy.falhas).toBe(0);

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const resQuery = await testarTodosEndpointsReactQuery(qc);
    expect(resQuery.aprovados).toBe(21);
    expect(resQuery.falhas).toBe(0);

    const resMsw = await testarTodosEndpointsMsw();
    expect(resMsw.aprovados).toBe(21);
    expect(resMsw.falhas).toBe(0);

    const resMcp = await testarTodosEndpointsMcp();
    expect(resMcp.aprovados).toBe(21);
    expect(resMcp.falhas).toBe(0);
  });

  it("permite selecionar endpoints, schemas e executar baterias na interface do PlaygroundFinal", async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <PlaygroundFinal baseURL="https://localhost:7174" onChangeBaseURL={() => {}} />
      </QueryClientProvider>,
    );

    // Seleciona GET /api/v1/notas/{id} e roda Fetch + todas as libs
    fireEvent.click(screen.getByRole("button", { name: /n02 — obter nota por id/i }));
    fireEvent.click(screen.getByRole("button", { name: /chamar com fetch \+ zod/i }));
    await waitFor(() => {
      expect(screen.getByText(/@kubb\/plugin-fetch · http 200 via fetch \+ zod/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: /rodar todas as libs neste endpoint/i }));
    await waitFor(() => {
      expect(screen.getByText(/comparativo das libs em \/api\/v1\/notas\/\{id\}/i)).toBeTruthy();
    });

    // Alterna para Schemas (27)
    fireEvent.click(screen.getByRole("tab", { name: /schemas \(27\)/i }));
    fireEvent.click(screen.getByRole("button", { name: /comparar zod vs valibot/i }));
    expect(screen.getByText(/zod: ok · valibot: ok/i)).toBeTruthy();

    // Alterna para 12 Libs em Ação e roda bateria Zod
    fireEvent.click(screen.getByRole("tab", { name: /12 libs em ação/i }));
    fireEvent.click(screen.getByRole("button", { name: /testar todos os 27 schemas no zod v4/i }));
    await waitFor(() => {
      expect(screen.getByText(/27\/27 aprovados/i)).toBeTruthy();
    });
  });

  it("mantém histórico completo com cards ajustáveis, recolhíveis, exclusão individual e limpeza", async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <RedimensionamentoGlobal />
        <PlaygroundFinal baseURL="https://localhost:7174" onChangeBaseURL={() => {}} />
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: /chamar com fetch \+ zod/i }));
    await waitFor(() => {
      expect(screen.getByText(/histórico de respostas \(1\)/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: /chamar com ky \+ valibot/i }));
    await waitFor(() => {
      expect(screen.getByText(/histórico de respostas \(2\)/i)).toBeTruthy();
    });

    const secaoHistorico = screen.getByLabelText(/histórico de respostas/i);
    await waitFor(() => {
      const cards = secaoHistorico.querySelectorAll<HTMLElement>(".kubb-resposta-card");
      expect(cards.length).toBe(2);
      expect(cards[0]?.dataset.redimAlvo).toBe("true");
    });

    expect(secaoHistorico.querySelectorAll("pre").length).toBe(2);

    const botoesRecolher = within(secaoHistorico).getAllByRole("button", { name: /^recolher$/i });
    fireEvent.click(botoesRecolher[0]!);
    expect(secaoHistorico.querySelectorAll("pre").length).toBe(1);

    const botaoExpandir = within(secaoHistorico).getByRole("button", { name: /^expandir$/i });
    fireEvent.click(botaoExpandir);
    expect(secaoHistorico.querySelectorAll("pre").length).toBe(2);

    const botoesExcluir = within(secaoHistorico).getAllByRole("button", { name: /excluir resposta/i });
    fireEvent.click(botoesExcluir[0]!);
    expect(screen.getByText(/histórico de respostas \(1\)/i)).toBeTruthy();

    fireEvent.click(within(secaoHistorico).getByRole("button", { name: /limpar lista/i }));
    expect(screen.queryByLabelText(/histórico de respostas/i)).toBeNull();
  });
});

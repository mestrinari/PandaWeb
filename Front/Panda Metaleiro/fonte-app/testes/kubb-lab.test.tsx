import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import App from "../src/App";
import KubbLab from "../src/modulos/kubb/KubbLab";

function renderKubbLab() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <KubbLab onClose={() => {}} />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
});

describe("Laboratório Kubb", () => {
  it("abre o Laboratório Kubb pela Home e retorna o foco para #abrir-kubb ao fechar", async () => {
    render(<App />);

    const botaoAbrir = screen.getByRole("button", { name: /laboratório kubb/i });
    expect(botaoAbrir.id).toBe("abrir-kubb");
    fireEvent.click(botaoAbrir);

    const titulo = await screen.findByRole("heading", { name: /laboratório kubb/i });
    expect(titulo).toBeTruthy();

    const botaoFechar = screen.getByRole("button", { name: /fechar laboratório kubb/i });
    fireEvent.click(botaoFechar);

    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: /laboratório kubb/i })).toBeNull();
    });
    expect(document.activeElement?.id).toBe("abrir-kubb");
  });

  it("exibe todas as 12 libs com filtros na aba Status das Libs", () => {
    renderKubbLab();

    fireEvent.click(screen.getByRole("tab", { name: /status das libs/i }));

    expect(screen.getByRole("heading", { name: "@kubb/plugin-ts" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "@kubb/plugin-mcp" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /ativas nas etapas 1–4 \(12\)/i }));
    expect(screen.getByRole("heading", { name: "@kubb/plugin-zod" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "@kubb/plugin-react-query" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "@kubb/plugin-msw" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "@kubb/plugin-ky" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "@kubb/plugin-valibot" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "kubb-plugin-validonce" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "@kubb/plugin-redoc" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "@kubb/plugin-mcp" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /aguardando validação \(0\)/i }));
    expect(screen.queryByRole("heading", { name: "@kubb/plugin-zod" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "@kubb/plugin-mcp" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /duplicadas \/ comparativo \(4\)/i }));
    expect(screen.getByRole("heading", { name: "@kubb/plugin-fetch" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "@kubb/plugin-ky" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "@kubb/plugin-zod" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "@kubb/plugin-valibot" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "@kubb/plugin-redoc" })).toBeNull();

    expect(
      screen.getByRole("heading", { name: /mapa de duplicidade e recomendações no projeto/i }),
    ).toBeTruthy();
    expect(screen.getAllByText(/recomendação no projeto/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/resultado esperado/i).length).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/possíveis locais de uso no panda metaleiro/i).length,
    ).toBeGreaterThan(0);
  });

  it("valida mock Faker com Zod v4 e simula GET /status no Playground Etapa 1", async () => {
    renderKubbLab();

    fireEvent.click(screen.getByRole("tab", { name: /playground etapa 1/i }));

    fireEvent.click(screen.getByRole("button", { name: /validar com zod v4/i }));
    expect(screen.getByText(/válido segundo StatusHarmoniaSchema/i)).toBeTruthy();

    const textarea = screen.getByLabelText(/payload json para validação zod/i);
    fireEvent.change(textarea, { target: { value: "{}" } });
    fireEvent.click(screen.getByRole("button", { name: /validar com zod v4/i }));
    expect(screen.getByText(/falha na validação zod/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /simular get \/status/i }));
    await waitFor(() => {
      expect(screen.getByText(/http 200 \(transport simulado \+ validação zod\)/i)).toBeTruthy();
    });
  });

  it("executa useQuery e gera Response MSW na aba Playground Etapa 2", async () => {
    renderKubbLab();

    fireEvent.click(screen.getByRole("tab", { name: /playground etapa 2/i }));

    fireEvent.click(screen.getByRole("button", { name: /executar usequery \(refetch\)/i }));
    await waitFor(() => {
      expect(screen.getByText(/status: success/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: /gerar response msw \(200\)/i }));
    await waitFor(() => {
      expect(screen.getByText(/http 200 · application\/json/i)).toBeTruthy();
    });
  });

  it("executa comparativos Ky, Valibot e Validonce na aba Playground Etapa 3", async () => {
    renderKubbLab();

    fireEvent.click(screen.getByRole("tab", { name: /playground etapa 3/i }));

    fireEvent.click(screen.getByRole("button", { name: /simular get \/status via ky \+ valibot/i }));
    await waitFor(() => {
      expect(screen.getByText(/ky \+ valibot:/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: /comparar valibot vs zod/i }));
    expect(screen.getByText(/valibot: válido/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /testar nota inválida/i }));
    expect(screen.getByText(/rejeitado pela regra x-validonce/i)).toBeTruthy();
  });

  it("executa handler MCP e exibe prévia Redoc na aba Playground Etapa 4", async () => {
    renderKubbLab();

    fireEvent.click(screen.getByRole("tab", { name: /playground etapa 4/i }));

    const linkRedoc = screen.getByRole("link", { name: /abrir redoc em nova aba/i });
    expect(linkRedoc.getAttribute("href")).toBe("/redoc-api.html");

    fireEvent.click(screen.getByRole("button", { name: /mostrar prévia redoc/i }));
    expect(screen.getByTitle(/documentação redoc da api/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /executar handler mcp \(get \/status\)/i }));
    await waitFor(() => {
      expect(screen.getByText(/calltoolresult ok/i)).toBeTruthy();
    });
  });

  it("exibe as 4 etapas planejadas na aba Plano em Etapas", () => {
    renderKubbLab();

    fireEvent.click(screen.getByRole("tab", { name: /plano em etapas/i }));
    expect(screen.getByText(/etapa 1 — essenciais \+ zod \+ faker \+ fetch/i)).toBeTruthy();
    expect(screen.getByText(/etapa 4 — redoc \+ mcp/i)).toBeTruthy();
  });
});

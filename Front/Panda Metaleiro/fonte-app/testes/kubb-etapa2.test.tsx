import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { getApiV1NotasOitavas } from "../src/api/kubb/clients/getApiV1NotasOitavas";
import { useGetApiHarmoniaV1Status } from "../src/api/kubb/hooks/useGetApiHarmoniaV1Status";
import { createResumoReferenciaHarmonica } from "../src/api/kubb/mocks/createResumoReferenciaHarmonica";
import { createStatusHarmonia } from "../src/api/kubb/mocks/createStatusHarmonia";
import { getApiHarmoniaV1StatusHandler } from "../src/api/kubb/msw/getApiHarmoniaV1StatusHandler";
import { getApiV1NotasOitavasHandler } from "../src/api/kubb/msw/getApiV1NotasOitavasHandler";

const statusMock = createStatusHarmonia({
  referencia: createResumoReferenciaHarmonica({
    tonalidade: "Dó maior",
    versao: 1,
  }),
});

const server = setupServer(
  getApiHarmoniaV1StatusHandler(statusMock),
  getApiV1NotasOitavasHandler([0, 1, 2, 3, 4, 5, 6, 7]),
);

beforeAll(() => {
  server.listen();
});

afterEach(() => {
  server.resetHandlers();
  cleanup();
});

afterAll(() => {
  server.close();
});

function PainelStatusReactQuery() {
  const { data, isLoading, isError } = useGetApiHarmoniaV1Status();
  if (isLoading) return <span>Carregando status...</span>;
  if (isError) return <span>Erro ao carregar status</span>;
  const tonalidade =
    typeof data === "object" && data !== null ? data.referencia.tonalidade : String(data);
  return <span>Tonalidade MSW: {tonalidade}</span>;
}

describe("Etapa 2 Kubb — React Query + MSW", () => {
  it("intercepta useGetApiHarmoniaV1Status via MSW e valida com Zod", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <PainelStatusReactQuery />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Tonalidade MSW: Dó maior/i)).toBeTruthy();
    });
  });

  it("intercepta client getApiV1NotasOitavas com handler MSW gerado", async () => {
    const oitavas = await getApiV1NotasOitavas().unwrap();
    expect(oitavas).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });
});

import { afterEach, describe, expect, test, vi } from "vitest";
import { getApiHarmoniaV1Status } from "../src/api/kubb/clients";
import {
  createNotaTranscrita,
  createResultadoAnalise,
  createResultadoMotor,
  createResultadoTranscricao,
  createResumoReferenciaHarmonica,
  createSegmentoAcorde,
  createStatusHarmonia,
} from "../src/api/kubb/mocks";
import { resultadoAnaliseSchema, statusHarmoniaSchema } from "../src/api/kubb/zod";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Kubb essenciais + Zod + Faker", () => {
  test("mocks gerados pelo Faker passam na validação dos schemas Zod", () => {
    const statusMock = createStatusHarmonia({
      referencia: createResumoReferenciaHarmonica({ tonalidade: "C maior", versao: 1 }),
    });
    expect(statusHarmoniaSchema.parse(statusMock)).toEqual(statusMock);

    const nota = createNotaTranscrita({ midi: 60, oitava: 4, inicio: 0.1, fim: 1.2 });
    const segmento = createSegmentoAcorde({
      inicio: 0,
      fim: 2,
      notasTranscritas: [nota],
    });
    const analiseMock = createResultadoAnalise({
      referencia: createResumoReferenciaHarmonica({ tonalidade: "C maior", versao: 1 }),
      chordino: createResultadoMotor({ bruto: null, erro: null, segmentos: [segmento] }),
      btc: createResultadoMotor({ bruto: null, erro: null, segmentos: [segmento] }),
      basicPitch: createResultadoTranscricao({ bruto: null, erro: null, notas: [nota] }),
    });
    expect(resultadoAnaliseSchema.parse(analiseMock)).toEqual(analiseMock);
  });

  test("client Fetch gerado chama GET /api/harmonia/v1/status e valida resposta com Zod", async () => {
    const statusMock = createStatusHarmonia({
      referencia: createResumoReferenciaHarmonica({ tonalidade: "C maior", versao: 1 }),
    });
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify(statusMock), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await getApiHarmoniaV1Status();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [req] = fetchMock.mock.calls[0];
    const url = req instanceof Request ? req.url : String(req);
    expect(url).toBe("https://localhost:7174/api/harmonia/v1/status");
    expect(res.status).toBe(200);
    expect(res.data).toEqual(statusMock);
  });
});

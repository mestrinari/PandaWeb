import * as v from "valibot";
import { describe, expect, it } from "vitest";
import { createResumoReferenciaHarmonica } from "../src/api/kubb/mocks/createResumoReferenciaHarmonica";
import { createStatusHarmonia } from "../src/api/kubb/mocks/createStatusHarmonia";
import { createKy } from "../src/api/kubb-ky/.kubb/client";
import { getApiHarmoniaV1Status as getApiHarmoniaV1StatusKy } from "../src/api/kubb-ky/clients/getApiHarmoniaV1Status";
import { statusHarmoniaSchema as valibotStatusHarmoniaSchema } from "../src/api/kubb-ky/valibot/statusHarmoniaSchema";
import { notaTranscritaSchema as validonceNotaTranscritaSchema } from "../src/api/kubb-validonce/validonce.gen";

describe("Etapa 3 Kubb — Ky + Valibot + Validonce", () => {
  it("valida StatusHarmonia com @kubb/plugin-valibot (válido e inválido)", () => {
    const payload = createStatusHarmonia({
      referencia: createResumoReferenciaHarmonica({
        tonalidade: "Lá menor",
        versao: 1,
      }),
    });

    const ok = v.safeParse(valibotStatusHarmoniaSchema, payload);
    expect(ok.success).toBe(true);

    const invalido = v.safeParse(valibotStatusHarmoniaSchema, {});
    expect(invalido.success).toBe(false);
  });

  it("executa client getApiHarmoniaV1Status gerado pelo @kubb/plugin-ky com transport local e Valibot", async () => {
    const payload = createStatusHarmonia({
      referencia: createResumoReferenciaHarmonica({
        tonalidade: "Mi menor",
        versao: 2,
      }),
    });

    const clienteKy = createKy({
      baseURL: "https://localhost:7174",
      transport: async (req) => {
        const webResponse = new Response(JSON.stringify(payload), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
        return {
          webResponse,
          request: new Request(req.url, { method: req.method }),
          response: webResponse,
        };
      },
    });

    const resultado = await getApiHarmoniaV1StatusKy({ client: clienteKy });
    expect(resultado.response.status).toBe(200);
    expect(resultado.data).toEqual(payload);
  });

  it("aplica regra cross-field x-validonce gerada em validonce.gen.ts (inicio <= fim)", () => {
    const notaValida = validonceNotaTranscritaSchema.safeParse({
      notaOriginal: "C4",
      midi: 60,
      oitava: 4,
      inicio: 0.5,
      fim: 1.5,
    });
    expect(notaValida.success).toBe(true);

    const notaInvalida = validonceNotaTranscritaSchema.safeParse({
      notaOriginal: "C4",
      midi: 60,
      oitava: 4,
      inicio: 2.5,
      fim: 1.0,
    });
    expect(notaInvalida.success).toBe(false);
  });
});

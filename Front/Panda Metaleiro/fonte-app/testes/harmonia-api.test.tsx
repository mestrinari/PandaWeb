import { afterEach, describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AnaliseMusicalResponseSchema, type AnaliseMusicalResponse } from "../src/api/harmonia/contrato";
import {
  enviarAnaliseHarmonia,
  ErroHarmoniaApi,
  normalizarNomeArquivoWav,
  resolverEndpointAnaliseHarmonia,
} from "../src/api/harmonia/http";
import type { SessaoAudio, Take } from "../src/audio/sessao/SessaoAudio";
import { Tema } from "../src/compartilhado/tema";
import HarmonyTab from "../src/modulos/tutor/abas/HarmonyTab";

const respostaValida: AnaliseMusicalResponse = {
  analiseId: "8e03a940-c5dd-4c05-9c4d-52778b194f8f",
  estado: "concluido",
  referencia: {
    tonalidade: "C maior",
    versao: 1,
  },
  chordino: {
    estado: "concluido",
    segmentos: [
      {
        inicio: 0,
        fim: 2.5,
        rotuloOriginal: "Cmaj7",
        notasTranscritas: [
          {
            notaOriginal: "C4",
            midi: 60,
            oitava: 4,
            inicio: 0,
            fim: 2.5,
          },
          {
            notaOriginal: "E4",
            midi: 64,
            oitava: 4,
            inicio: 0.1,
            fim: 2.4,
          },
        ],
      },
    ],
  },
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Contrato e cliente da API de harmonia", () => {
  test("valida payload completo e rejeita dados inválidos", () => {
    expect(AnaliseMusicalResponseSchema.parse(respostaValida)).toEqual(respostaValida);

    expect(
      AnaliseMusicalResponseSchema.safeParse({
        ...respostaValida,
        analiseId: "id-invalido",
      }).success,
    ).toBe(false);

    expect(
      AnaliseMusicalResponseSchema.safeParse({
        ...respostaValida,
        chordino: {
          ...respostaValida.chordino,
          segmentos: [
            {
              ...respostaValida.chordino.segmentos[0],
              notasTranscritas: [
                {
                  notaOriginal: "C9",
                  midi: 128,
                  oitava: 9,
                  inicio: 0,
                  fim: 1,
                },
              ],
            },
          ],
        },
      }).success,
    ).toBe(false);

    const { referencia: _omitida, ...semReferencia } = respostaValida;
    expect(AnaliseMusicalResponseSchema.safeParse(semReferencia).success).toBe(false);
  });

  test("normaliza nome para .wav e envia multipart/form-data com campo audio sem Content-Type manual", async () => {
    expect(resolverEndpointAnaliseHarmonia()).toBe("https://localhost:7174/api/harmonia/v1/analises");
    expect(normalizarNomeArquivoWav("")).toBe("take.wav");
    expect(normalizarNomeArquivoWav("Gravação do microfone")).toBe("Gravação do microfone.wav");
    expect(normalizarNomeArquivoWav("solo.mp3")).toBe("solo.wav");
    expect(normalizarNomeArquivoWav("bach.WAV")).toBe("bach.WAV");

    const wav = new Blob([new Uint8Array(128)], { type: "audio/wav" });
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify(respostaValida), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const resultado = await enviarAnaliseHarmonia(
      wav,
      "bach.mp3",
      new AbortController().signal,
      { endpoint: "https://localhost:7174/api/harmonia/v1/analises", fetcher },
    );

    expect(resultado).toEqual(respostaValida);
    expect(fetcher).toHaveBeenCalledTimes(1);

    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe("https://localhost:7174/api/harmonia/v1/analises");
    expect(init?.method).toBe("POST");
    expect(init?.cache).toBe("no-store");
    const headers = init?.headers as Record<string, string>;
    expect(headers.accept).toBe("*/*");
    expect(headers["Content-Type"]).toBeUndefined();
    expect(headers["content-type"]).toBeUndefined();

    expect(init?.body).toBeInstanceOf(FormData);
    const enviado = (init?.body as FormData).get("audio") as File;
    expect(enviado).toBeInstanceOf(File);
    expect(enviado.name).toBe("bach.wav");
    expect(enviado.type).toBe("audio/wav");
  });

  test("mapeia erro HTTP e resposta fora do contrato para ErroHarmoniaApi", async () => {
    const wav = new Blob([new Uint8Array(64)], { type: "audio/wav" });

    const erroHttp = vi.fn<typeof fetch>().mockResolvedValue(new Response("Falha interna", { status: 500 }));
    await expect(
      enviarAnaliseHarmonia(wav, "take.wav", new AbortController().signal, {
        endpoint: "https://localhost:7174/api/harmonia/v1/analises",
        fetcher: erroHttp,
      }),
    ).rejects.toMatchObject({ status: 500 });

    const erroContrato = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    await expect(
      enviarAnaliseHarmonia(wav, "take.wav", new AbortController().signal, {
        endpoint: "https://localhost:7174/api/harmonia/v1/analises",
        fetcher: erroContrato,
      }),
    ).rejects.toBeInstanceOf(ErroHarmoniaApi);
  });
});

describe("HarmonyTab envio para API e modal", () => {
  const takeMock: Take = {
    id: 7,
    nome: "bach_prelude.mp3",
    origem: "arquivo",
    duracao: 12.5,
    canais: 1,
    taxa: 44100,
    formato: "audio/mpeg",
    picos: [],
  };

  test("desabilita botão Enviar para API sem take", () => {
    render(
      <Tema nome="bambu">
        <HarmonyTab take={null} />
      </Tema>,
    );
    expect(screen.getByRole("button", { name: "Enviar para API" })).toBeDisabled();
  });

  test("envia o take atual, abre o modal com os dados da API e mantém os cards principais intactos", async () => {
    const usuario = userEvent.setup();
    const wav = new Blob([new Uint8Array(256)], { type: "audio/wav" });
    const exportarParaAnaliseMusical = vi.fn().mockResolvedValue(wav);
    const audioMock = { exportarParaAnaliseMusical } as unknown as SessaoAudio;

    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify(respostaValida), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(
      <Tema nome="bambu">
        <HarmonyTab audio={audioMock} take={takeMock} />
      </Tema>,
    );

    await usuario.click(screen.getByRole("button", { name: "Enviar para API" }));

    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    expect(exportarParaAnaliseMusical).toHaveBeenCalledWith(7, expect.any(AbortSignal));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("https://localhost:7174/api/harmonia/v1/analises");

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Análise de Harmonia (API)")).toBeInTheDocument();
    expect(within(dialog).getByText("C maior")).toBeInTheDocument();
    expect(within(dialog).getByText("Versão 1")).toBeInTheDocument();
    expect(within(dialog).getByText("Cmaj7")).toBeInTheDocument();
    expect(within(dialog).getByText("C4")).toBeInTheDocument();
    expect(within(dialog).getByText("E4")).toBeInTheDocument();

    // Os cards principais do fluxo local não devem ser preenchidos pela resposta da API
    expect(screen.getAllByText("—").length).toBeGreaterThanOrEqual(3);

    await usuario.click(within(dialog).getByText("Fechar"));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    expect(screen.getByRole("button", { name: "Ver retorno da API" })).toBeInTheDocument();
  });
});

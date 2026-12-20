import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, test, vi } from "vitest"

import {
  type AnaliseMusicalResponse,
  AnaliseMusicalResponseSchema,
} from "../src/api/harmonia/contrato"
import {
  ErroHarmoniaApi,
  enviarAnaliseHarmonia,
  normalizarEndpointAnaliseHarmonia,
  normalizarNomeArquivoWav,
  resolverEndpointAnaliseHarmonia,
  testarConexaoHarmonia,
} from "../src/api/harmonia/http"
import type { SessaoAudio, Take } from "../src/audio/sessao/SessaoAudio"
import { Tema } from "../src/compartilhado/tema"
import HarmonyTab from "../src/modulos/tutor/abas/HarmonyTab"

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
    bruto: null,
    erro: null,
  },
  btc: {
    estado: "concluido",
    segmentos: [
      {
        inicio: 0,
        fim: 2.5,
        rotuloOriginal: "C:maj7",
        notasTranscritas: [
          {
            notaOriginal: "G4",
            midi: 67,
            oitava: 4,
            inicio: 0,
            fim: 2.5,
          },
        ],
      },
    ],
    bruto: null,
    erro: null,
  },
  basicPitch: {
    estado: "concluido",
    notas: [
      {
        notaOriginal: "B4",
        midi: 71,
        oitava: 4,
        inicio: 0.2,
        fim: 1.8,
      },
    ],
    bruto: null,
    erro: null,
  },
  comparacao: "Chordino e BTC concordaram em Cmaj7.",
}

afterEach(() => {
  localStorage.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe("Contrato e cliente da API de harmonia", () => {
  test("valida payload completo e rejeita dados inválidos", () => {
    expect(AnaliseMusicalResponseSchema.parse(respostaValida)).toEqual(respostaValida)

    expect(
      AnaliseMusicalResponseSchema.safeParse({
        ...respostaValida,
        analiseId: "id-invalido",
      }).success,
    ).toBe(false)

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
    ).toBe(false)

    const { referencia: _omitida, ...semReferencia } = respostaValida
    expect(AnaliseMusicalResponseSchema.safeParse(semReferencia).success).toBe(false)

    const payloadSwagger = {
      analiseId: "3fa85f64-5717-4562-b3fc-2c963f66afa6",
      estado: "string",
      referencia: { tonalidade: "string", versao: 0 },
      chordino: {
        estado: "string",
        segmentos: [
          {
            inicio: 0.1,
            fim: 0.1,
            rotuloOriginal: "string",
            notasTranscritas: [
              { notaOriginal: "string", midi: 0, oitava: 0, inicio: 0.1, fim: 0.1 },
            ],
          },
        ],
        bruto: null,
        erro: null,
      },
      btc: {
        estado: "string",
        segmentos: [
          {
            inicio: 0.1,
            fim: 0.1,
            rotuloOriginal: "string",
            notasTranscritas: [
              { notaOriginal: "string", midi: 0, oitava: 0, inicio: 0.1, fim: 0.1 },
            ],
          },
        ],
        bruto: null,
        erro: null,
      },
      basicPitch: {
        estado: "string",
        notas: [{ notaOriginal: "string", midi: 0, oitava: 0, inicio: 0.1, fim: 0.1 }],
        bruto: null,
        erro: null,
      },
      comparacao: "string",
    }
    expect(AnaliseMusicalResponseSchema.parse(payloadSwagger)).toEqual(payloadSwagger)
  })

  test("normaliza nome para .wav e envia multipart/form-data com campo audio sem Content-Type manual", async () => {
    expect(resolverEndpointAnaliseHarmonia()).toBe(
      "https://localhost:7174/api/harmonia/v1/analises",
    )
    expect(normalizarNomeArquivoWav("")).toBe("take.wav")
    expect(normalizarNomeArquivoWav("Gravação do microfone")).toBe("Gravação do microfone.wav")
    expect(normalizarNomeArquivoWav("solo.mp3")).toBe("solo.wav")
    expect(normalizarNomeArquivoWav("bach.WAV")).toBe("bach.WAV")

    const wav = new Blob([new Uint8Array(128)], { type: "audio/wav" })
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify(respostaValida), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    )

    const resultado = await enviarAnaliseHarmonia(wav, "bach.mp3", new AbortController().signal, {
      endpoint: "https://localhost:7174/api/harmonia/v1/analises",
      fetcher,
    })

    expect(resultado).toEqual(respostaValida)
    expect(fetcher).toHaveBeenCalledTimes(1)

    const [url, init] = fetcher.mock.calls[0]
    expect(url).toBe("https://localhost:7174/api/harmonia/v1/analises")
    expect(init?.method).toBe("POST")
    expect(init?.cache).toBeUndefined()
    const headers = init?.headers as Record<string, string>
    expect(headers.accept).toBe("*/*")
    expect(headers["Content-Type"]).toBeUndefined()
    expect(headers["content-type"]).toBeUndefined()

    expect(init?.body).toBeInstanceOf(FormData)
    const enviado = (init?.body as FormData).get("audio") as File
    expect(enviado).toBeInstanceOf(File)
    expect(enviado.name).toBe("bach.wav")
    expect(enviado.type).toBe("audio/wav")
  })

  test("mapeia erro HTTP e resposta fora do contrato para ErroHarmoniaApi", async () => {
    const wav = new Blob([new Uint8Array(64)], { type: "audio/wav" })

    const erroHttp = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("Falha interna", { status: 500 }))
    await expect(
      enviarAnaliseHarmonia(wav, "take.wav", new AbortController().signal, {
        endpoint: "https://localhost:7174/api/harmonia/v1/analises",
        fetcher: erroHttp,
      }),
    ).rejects.toMatchObject({ status: 500 })

    const erroContrato = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    )
    await expect(
      enviarAnaliseHarmonia(wav, "take.wav", new AbortController().signal, {
        endpoint: "https://localhost:7174/api/harmonia/v1/analises",
        fetcher: erroContrato,
      }),
    ).rejects.toBeInstanceOf(ErroHarmoniaApi)
  })

  test("normaliza URL base ou completa e testa conexão para 200, 405, 404 e falha de rede", async () => {
    expect(normalizarEndpointAnaliseHarmonia("https://api.exemplo.com")).toBe(
      "https://api.exemplo.com/api/harmonia/v1/analises",
    )
    expect(normalizarEndpointAnaliseHarmonia("https://api.exemplo.com/")).toBe(
      "https://api.exemplo.com/api/harmonia/v1/analises",
    )
    expect(normalizarEndpointAnaliseHarmonia("https://api.exemplo.com/custom/analises")).toBe(
      "https://api.exemplo.com/custom/analises",
    )
    expect(() => normalizarEndpointAnaliseHarmonia("ftp://api.exemplo.com")).toThrow(
      ErroHarmoniaApi,
    )

    const f200 = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 200 }))
    const r200 = await testarConexaoHarmonia(
      "https://api.exemplo.com",
      new AbortController().signal,
      {
        fetcher: f200,
      },
    )
    expect(r200.ok).toBe(true)
    expect(r200.endpoint).toBe("https://api.exemplo.com/api/harmonia/v1/analises")

    const f405 = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 405 }))
    const r405 = await testarConexaoHarmonia(
      "https://api.exemplo.com",
      new AbortController().signal,
      {
        fetcher: f405,
      },
    )
    expect(r405.ok).toBe(true)
    expect(r405.status).toBe(405)

    const f404 = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 404 }))
    const r404 = await testarConexaoHarmonia(
      "https://api.exemplo.com",
      new AbortController().signal,
      {
        fetcher: f404,
      },
    )
    expect(r404.ok).toBe(false)
    expect(r404.status).toBe(404)

    const fErro = vi.fn<typeof fetch>().mockRejectedValue(new TypeError("Failed to fetch"))
    const rErro = await testarConexaoHarmonia(
      "https://api.exemplo.com",
      new AbortController().signal,
      {
        fetcher: fErro,
      },
    )
    expect(rErro.ok).toBe(false)
    expect(rErro.status).toBe(0)
  })
})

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
  }

  test("desabilita botão Enviar para API sem take", () => {
    render(
      <Tema nome="bambu">
        <HarmonyTab take={null} />
      </Tema>,
    )
    expect(screen.getByRole("button", { name: "Enviar para API" })).toBeDisabled()
  })

  test("envia o take atual, abre o modal com os dados da API e mantém os cards principais intactos", async () => {
    const usuario = userEvent.setup()
    const wav = new Blob([new Uint8Array(256)], { type: "audio/wav" })
    const exportarParaAnaliseMusical = vi.fn().mockResolvedValue(wav)
    const audioMock = { exportarParaAnaliseMusical } as unknown as SessaoAudio

    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify(respostaValida), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    )
    vi.stubGlobal("fetch", fetchMock)

    render(
      <Tema nome="bambu">
        <HarmonyTab
          audio={audioMock}
          take={takeMock}
        />
      </Tema>,
    )

    await usuario.click(screen.getByRole("button", { name: "Enviar para API" }))

    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeInTheDocument()
    })

    expect(exportarParaAnaliseMusical).toHaveBeenCalledWith(7, expect.any(AbortSignal))
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toBe("https://localhost:7174/api/harmonia/v1/analises")

    const dialog = screen.getByRole("dialog")
    expect(within(dialog).getByText("Análise de Harmonia (API)")).toBeInTheDocument()
    expect(within(dialog).getByText("C maior")).toBeInTheDocument()
    expect(within(dialog).getByText("Versão 1")).toBeInTheDocument()
    expect(within(dialog).getByText("Cmaj7")).toBeInTheDocument()
    expect(within(dialog).getByText("C4")).toBeInTheDocument()
    expect(within(dialog).getByText("E4")).toBeInTheDocument()

    await usuario.click(within(dialog).getByRole("tab", { name: "BTC" }))
    expect(within(dialog).getByText("C:maj7")).toBeInTheDocument()
    expect(within(dialog).getByText("G4")).toBeInTheDocument()

    await usuario.click(within(dialog).getByRole("tab", { name: "Basic Pitch" }))
    expect(within(dialog).getByText("B4")).toBeInTheDocument()

    await usuario.click(within(dialog).getByRole("tab", { name: "Comparação" }))
    expect(within(dialog).getByText("Chordino e BTC concordaram em Cmaj7.")).toBeInTheDocument()

    // Os cards principais do fluxo local não devem ser preenchidos pela resposta da API
    expect(screen.getAllByText("—").length).toBeGreaterThanOrEqual(3)

    await usuario.click(within(dialog).getByText("Fechar"))
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    })

    expect(screen.getByRole("button", { name: "Ver retorno da API" })).toBeInTheDocument()
  })

  test("permite editar a URL da API, testar a conexão e enviar o take para a nova URL", async () => {
    const usuario = userEvent.setup()
    const wav = new Blob([new Uint8Array(256)], { type: "audio/wav" })
    const exportarParaAnaliseMusical = vi.fn().mockResolvedValue(wav)
    const audioMock = { exportarParaAnaliseMusical } as unknown as SessaoAudio

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 405 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify(respostaValida), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
    vi.stubGlobal("fetch", fetchMock)

    render(
      <Tema nome="bambu">
        <HarmonyTab
          audio={audioMock}
          take={takeMock}
        />
      </Tema>,
    )

    const campoUrl = screen.getByLabelText("URL da API de harmonia")
    await usuario.clear(campoUrl)
    await usuario.type(campoUrl, "https://api-publica.exemplo.com")

    await usuario.click(screen.getByRole("button", { name: "Testar conexão" }))

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(/Conexão OK/)
    })
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://api-publica.exemplo.com/api/harmonia/v1/analises",
    )
    expect(fetchMock.mock.calls[0][1]?.method).toBe("GET")

    await usuario.click(screen.getByRole("button", { name: "Enviar para API" }))

    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeInTheDocument()
    })
    expect(fetchMock.mock.calls[1][0]).toBe(
      "https://api-publica.exemplo.com/api/harmonia/v1/analises",
    )
    expect(fetchMock.mock.calls[1][1]?.method).toBe("POST")
  })
})

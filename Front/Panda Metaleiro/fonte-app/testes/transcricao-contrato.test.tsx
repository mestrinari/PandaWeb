import { describe, expect, test, vi } from "vitest"

import { type Job, conciliar, jobSchema } from "../src/api/transcricao/contrato"
import { ErroTranscricao, criarClienteHttp } from "../src/api/transcricao/http"

const id = "8e03a940-c5dd-4c05-9c4d-52778b194f8f"
const tentativa = "80b80057-e497-4fce-b05f-036bc4f7cabf"
const base = { id, tentativa, revisao: 0, atualizadoEm: "2026-12-16T20:10:00Z", segundos: 1 }
const fila: Job = { ...base, estado: "enfileirado" }
const processo: Job = { ...base, estado: "processando", revisao: 2, progresso: 0.5 }
const concluido: Job = {
  ...base,
  estado: "concluido",
  revisao: 3,
  texto: "Teste",
  segmentos: [{ inicio: 0, fim: 0.5, texto: "Teste" }],
}
const sinal = () => new AbortController().signal
const resposta = (v: unknown) =>
  new Response(JSON.stringify(v), { status: 200, headers: { "Content-Type": "application/json" } })
const wav = new Blob([new Uint8Array(32044)], { type: "audio/wav" })
const envio = {
  tentativa,
  audio: wav,
  midia: {
    takeId: 1,
    origem: "arquivo" as const,
    formato: "audio/wav" as const,
    bytes: wav.size,
    segundos: 1,
  },
}

describe("Contrato da transcrição", () => {
  test("valida conclusão, rejeita segmentos fora da duração e em sobreposição", () => {
    expect(jobSchema.parse(concluido)).toEqual(concluido)
    const segmentos = [
      { inicio: 0, fim: 0.7, texto: "um" },
      { inicio: 0.6, fim: 1, texto: "dois" },
    ]
    expect(jobSchema.safeParse({ ...concluido, segmentos }).success).toBe(false)
    expect(
      jobSchema.safeParse({ ...concluido, segmentos: [{ inicio: 0, fim: 2, texto: "um" }] })
        .success,
    ).toBe(false)
    expect(jobSchema.safeParse({ ...fila, estado: "ignorado" }).success).toBe(false)
  })

  test("protege a ordem dos estados e o resultado terminal em corridas", () => {
    expect(conciliar(processo, { ...fila, revisao: 4 })).toBe(processo)
    expect(conciliar(processo, { ...processo, revisao: 3, progresso: 0.4 })).toBe(processo)
    expect(
      conciliar(processo, { ...concluido, revisao: 5, atualizadoEm: "2026-12-15T20:10:00Z" }),
    ).toBe(processo)
    expect(conciliar(processo, concluido)).toBe(concluido)
    expect(conciliar(concluido, { ...base, revisao: 7, estado: "cancelado" })).toBe(concluido)
  })

  test("manda somente WAV e chave de tentativa, com mesmo destino em consulta e cancelamento", async () => {
    const rede = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(resposta(fila))
      .mockResolvedValueOnce(resposta(processo))
      .mockResolvedValueOnce(resposta({ ...base, revisao: 3, estado: "cancelado" }))
    const cliente = criarClienteHttp("https://panda.test", rede)
    await expect(cliente.criar(envio, sinal())).resolves.toMatchObject(fila)
    const [url, init] = rede.mock.calls[0]
    expect(String(url)).toBe("https://panda.test/api/transcricao/v1/jobs")
    expect(init).toMatchObject({
      body: wav,
      credentials: "same-origin",
      cache: "no-store",
      redirect: "error",
      headers: { "Idempotency-Key": tentativa, "Content-Type": "audio/wav" },
    })
    await expect(cliente.porTentativa(tentativa, sinal())).resolves.toMatchObject(processo)
    expect(rede.mock.calls[1][1]?.body).toBeUndefined()
    await expect(cliente.cancelar(id, sinal())).resolves.toMatchObject({ estado: "cancelado" })
    expect(rede.mock.calls[2][1]?.method).toBe("DELETE")
  })

  test.each([401, 403, 409, 413, 415, 429, 503])(
    "mapeia HTTP %i e não reenvia automaticamente",
    async (status) => {
      const rede = vi
        .fn<typeof fetch>()
        .mockResolvedValue(new Response(null, { status, headers: { "Retry-After": "3" } }))
      await expect(
        criarClienteHttp("https://panda.test", rede).criar(envio, sinal()),
      ).rejects.toMatchObject({ status, aguardarMs: 3000 })
      expect(rede).toHaveBeenCalledTimes(1)
    },
  )

  test("rejeita JSON inválido, identidade trocada e mídia incompatível", async () => {
    const rede = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(resposta({}))
      .mockResolvedValueOnce(
        resposta({
          ...fila,
          tentativa: id,
        }),
      )
      .mockResolvedValueOnce(resposta({ ...fila, id: tentativa }))
    const cliente = criarClienteHttp("https://panda.test", rede)
    await expect(cliente.consultar(id, sinal())).rejects.toBeInstanceOf(ErroTranscricao)
    await expect(cliente.criar(envio, sinal())).rejects.toBeInstanceOf(ErroTranscricao)
    await expect(cliente.consultar(id, sinal())).rejects.toBeInstanceOf(ErroTranscricao)
    await expect(
      cliente.criar({ ...envio, midia: { ...envio.midia, bytes: 42 } }, sinal()),
    ).rejects.toBeDefined()
    expect(rede).toHaveBeenCalledTimes(3)
  })

  test("distingue timeout de abort por desmontagem sem criar outra tentativa", async () => {
    const rede = vi.fn<typeof fetch>(
      (_, init) =>
        new Promise((_, rejeitar) =>
          init?.signal?.addEventListener("abort", () => rejeitar(init.signal?.reason), {
            once: true,
          }),
        ),
    )
    await expect(
      criarClienteHttp("https://panda.test", rede, 5).criar(envio, sinal()),
    ).rejects.toThrow(/excedeu o prazo/)
    const c = new AbortController()
    const pendente = criarClienteHttp("https://panda.test", rede).consultar(id, c.signal)
    c.abort()
    await expect(pendente).rejects.toMatchObject({ name: "AbortError" })
    expect(rede).toHaveBeenCalledTimes(2)
  })
})

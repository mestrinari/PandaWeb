import { afterEach, describe, expect, it, vi } from "vitest"

import { definirTokenApi } from "../src/api/autenticacao"
import { getApiV1TeoriaMusicalResumo } from "../src/api/kubb/clients/getApiV1TeoriaMusicalResumo"
import { criarClienteMaestro } from "../src/api/maestro/cliente"

const estado = vi.hoisted(() => ({
  usuario: null as null | { getIdToken: ReturnType<typeof vi.fn> },
  restaurar: vi.fn(),
}))
vi.mock("../src/api/firebaseAuth", () => ({
  firebaseConfigurado: true,
  obterAuthAnotacoes: () => ({
    get currentUser() {
      return estado.usuario
    },
    authStateReady: estado.restaurar,
  }),
}))
afterEach(() => {
  definirTokenApi("")
  estado.usuario = null
  vi.restoreAllMocks()
})

it("build gateway seleciona a API local configurada", async () => {
  vi.stubEnv("VITE_MAESTRO_API_URL", "http://127.0.0.1:5080")
  vi.resetModules()
  try {
    const cliente = await import("../src/api/maestro/cliente")
    expect(cliente.normalizarBaseUrlMaestro()).toBe("http://127.0.0.1:5080")
  } finally {
    vi.unstubAllEnvs()
    vi.resetModules()
  }
})

describe("Bearer nas chamadas da API Maestro", () => {
  it("aguarda restaurar o login e envia o idToken no fetch real", async () => {
    const getIdToken = vi
      .fn()
      .mockResolvedValueOnce("id-token-inicial")
      .mockResolvedValueOnce("id-token-renovado")
    estado.restaurar.mockImplementation(async () => {
      await Promise.resolve()
      estado.usuario = { getIdToken }
    })
    const requisicoes: Request[] = []
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      requisicoes.push(input as Request)
      return new Response("{}", { headers: { "Content-Type": "application/json" } })
    })
    const client = criarClienteMaestro({ baseURL: "https://api.exemplo.test" })
    await getApiV1TeoriaMusicalResumo({ client, validate: false })
    await getApiV1TeoriaMusicalResumo({ client, validate: false })
    expect(requisicoes[0].headers.get("Authorization")).toBe("Bearer id-token-inicial")
    expect(requisicoes[1].headers.get("Authorization")).toBe("Bearer id-token-renovado")
  })
  it("usa o Bearer manual quando informado", async () => {
    definirTokenApi("Bearer token-manual")
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("{}", { headers: { "Content-Type": "application/json" } }))
    const client = criarClienteMaestro({ baseURL: "https://api.exemplo.test" })
    await getApiV1TeoriaMusicalResumo({ client, validate: false })
    expect((fetchMock.mock.calls[0][0] as Request).headers.get("Authorization")).toBe(
      "Bearer token-manual",
    )
  })
})

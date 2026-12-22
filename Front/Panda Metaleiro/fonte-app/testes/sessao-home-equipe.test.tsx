import { StrictMode } from "react"
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import type { Auth, User } from "firebase/auth"

const fixture = vi.hoisted(() => ({
  equipe: true, configurado: true, auth: null as unknown as Auth, signIn: vi.fn(), signOut: vi.fn(),
  persistir: vi.fn(), token: vi.fn(),
}))
vi.mock("../src/compartilhado/publicacaoEquipe", () => ({
  get PUBLICACAO_EQUIPE() { return fixture.equipe }, origemPublicacao: () => "https://www.pandametaleiro.com.br",
}))
vi.mock("../src/api/firebaseAuth", () => ({
  get firebaseConfigurado() { return fixture.configurado }, obterAuthAnotacoes: () => fixture.auth,
  config: { projectId: "fixture-project" },
}))
vi.mock("firebase/auth", () => ({
  browserLocalPersistence: "local", setPersistence: fixture.persistir,
  signInWithCustomToken: fixture.signIn, signOut: fixture.signOut,
  GoogleAuthProvider: vi.fn(), signInWithPopup: vi.fn(),
  onAuthStateChanged: (_auth: Auth, callback: (user: User | null) => void) => { callback(fixture.auth.currentUser); return () => {} },
}))
vi.mock("../src/paginas/inicio/Catalogo", () => ({ default: () => <p>Catálogo completo</p> }))
vi.mock("../src/modulos/mochila/abas/TreinoTab", () => ({ default: () => <p>Ferramentas de treino</p> }))
vi.mock("../src/modulos/OSMD/ScoreView", () => ({ default: () => <p>Prévia da partitura</p> }))

type Envio = { url: string; method: string; headers: Headers }
let envios: Envio[]
const claims = () => ({ autenticado: true, expiraEm: Math.floor(Date.now() / 1000) + 3600 })
function rede(membro: boolean) {
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = input instanceof Request ? input : undefined
    const url = request?.url || String(input)
    envios.push({ url, method: init?.method || request?.method || "GET", headers: new Headers(init?.headers || request?.headers) })
    if (url === "/auth/sessao") return Response.json(membro ? claims() : { autenticado: false })
    if (url === "/api/v1/autenticacao/access") return Response.json({ token: "custom-token-fixture", uid: "uid-a", expiraEm: claims().expiraEm })
    return Response.json({})
  }))
}

beforeEach(() => {
  vi.resetModules(); vi.clearAllMocks(); envios = []
  fixture.equipe = true; fixture.configurado = true
  fixture.auth = { currentUser: null, authStateReady: vi.fn(async () => {}) } as unknown as Auth
  fixture.token.mockReset().mockResolvedValue("id-token-fixture")
  fixture.signOut.mockImplementation(async () => { Object.assign(fixture.auth, { currentUser: null }) })
  fixture.signIn.mockImplementation(async () => {
    const user = { uid: "uid-a", getIdToken: fixture.token } as unknown as User
    Object.assign(fixture.auth, { currentUser: user }); return { user }
  })
  rede(false)
})
afterEach(async () => {
  cleanup()
  const site = await import("../src/api/sessaoSite"); site.encerrarSessaoSite()
  vi.unstubAllGlobals(); vi.useRealTimers()
})

it("Home anonima consulta apenas a sessao e conserva Mochila e Partitura acessiveis", async () => {
  const { default: Home } = await import("../src/paginas/inicio/Home")
  const abrir = vi.fn()
  render(<StrictMode><Home openModule={abrir} /></StrictMode>)
  expect(await screen.findByText("Navegando sem conta")).toBeVisible()
  expect(screen.getByRole("link", { name: "Entrar na conta" })).toHaveAttribute("href", "/auth/entrar")
  fireEvent.click(screen.getByRole("button", { name: /CLAREIRA DE ESTUDOMochila/ }))
  fireEvent.click(screen.getByRole("button", { name: /MusicalPartitura/ }))
  expect(abrir.mock.calls).toEqual([["mochila"], ["partitura"]])
  expect(screen.queryByRole("button", { name: /Pet AI ·/ })).toBeNull()
  expect(screen.queryByRole("button", { name: /Tutor de Violão/ })).toBeNull()
  expect(screen.queryByRole("button", { name: /Laboratório Kubb/ })).toBeNull()
  expect(screen.queryByRole("button", { name: "Sair do site" })).toBeNull()
  expect(envios.map((e) => e.url)).toEqual(["/auth/sessao"])
  expect(fixture.signIn).not.toHaveBeenCalled()
})

it("membro confirmado libera todos os modulos na Home sem iniciar Firebase antecipadamente", async () => {
  rede(true)
  const { default: Home } = await import("../src/paginas/inicio/Home")
  render(<StrictMode><Home openModule={vi.fn()} /></StrictMode>)
  expect(await screen.findByText("Conta da equipe conectada")).toBeVisible()
  expect(screen.getByRole("button", { name: /Pet AI ·/ })).toBeEnabled()
  expect(screen.getByRole("button", { name: /Tutor de Violão/ })).toBeEnabled()
  expect(screen.getByRole("button", { name: /Laboratório Kubb/ })).toBeEnabled()
  expect(screen.getByText("Catálogo completo")).toBeVisible()
  expect(screen.getByRole("button", { name: "Sair do site" })).toBeVisible()
  expect(envios.map((e) => e.url)).toEqual(["/auth/sessao"])
  expect(fixture.signIn).not.toHaveBeenCalled()
})

it("visitante navega nos modulos reais Mochila e Partitura sem bootstrap Firebase", async () => {
  const { default: App } = await import("../src/App")
  render(<App />)
  await screen.findByText("Navegando sem conta")
  fireEvent.click(screen.getByRole("button", { name: /CLAREIRA DE ESTUDOMochila/ }))
  // Os imports lazy reais compilam um grafo grande no ambiente de testes frio.
  expect(await screen.findByRole("main", { name: "Mochila" }, { timeout: 5000 })).toBeVisible()
  fireEvent.click(screen.getByRole("tab", { name: /Conta/ }))
  await waitFor(() => expect(screen.getAllByRole("link", { name: "Entrar na conta" })).toHaveLength(2))
  fireEvent.click(screen.getByRole("button", { name: "Voltar à clareira" }))
  fireEvent.click(screen.getByRole("button", { name: /MusicalPartitura/ }))
  expect(await screen.findByRole("main", { name: "Partitura" }, { timeout: 5000 })).toBeVisible()
  expect(envios.every((e) => e.url === "/auth/sessao")).toBe(true)
  expect(fixture.signIn).not.toHaveBeenCalled()
}, 15000)

it("primeira chamada protegida troca Access por Firebase e envia ID token Bearer nos dados", async () => {
  rede(true)
  const { default: Home } = await import("../src/paginas/inicio/Home")
  render(<Home openModule={vi.fn()} />)
  await screen.findByText("Conta da equipe conectada")
  const { criarClienteMaestro } = await import("../src/api/maestro/cliente")
  const { getApiV1TeoriaMusicalResumo } = await import("../src/api/kubb/clients/getApiV1TeoriaMusicalResumo")
  await getApiV1TeoriaMusicalResumo({ client: criarClienteMaestro(), validate: false })
  const bootstrap = envios.find((e) => e.url === "/api/v1/autenticacao/access")!
  expect(bootstrap.method).toBe("POST"); expect(bootstrap.headers.has("Authorization")).toBe(false)
  const dados = envios.find((e) => e.url.endsWith("/api/v1/teoria-musical/resumo"))!
  expect(dados.headers.get("Authorization")).toBe("Bearer id-token-fixture")
  expect(fixture.signIn).toHaveBeenCalledWith(fixture.auth, "custom-token-fixture")
  expect(envios.some((e) => e.headers.has("CF-Access-Client-Secret"))).toBe(false)
  await getApiV1TeoriaMusicalResumo({ client: criarClienteMaestro(), validate: false })
  expect(envios.filter((e) => e.url === "/api/v1/autenticacao/access")).toHaveLength(1)
})

it("visitante nao envia requisicao de dados nem reutiliza Firebase persistido", async () => {
  Object.assign(fixture.auth, { currentUser: { uid: "uid-antigo", getIdToken: fixture.token } })
  const { criarClienteMaestro } = await import("../src/api/maestro/cliente")
  const { getApiV1TeoriaMusicalResumo } = await import("../src/api/kubb/clients/getApiV1TeoriaMusicalResumo")
  await expect(getApiV1TeoriaMusicalResumo({ client: criarClienteMaestro(), validate: false })).rejects.toThrow()
  expect(envios.map((e) => e.url)).toEqual(["/auth/sessao"])
  expect(fixture.token).not.toHaveBeenCalled(); expect(fixture.signIn).not.toHaveBeenCalled()
})

it("nao envia dados com Bearer se a conta sair enquanto getIdToken responde", async () => {
  rede(true)
  fixture.token.mockImplementation(async () => { Object.assign(fixture.auth, { currentUser: null }); return "id-token-fixture" })
  const { criarClienteMaestro } = await import("../src/api/maestro/cliente")
  const { getApiV1TeoriaMusicalResumo } = await import("../src/api/kubb/clients/getApiV1TeoriaMusicalResumo")
  await expect(getApiV1TeoriaMusicalResumo({ client: criarClienteMaestro(), validate: false })).rejects.toThrow()
  expect(envios.map((e) => e.url)).toEqual(["/auth/sessao", "/api/v1/autenticacao/access"])
})

it("configuracao Firebase ausente nao resulta em chamada de dados sem Bearer", async () => {
  fixture.configurado = false
  const { criarClienteMaestro } = await import("../src/api/maestro/cliente")
  const { getApiV1TeoriaMusicalResumo } = await import("../src/api/kubb/clients/getApiV1TeoriaMusicalResumo")
  await expect(getApiV1TeoriaMusicalResumo({ client: criarClienteMaestro(), validate: false })).rejects.toThrow()
  expect(envios).toEqual([])
})

it("falha ao verificar equipe preserva navegacao e permite tentar novamente", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({}, { status: 503 })))
  const { default: Home } = await import("../src/paginas/inicio/Home")
  render(<Home openModule={vi.fn()} />)
  expect(await screen.findByText("Não foi possível verificar sua conta.")).toBeVisible()
  expect(screen.getByRole("button", { name: /CLAREIRA DE ESTUDOMochila/ })).toBeEnabled()
  expect(screen.queryByRole("button", { name: /Pet AI ·/ })).toBeNull()
  rede(true)
  fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }))
  expect(await screen.findByText("Conta da equipe conectada")).toBeVisible()
})

it("uma conta Firebase persistida nao libera modulos enquanto o servidor verifica a equipe", async () => {
  Object.assign(fixture.auth, { currentUser: { uid: "uid-antigo", getIdToken: fixture.token } })
  let resolver!: (r: Response) => void
  vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((resolve) => { resolver = resolve })))
  const { default: Home } = await import("../src/paginas/inicio/Home")
  render(<Home openModule={vi.fn()} />)
  expect(screen.queryByRole("button", { name: /Pet AI ·/ })).toBeNull()
  await act(async () => { resolver(Response.json({ autenticado: false })) })
  expect(await screen.findByText("Navegando sem conta")).toBeVisible()
  expect(fixture.token).not.toHaveBeenCalled()
})

it("nao pede login nem consulta Access no ambiente local", async () => {
  fixture.equipe = false
  const { default: Home } = await import("../src/paginas/inicio/Home")
  render(<Home openModule={vi.fn()} />)
  expect(screen.getByRole("button", { name: /Pet AI ·/ })).toBeVisible()
  expect(screen.queryByRole("link", { name: "Entrar na conta" })).toBeNull()
  expect(envios).toEqual([])
})

it("expiracao e logout removem a liberacao visual da equipe", async () => {
  vi.useFakeTimers()
  rede(true)
  const site = await import("../src/api/sessaoSite")
  await site.consultarSessaoSite()
  expect(site.estadoSessaoSite()).toBe("autenticado")
  await vi.advanceTimersByTimeAsync(3600 * 1000)
  expect(site.estadoSessaoSite()).toBe("anonimo")
  await site.consultarSessaoSite(true)
  site.encerrarSessaoSite()
  expect(site.estadoSessaoSite()).toBe("anonimo")
})

it("logout durante a consulta nao restaura a liberacao com resposta atrasada", async () => {
  let resolver!: (r: Response) => void
  vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((resolve) => { resolver = resolve })))
  const site = await import("../src/api/sessaoSite")
  const pendente = site.consultarSessaoSite()
  site.encerrarSessaoSite()
  resolver(Response.json(claims()))
  expect(await pendente).toBe(false)
  expect(site.estadoSessaoSite()).toBe("anonimo")
})

it.each([{ autenticado: true }, { autenticado: true, expiraEm: 1 }, { autenticado: true, expiraEm: 9999999999 }])("resposta de sessao sem validade aceitavel nao libera equipe: %j", async (body) => {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json(body)))
  const site = await import("../src/api/sessaoSite")
  await expect(site.consultarSessaoSite()).rejects.toThrow()
  expect(site.estadoSessaoSite()).toBe("indisponivel")
})

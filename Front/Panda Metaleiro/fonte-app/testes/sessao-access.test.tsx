import { beforeEach, afterEach, describe, expect, it, vi } from "vitest"
import type { Auth } from "firebase/auth"

const sdk = vi.hoisted(() => ({ signIn: vi.fn(), signOut: vi.fn(), persist: vi.fn() }))
vi.mock("../src/api/sessaoSite", () => ({ consultarSessaoSite: async () => true, estadoSessaoSite: () => "autenticado" }))
vi.mock("firebase/auth", () => ({
  browserLocalPersistence: "local", setPersistence: sdk.persist,
  signInWithCustomToken: sdk.signIn, signOut: sdk.signOut,
}))
let auth: Auth
const valid = (uid = "uid-a") => ({ token: "custom-token-fixture", uid, expiraEm: Math.floor(Date.now() / 1000) + 3600 })
beforeEach(() => {
  vi.resetModules(); vi.clearAllMocks()
  auth = { currentUser: null, authStateReady: vi.fn(async () => {}) } as unknown as Auth
  sdk.persist.mockResolvedValue(undefined)
  sdk.signOut.mockImplementation(async () => { Object.assign(auth, { currentUser: null }) })
  sdk.signIn.mockImplementation(async () => { const user = { uid: "uid-a" }; Object.assign(auth, { currentUser: user }); return { user } })
})
afterEach(() => vi.unstubAllGlobals())
describe("sessao unica Access e Firebase", () => {
  it("une chamadas simultaneas e confirma o UID antes de liberar a conta", async () => {
    const fetcher = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => Response.json(valid())); vi.stubGlobal("fetch", fetcher)
    const sso = await import("../src/api/sessaoAccess")
    const a = sso.conectarContaAccess(auth), b = sso.conectarContaAccess(auth)
    expect(a).toBe(b); await a
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(fetcher.mock.calls[0][0]).toBe("/api/v1/autenticacao/access")
    const init = (fetcher.mock.calls[0] as unknown as [string, RequestInit])[1]
    expect(init.credentials).toBe("same-origin"); expect(init.redirect).toBe("error"); expect(init.body).toBeUndefined()
    expect(new Headers(init.headers).has("Authorization")).toBe(false)
    expect(sdk.signIn).toHaveBeenCalledWith(auth, "custom-token-fixture")
    expect(sso.contaAccessConfirmada(auth, auth.currentUser)).toBe(true)
    await sso.conectarContaAccess(auth); expect(fetcher).toHaveBeenCalledTimes(1)
  })
  it("troca a conta persistida somente pela identidade confirmada pelo servidor", async () => {
    Object.assign(auth, { currentUser: { uid: "uid-antigo" } })
    vi.stubGlobal("fetch", vi.fn(async () => Response.json(valid())))
    const sso = await import("../src/api/sessaoAccess")
    expect(sso.contaAccessConfirmada(auth, auth.currentUser)).toBe(false)
    await sso.conectarContaAccess(auth)
    expect(sdk.signOut).toHaveBeenCalledTimes(1)
    expect(auth.currentUser?.uid).toBe("uid-a")
  })
  it.each([403, 503])("nao reutiliza conta persistida quando a API responde %s", async (status) => {
    Object.assign(auth, { currentUser: { uid: "uid-antigo" } })
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({}, { status })))
    const sso = await import("../src/api/sessaoAccess")
    await expect(sso.conectarContaAccess(auth)).rejects.toThrow("Nao foi possivel conectar")
    expect(auth.currentUser).toBeNull(); expect(sdk.signIn).not.toHaveBeenCalled()
    expect(sso.estadoSessaoAccess()).toBe("indisponivel")
  })
  it.each([{ token: "fixture", uid: "uid-a", expiraEm: 1 }, { uid: "uid-a" }, { ...valid(), uid: "" }])("rejeita resposta incompleta ou expirada", async (body) => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json(body)))
    const sso = await import("../src/api/sessaoAccess")
    await expect(sso.conectarContaAccess(auth)).rejects.toThrow(); expect(sdk.signIn).not.toHaveBeenCalled()
  })
  it("recusa um UID diferente do devolvido pelo Firebase", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json(valid("uid-b"))))
    const sso = await import("../src/api/sessaoAccess")
    await expect(sso.conectarContaAccess(auth)).rejects.toThrow()
    expect(auth.currentUser).toBeNull()
  })
  it("nao restaura sessao se o usuario sair durante a conexao", async () => {
    let release!: (r: Response) => void
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((resolve) => { release = resolve })))
    const sso = await import("../src/api/sessaoAccess")
    const attempt = sso.conectarContaAccess(auth)
    await vi.waitFor(() => expect(release).toBeTypeOf("function"))
    sso.encerrarSessaoAccess(auth); release(Response.json(valid()))
    await expect(attempt).rejects.toThrow(); expect(sdk.signIn).not.toHaveBeenCalled()
    expect(sso.estadoSessaoAccess()).toBe("saindo")
  })
  it("reconecta ao mudar a conta sem repetir a operacao recusada", async () => {
    const fetcher = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => Response.json(valid())); vi.stubGlobal("fetch", fetcher)
    const sso = await import("../src/api/sessaoAccess"); await sso.conectarContaAccess(auth)
    await sso.revalidarContaDivergente(Response.json({ codigo: "SESSAO_DIVERGENTE" }, { status: 403 }), auth)
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(fetcher.mock.calls.every((args) => args[0] === "/api/v1/autenticacao/access")).toBe(true)
  })
})

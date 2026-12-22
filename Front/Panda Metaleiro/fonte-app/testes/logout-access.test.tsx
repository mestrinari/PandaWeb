import { beforeEach, expect, it, vi } from "vitest"
import { sairAnotacoes } from "../src/modulos/mochila/anotacoes/firebase"

const fixture = vi.hoisted(() => ({ equipe: true, configurado: true, auth: {}, obterAuth: vi.fn(), signOut: vi.fn(), pausar: vi.fn(), encerrar: vi.fn(), navegar: vi.fn() }))
vi.mock("firebase/auth", () => ({ GoogleAuthProvider: vi.fn(), browserLocalPersistence: {}, onAuthStateChanged: vi.fn(), setPersistence: vi.fn(), signInWithPopup: vi.fn(), signOut: fixture.signOut }))
vi.mock("../src/api/firebaseAuth", () => ({ config: {}, get firebaseConfigurado() { return fixture.configurado }, obterAuthAnotacoes: fixture.obterAuth }))
vi.mock("../src/api/maestro/cliente", () => ({ obterUrlMaestroSalva: () => "https://fixture.invalid/api/v1" }))
vi.mock("../src/api/sessaoAccess", () => ({ encerrarSessaoAccess: fixture.encerrar }))
vi.mock("../src/api/saidaAccess", () => ({ sairDoAccess: fixture.navegar }))
vi.mock("../src/compartilhado/publicacaoEquipe", () => ({ get PUBLICACAO_EQUIPE() { return fixture.equipe } }))
vi.mock("../src/modulos/mochila/sincronizacao/transporte", () => ({ definirContaSincronizacao: fixture.pausar }))
beforeEach(() => {
  vi.clearAllMocks(); fixture.equipe = true; fixture.configurado = true
  fixture.obterAuth.mockReset().mockReturnValue(fixture.auth)
  fixture.signOut.mockReset().mockResolvedValue(undefined)
})

it("suspende a sincronizacao e encerra Firebase antes de sair do Access", async () => {
  await sairAnotacoes()
  expect(fixture.pausar).toHaveBeenCalledWith(null)
  expect(fixture.encerrar).toHaveBeenCalledWith(fixture.auth)
  expect(fixture.signOut).toHaveBeenCalledWith(fixture.auth)
  expect(fixture.navegar).toHaveBeenCalledOnce()
  expect(fixture.pausar.mock.invocationCallOrder[0]).toBeLessThan(fixture.signOut.mock.invocationCallOrder[0])
  expect(fixture.signOut.mock.invocationCallOrder[0]).toBeLessThan(fixture.navegar.mock.invocationCallOrder[0])
})
it("encerra Access mesmo sem Firebase configurado", async () => {
  fixture.configurado = false
  await sairAnotacoes()
  expect(fixture.pausar).toHaveBeenCalledWith(null)
  expect(fixture.obterAuth).not.toHaveBeenCalled()
  expect(fixture.navegar).toHaveBeenCalledOnce()
})
it("falha no signOut Firebase nao impede sair do site", async () => {
  fixture.signOut.mockRejectedValue(new Error("fixture indisponivel"))
  await expect(sairAnotacoes()).resolves.toBeUndefined()
  expect(fixture.navegar).toHaveBeenCalledOnce()
})
it("falha ao inicializar Firebase nao impede sair do Access", async () => {
  fixture.obterAuth.mockImplementation(() => { throw new Error("fixture indisponivel") })
  await sairAnotacoes()
  expect(fixture.signOut).not.toHaveBeenCalled()
  expect(fixture.navegar).toHaveBeenCalledOnce()
})
it("ambiente local encerra somente Firebase", async () => {
  fixture.equipe = false
  await sairAnotacoes()
  expect(fixture.pausar).toHaveBeenCalledWith(null)
  expect(fixture.signOut).toHaveBeenCalledWith(fixture.auth)
  expect(fixture.encerrar).not.toHaveBeenCalled()
  expect(fixture.navegar).not.toHaveBeenCalled()
})
it("mantem o tratamento de falha do logout local", async () => {
  fixture.equipe = false; fixture.signOut.mockRejectedValue(new Error("fixture local"))
  await expect(sairAnotacoes()).rejects.toThrow("fixture local")
  expect(fixture.navegar).not.toHaveBeenCalled()
})

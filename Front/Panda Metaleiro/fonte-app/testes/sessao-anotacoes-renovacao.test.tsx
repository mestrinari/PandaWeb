import { beforeEach, expect, it, vi } from "vitest"
import type { User } from "firebase/auth"
import { sessaoDoUsuario } from "../src/modulos/mochila/anotacoes/firebase"

const fixture = vi.hoisted(() => ({
  auth: { currentUser: null as User | null, authStateReady: vi.fn() }, conectar: vi.fn(),
}))
vi.mock("firebase/auth", () => ({ GoogleAuthProvider: vi.fn(), browserLocalPersistence: {}, onAuthStateChanged: vi.fn(), setPersistence: vi.fn(), signInWithPopup: vi.fn(), signOut: vi.fn() }))
vi.mock("../src/api/firebaseAuth", () => ({ config: { projectId: "fixture-project" }, firebaseConfigurado: true, obterAuthAnotacoes: () => fixture.auth }))
vi.mock("../src/api/maestro/cliente", () => ({ obterUrlMaestroSalva: () => "https://www.pandametaleiro.com.br/api/v1" }))
vi.mock("../src/api/sessaoAccess", () => ({ conectarContaAccess: fixture.conectar }))
vi.mock("../src/compartilhado/publicacaoEquipe", () => ({ PUBLICACAO_EQUIPE: true }))
vi.mock("../src/modulos/mochila/sincronizacao/transporte", () => ({ definirContaSincronizacao: vi.fn() }))

const user = (uid: string, token: string) => ({ uid, getIdToken: vi.fn(async () => token) }) as unknown as User
beforeEach(() => { vi.clearAllMocks(); fixture.auth.authStateReady.mockResolvedValue(undefined); fixture.conectar.mockResolvedValue(undefined) })

it("usa o usuario atual apos renovar o Access mesmo quando o UID permanece igual", async () => {
  const antigo = user("uid-a", "token-da-sessao-anterior"), atual = user("uid-a", "token-da-sessao-renovada")
  fixture.auth.currentUser = antigo
  fixture.conectar.mockImplementation(async () => { fixture.auth.currentUser = atual })
  expect(await sessaoDoUsuario(antigo).obterToken(true)).toBe("token-da-sessao-renovada")
  expect(antigo.getIdToken).not.toHaveBeenCalled()
  expect(atual.getIdToken).toHaveBeenCalledWith(true)
})
it("nao retorna token de outra conta se o UID mudar durante a renovacao", async () => {
  const antigo = user("uid-a", "token-a"), outro = user("uid-b", "token-b")
  fixture.auth.currentUser = antigo
  fixture.conectar.mockImplementation(async () => { fixture.auth.currentUser = outro })
  await expect(sessaoDoUsuario(antigo).obterToken()).rejects.toMatchObject({ name: "AbortError" })
  expect(outro.getIdToken).not.toHaveBeenCalled()
  expect(antigo.getIdToken).not.toHaveBeenCalled()
})
it("nao retorna token se houver logout enquanto o Access reconecta", async () => {
  const antigo = user("uid-a", "token-a"); fixture.auth.currentUser = antigo
  fixture.conectar.mockImplementation(async () => { fixture.auth.currentUser = null })
  await expect(sessaoDoUsuario(antigo).obterToken()).rejects.toMatchObject({ name: "AbortError" })
  expect(antigo.getIdToken).not.toHaveBeenCalled()
})
it("suspende o token se a conta mudar enquanto o Firebase responde", async () => {
  const antigo = user("uid-a", "token-a"), outro = user("uid-b", "token-b"); fixture.auth.currentUser = antigo
  vi.mocked(antigo.getIdToken).mockImplementation(async () => { fixture.auth.currentUser = outro; return "token-a" })
  await expect(sessaoDoUsuario(antigo).obterToken()).rejects.toMatchObject({ name: "AbortError" })
})

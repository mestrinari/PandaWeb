import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import EntradaConta from "../src/modulos/mochila/integracao/EntradaConta"

const fixture = vi.hoisted(() => ({ equipe: true, site: "autenticado", estado: "indisponivel", entrar: vi.fn() }))
vi.mock("../src/api/sessaoSite", () => ({ estadoSessaoSite: () => fixture.site, observarSessaoSite: () => () => {}, URL_ENTRADA_SITE: "/auth/entrar" }))
vi.mock("../src/compartilhado/publicacaoEquipe", () => ({ get PUBLICACAO_EQUIPE() { return fixture.equipe } }))
vi.mock("../src/api/sessaoAccess", () => ({ estadoSessaoAccess: () => fixture.estado, observarEstadoAccess: () => () => {} }))
vi.mock("../src/modulos/mochila/anotacoes/firebase", () => ({ entrarAnotacoes: fixture.entrar }))
beforeEach(() => { fixture.equipe = true; fixture.site = "autenticado"; fixture.estado = "indisponivel"; fixture.entrar.mockReset().mockResolvedValue(undefined) })
afterEach(cleanup)

it("oferece entrada opcional ao visitante sem iniciar sessao Firebase", () => {
  fixture.site = "anonimo"
  render(<EntradaConta descricao="Entre para salvar suas anotações." />)
  expect(screen.getByRole("link", { name: "Entrar na conta" })).toHaveAttribute("href", "/auth/entrar")
  expect(screen.queryByText(/Conectando/)).toBeNull()
  expect(fixture.entrar).not.toHaveBeenCalled()
})

it("API indisponivel na equipe oferece reconexao sem pedir outro login Google", () => {
  render(<EntradaConta descricao="descricao local" />)
  expect(screen.queryByRole("button", { name: "Entrar com Google" })).toBeNull()
  expect(screen.getByRole("status").textContent).toContain("rascunhos permanecem")
  fireEvent.click(screen.getByRole("button", { name: "Tentar conectar novamente" }))
  expect(fixture.entrar).toHaveBeenCalledOnce()
})
it("conexao em andamento nao permite iniciar outra tentativa", () => {
  fixture.estado = "conectando"
  render(<EntradaConta descricao="descricao local" />)
  expect((screen.getByRole("button") as HTMLButtonElement).disabled).toBe(true)
})
it("ambiente local conserva a entrada Google existente", () => {
  fixture.equipe = false
  render(<EntradaConta descricao="descricao local" />)
  fireEvent.click(screen.getByRole("button", { name: "Entrar com Google" }))
  expect(screen.getByText("descricao local")).toBeTruthy()
  expect(fixture.entrar).toHaveBeenCalledOnce()
})

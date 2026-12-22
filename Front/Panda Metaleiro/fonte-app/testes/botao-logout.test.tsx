import { beforeEach, expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import BotaoSairConta from "../src/compartilhado/BotaoSairConta"
import Home from "../src/paginas/inicio/Home"
import Mochila from "../src/modulos/mochila/Mochila"

const fixture = vi.hoisted(() => ({ equipe: true, sair: vi.fn(), navegar: vi.fn() }))
vi.mock("../src/api/sessaoSite", () => ({ estadoSessaoSite: () => "autenticado", observarSessaoSite: () => () => {}, consultarSessaoSite: async () => true, URL_ENTRADA_SITE: "/auth/entrar" }))
vi.mock("../src/compartilhado/publicacaoEquipe", async (original) => ({ ...await original<Record<string, unknown>>(), get PUBLICACAO_EQUIPE() { return fixture.equipe } }))
vi.mock("../src/modulos/mochila/anotacoes/firebase", async (original) => ({ ...await original<Record<string, unknown>>(), sairAnotacoes: fixture.sair }))
vi.mock("../src/api/saidaAccess", () => ({ sairDoAccess: fixture.navegar }))
vi.mock("../src/paginas/inicio/Catalogo", () => ({ default: () => null }))
vi.mock("../src/modulos/mochila/abas/TreinoTab", () => ({ default: () => null }))
beforeEach(() => { vi.clearAllMocks(); fixture.equipe = true; fixture.sair.mockReset().mockResolvedValue(undefined) })

it("oferece logout na equipe sem depender de uma sessao Firebase", () => {
  render(<BotaoSairConta />)
  expect(screen.getByRole("button", { name: "Sair do site" })).toBeEnabled()
})
it("nao adiciona logout do Access ao ambiente local", () => {
  fixture.equipe = false
  render(<BotaoSairConta />)
  expect(screen.queryByRole("button", { name: "Sair do site" })).toBeNull()
})
it("bloqueia cliques repetidos e informa que esta saindo", async () => {
  let resolver!: () => void
  fixture.sair.mockReturnValue(new Promise<void>((resolve) => { resolver = resolve }))
  render(<BotaoSairConta />)
  const botao = screen.getByRole("button", { name: "Sair do site" })
  fireEvent.click(botao); fireEvent.click(botao)
  expect(botao).toBeDisabled(); expect(botao).toHaveTextContent("Saindo…")
  await waitFor(() => expect(fixture.sair).toHaveBeenCalledOnce())
  resolver()
})
it("usa a saida do Access se o modulo de conta falhar", async () => {
  fixture.sair.mockRejectedValue(new Error("fixture"))
  render(<BotaoSairConta />)
  fireEvent.click(screen.getByRole("button", { name: "Sair do site" }))
  await waitFor(() => expect(fixture.navegar).toHaveBeenCalledOnce())
})
it("mostra Sair no cabecalho da Home", () => {
  const { container } = render(<Home openModule={vi.fn()} />)
  expect(within(container.querySelector("header")!).getByRole("button", { name: "Sair do site" })).toBeVisible()
})
it("mostra Sair no cabecalho da Mochila mesmo na aba Treino", () => {
  const { container } = render(<Mochila onClose={vi.fn()} />)
  expect(within(container.querySelector("header")!).getByRole("button", { name: "Sair do site" })).toBeVisible()
})

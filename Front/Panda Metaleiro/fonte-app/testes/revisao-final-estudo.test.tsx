import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import type { User } from "firebase/auth"
import { afterEach, beforeEach, expect, test, vi } from "vitest"

import { definirTokenApi } from "../src/api/autenticacao"
import AnotacoesPessoais from "../src/modulos/mochila/anotacoes/AnotacoesPessoais"
import { EditorAnotacoes } from "../src/modulos/mochila/anotacoes/editor"
import { sessaoDoUsuario } from "../src/modulos/mochila/anotacoes/firebase"
import ExecucoesEstudo from "../src/modulos/mochila/sessoes/ExecucoesEstudo"
import { definirContaSincronizacao } from "../src/modulos/mochila/sincronizacao/transporte"

const estado = vi.hoisted(() => ({ atual: null as User | null }))
vi.mock("../src/api/firebaseAuth", () => ({
  config: { projectId: "revisao-final" },
  firebaseConfigurado: true,
  obterAuthAnotacoes: () => ({
    get currentUser() {
      return estado.atual
    },
    authStateReady: async () => {},
  }),
}))
const sessao = {
  uid: "A",
  projeto: "revisao-final",
  ambiente: "http://localhost:45999",
  obterToken: async () => "fixture-A",
}
function usuario(uid: string, obter = vi.fn(async (_renovar?: boolean) => "fixture-" + uid)) {
  return { uid, getIdToken: obter } as unknown as User
}
function portao() {
  let liberar!: () => void
  const espera = new Promise<void>((r) => {
    liberar = r
  })
  return { espera, liberar }
}
beforeEach(() => {
  definirContaSincronizacao(sessao)
  definirTokenApi("")
})
afterEach(() => {
  definirTokenApi("")
  estado.atual = null
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test("sessao de estudo ignora Bearer manual de outra conta inclusive depois da troca de UID", async () => {
  definirTokenApi("fixture-manual-B")
  estado.atual = usuario("A")
  const a = sessaoDoUsuario(estado.atual)
  expect(await a.obterToken()).toBe("fixture-A")
  estado.atual = usuario("B")
  await expect(a.obterToken()).rejects.toThrow("Conta suspensa")
  expect(await sessaoDoUsuario(estado.atual).obterToken()).toBe("fixture-B")
})
test("troca de conta durante obtencao do token suspende a sessao anterior", async () => {
  const g = portao()
  estado.atual = usuario(
    "A",
    vi.fn(async () => {
      await g.espera
      return "fixture-A"
    }),
  )
  const pending = sessaoDoUsuario(estado.atual).obterToken()
  await Promise.resolve()
  await Promise.resolve()
  estado.atual = usuario("B")
  g.liberar()
  await expect(pending).rejects.toThrow("Conta suspensa")
})
test("logout impede obter token da conta anterior mesmo com Bearer manual configurado", async () => {
  const u = usuario("A")
  estado.atual = u
  const s = sessaoDoUsuario(u)
  definirTokenApi("fixture-manual-B")
  estado.atual = null
  await expect(s.obterToken()).rejects.toThrow("Conta suspensa")
  expect(u.getIdToken).not.toHaveBeenCalled()
})
test("renovacao usa o usuario capturado pela particao de estudo", async () => {
  estado.atual = usuario("A")
  const s = sessaoDoUsuario(estado.atual)
  expect(await s.obterToken(true)).toBe("fixture-A")
  expect(estado.atual.getIdToken).toHaveBeenCalledWith(true)
})

const resumo = () => ({
  publicId: crypto.randomUUID(),
  planoPublicId: crypto.randomUUID(),
  tituloAtualPlano: "Registro do ano",
  dataReferencia: "2026-02-01",
  horarioPrevisto: null,
  fusoHorario: "America/Sao_Paulo",
  iniciadoEm: null,
  finalizadoEm: null,
  versao: "AAAAAAAAAAE=",
  estado: "PENDENTE",
  progresso: {
    total: 1,
    concluidas: 0,
    pendentes: 1,
    percentual: 0,
    duracaoPlanejadaConhecidaSegundos: null,
    itensSemDuracaoPlanejada: 1,
    duracaoRealConhecidaSegundos: null,
    itensSemMedicao: 1,
    duracaoRelogioSegundos: null,
    inconsistente: false,
  },
})
function servidorHistorico(falharHistorico = false) {
  const item = resumo()
  const fetcher = vi.fn(async (url: string) => {
    const u = new URL(url)
    if (u.pathname.endsWith("/calendario")) {
      if (u.searchParams.get("dataInicio") === "2026-01-01")
        return Response.json({ mensagem: "Calendário limitado a 92 dias." }, { status: 400 })
      return Response.json({
        dataInicio: "2026-12-19",
        dataFim: "2027-01-17",
        itens: [
          {
            planoPublicId: item.planoPublicId,
            tituloAtualPlano: "Previsao preservada",
            agendaPublicId: crypto.randomUUID(),
            dataReferencia: "2026-12-21",
            horarioPrevisto: null,
            fusoHorario: "America/Sao_Paulo",
            sessaoPublicId: null,
            estado: "PREVISTA",
            previsao: true,
          },
        ],
      })
    }
    if (falharHistorico)
      return Response.json({ mensagem: "Histórico indisponível." }, { status: 503 })
    return Response.json({
      itens: u.searchParams.get("dataInicio") === "2026-01-01" ? [item] : [],
      pagina: 1,
      tamanho: 20,
      total: 1,
    })
  })
  vi.stubGlobal("fetch", fetcher)
  return fetcher
}
async function consultarAno() {
  fireEvent.change(screen.getByLabelText("Data inicial das execuções"), {
    target: { value: "2026-01-01" },
  })
  fireEvent.change(screen.getByLabelText("Data final das execuções"), {
    target: { value: "2026-12-31" },
  })
  fireEvent.click(screen.getByRole("button", { name: "Consultar execuções" }))
  await screen.findByRole("button", { name: /Registro do ano/ })
}
test("historico anual no painel exclusivo nao consulta calendario oculto", async () => {
  const fetcher = servidorHistorico()
  render(
    <ExecucoesEstudo
      sessao={sessao}
      plano={null}
      somenteHistorico
    />,
  )
  await waitFor(() => expect(fetcher).toHaveBeenCalled())
  await consultarAno()
  expect(fetcher.mock.calls.some(([u]) => new URL(u).pathname.endsWith("/calendario"))).toBe(false)
  expect(screen.queryByRole("alert")).not.toBeInTheDocument()
})
test("falha do calendario nao impede historico anual nem deixa previsoes antigas", async () => {
  servidorHistorico()
  render(
    <ExecucoesEstudo
      sessao={sessao}
      plano={null}
    />,
  )
  await screen.findByText(/Previsao preservada/)
  await consultarAno()
  expect(await screen.findByRole("alert")).toHaveTextContent("Calendário limitado a 92 dias")
  expect(screen.queryByText(/Previsao preservada/)).not.toBeInTheDocument()
})
test("falha do historico nao impede exibicao do calendario consultado", async () => {
  servidorHistorico(true)
  render(
    <ExecucoesEstudo
      sessao={sessao}
      plano={null}
    />,
  )
  await screen.findByText(/Previsao preservada/)
  expect(await screen.findByRole("alert")).toHaveTextContent("Histórico indisponível")
})

async function escolherForaDeOrdem(falhar = false) {
  const ids = [crypto.randomUUID(), crypto.randomUUID()]
  const notas = ids.map((publicId, i) => ({
    publicId,
    titulo: "Nota " + (i === 0 ? "A" : "B"),
    texto: "Texto " + i,
    versao: "AAAAAAAAAAE=",
    arquivadoEm: null,
    criadoEm: "2026-12-19T10:00:00Z",
    atualizadoEm: "2026-12-19T10:00:00Z",
  }))
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      const u = new URL(url)
      if (u.pathname.endsWith("/provisionar")) return Response.json({})
      if (u.pathname.endsWith("/anotacoes"))
        return Response.json({ itens: notas, pagina: 1, tamanho: 20, total: 2 })
      return Response.json(notas.find((n) => u.pathname.endsWith(n.publicId)))
    }),
  )
  const abrir = EditorAnotacoes.prototype.abrir,
    g = portao()
  vi.spyOn(EditorAnotacoes.prototype, "abrir").mockImplementation(async function (
    this: EditorAnotacoes,
    id: string,
  ) {
    if (id === ids[0]) {
      await g.espera
      if (falhar) throw new Error("Falha atrasada de A")
    }
    return abrir.call(this, id)
  })
  render(
    <AnotacoesPessoais
      sessao={sessao}
      sair={() => {}}
    />,
  )
  fireEvent.click(await screen.findByRole("button", { name: "Nota A" }))
  fireEvent.click(screen.getByRole("button", { name: "Nota B" }))
  await waitFor(() => expect(screen.getByLabelText("Título")).toHaveValue("Nota B"))
  fireEvent.change(screen.getByLabelText("Minhas anotações", { selector: "textarea" }), {
    target: { value: "Texto novo de B" },
  })
  await waitFor(() =>
    expect(screen.queryByText("Salvando no dispositivo…")).not.toBeInTheDocument(),
  )
  await act(async () => {
    g.liberar()
    await new Promise((r) => setTimeout(r, 10))
  })
  expect(screen.getByLabelText("Título")).toHaveValue("Nota B")
  expect(screen.getByLabelText("Minhas anotações", { selector: "textarea" })).toHaveValue(
    "Texto novo de B",
  )
  expect(screen.getByRole("button", { name: "Nota B" })).toHaveAttribute(
    "aria-current",
    "true",
  )
}
test("abertura atrasada de A nao substitui selecao nem texto posterior de B", async () => {
  await escolherForaDeOrdem()
})
test("erro atrasado de A nao contamina anotacao B selecionada depois", async () => {
  await escolherForaDeOrdem(true)
  expect(screen.queryByText("Falha atrasada de A")).not.toBeInTheDocument()
})

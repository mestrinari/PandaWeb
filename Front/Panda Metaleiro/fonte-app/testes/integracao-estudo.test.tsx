import { StrictMode } from "react"

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { setupServer } from "msw/node"
import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest"

import * as clients from "../src/api/estudo-gerado/clients"
import * as hooks from "../src/api/estudo-gerado/hooks"
import { criarExercicioRequestSchema } from "../src/api/estudo-gerado/zod/criarExercicioRequestSchema"
import { sessaoDtoSchema } from "../src/api/estudo-gerado/zod/sessaoDtoSchema"
import ImpressaoEstudo from "../src/modulos/mochila/integracao/DocumentoEstudo"
import PerfilEstudo from "../src/modulos/mochila/integracao/PerfilEstudo"
import {
  chaveConsultaEstudo,
  consultarEstudo,
  consultasEstudo,
  invalidarEstudo,
} from "../src/modulos/mochila/integracao/consultas"
import { rotasEstudo } from "../src/modulos/mochila/integracao/rotasGeradas"
import {
  definirContaSincronizacao,
  transporteEstudo,
} from "../src/modulos/mochila/sincronizacao/transporte"
import { baseEstudo, fixtureEstudo } from "./fixtures/estudoIntegrado"
import { rotinaGuitarra } from "./fixtures/rotinaGuitarra"

const s = {
  projeto: "demo-etapa9",
  uid: "a",
  ambiente: baseEstudo,
  obterToken: async () => "fixture-integracao-a",
}
const server = setupServer()
let f: ReturnType<typeof fixtureEstudo>
beforeAll(() => server.listen())
beforeEach(() => {
  f = fixtureEstudo()
  server.use(...f.handlers)
  definirContaSincronizacao(s)
})
afterEach(() => {
  cleanup()
  server.resetHandlers()
  consultasEstudo.clear()
  vi.restoreAllMocks()
})
afterAll(() => server.close())
test("59 operacoes publicadas possuem Fetch, React Query e schemas sem gerar IA ou CRUD de Operacao", () => {
  expect(rotasEstudo).toHaveLength(59)
  for (const r of rotasEstudo) {
    expect((clients as any)[r.client]).toBeTypeOf("function")
    expect(
      (hooks as any)[r.metodo === "GET" ? r.client + "QueryOptions" : r.client + "MutationOptions"],
    ).toBeTypeOf("function")
  }
  expect(rotasEstudo.some((r) => r.rota.includes("sincronizacao"))).toBe(false)
})
test("Zod gerado recusa PK interna e corpo fora do contrato", () => {
  expect(
    criarExercicioRequestSchema.safeParse({
      publicId: crypto.randomUUID(),
      titulo: "Ficha",
      categoriaId: 1,
      instrumentoIds: [2],
      estiloMusicalIds: [2],
      conteudos: [],
      usuarioId: 4,
    }).success,
  ).toBe(false)
})
test.each([401, 403, 404, 409, 412])(
  "MSW conserva erro %i sem escrever outra intencao",
  async (status) => {
    f.falhas.status = status
    const r = await transporteEstudo(s, new AbortController().signal, "usuarios/me")
    expect(r.status).toBe(status)
    expect((await r.json()).correlacaoId).toBe("correlacao-fixture")
    expect(f.operacoes.size).toBe(0)
  },
)
test("cache por ambiente e conta invalida derivados sem tocar teoria ou outro UID", async () => {
  const b = { ...s, uid: "b" }
  const doms = ["planos-estudo", "sessoes-estudo", "estudos/calendario", "exercicios", "notas"]
  for (const x of [s, b])
    for (const d of doms) consultasEstudo.setQueryData(chaveConsultaEstudo(x, d), {})
  await invalidarEstudo(s, "sessoes-estudo/" + crypto.randomUUID() + "/inicio")
  for (const d of doms)
    expect(consultasEstudo.getQueryState(chaveConsultaEstudo(s, d))?.isInvalidated).toBe(
      ["planos-estudo", "sessoes-estudo", "estudos/calendario"].includes(d),
    )
  for (const d of doms)
    expect(consultasEstudo.getQueryState(chaveConsultaEstudo(b, d))?.isInvalidated).toBe(false)
})
test("catalogos compartilham consulta e logout remove cache privado", async () => {
  let n = 0
  const buscar = async () => {
    n++
    return Response.json([{ id: 2, codigo: "GUITARRA" }])
  }
  const signal = new AbortController().signal
  await consultarEstudo(s, signal, "catalogos/instrumentos", buscar)
  await consultarEstudo(s, signal, "catalogos/instrumentos", buscar)
  expect(n).toBe(1)
  definirContaSincronizacao({ ...s, uid: "b" })
  expect(consultasEstudo.getQueryCache().getAll()).toHaveLength(0)
  await expect(consultarEstudo(s, signal, "catalogos/instrumentos", buscar)).rejects.toThrow()
})
test("perfil em StrictMode usa headers atuais, confirma null e preserva email", async () => {
  render(
    <StrictMode>
      <PerfilEstudo sessao={s} />
    </StrictMode>,
  )
  await screen.findByText("teste@example.invalid")
  const input = screen.getByLabelText("Nome de exibição")
  fireEvent.change(input, { target: { value: "Novo nome" } })
  await waitFor(() => expect(screen.getByText("Salvar nome")).toBeEnabled())
  fireEvent.click(screen.getByText("Salvar nome"))
  await screen.findByText("Perfil confirmado.")
  expect(f.perfil.nome).toBe("Novo nome")
  expect(f.perfil.email).toBe("teste@example.invalid")
  expect(f.chamadas.find((x) => x.metodo === "PATCH")?.corpo).toEqual({ nome: "Novo nome" })
})
test("rotina guitarra integra 3 blocos, agenda, 2/3, replay e snapshots 72/80 BPM", async () => {
  const r = await rotinaGuitarra(s)
  expect(f.exercicios.get(r.eid).materiais).toHaveLength(3)
  expect(r.plano.agenda).toHaveLength(3)
  expect(r.calendario.itens[0].previsao).toBe(true)
  expect(r.parcial.sessao.progresso.concluidas).toBe(2)
  expect(r.final.sessao.finalizadoEm).not.toBeNull()
  expect(r.final).toEqual(r.replay)
  expect(r.anterior.atividades[0].bpmPlanejado).toBe(72)
  expect(r.proxima.atividades[0].bpmPlanejado).toBe(80)
  expect(sessaoDtoSchema.safeParse(r.final).success).toBe(true)
})
test("PDF distingue definicao e snapshot e renderiza conteudo como texto", async () => {
  const r = await rotinaGuitarra(s)
  r.plano.objetivo = "<script>privado()</script>"
  const print = vi.spyOn(window, "print").mockImplementation(() => {})
  const v = render(
    <ImpressaoEstudo
      documento={{ tipo: "plano", valor: r.plano }}
      fechar={() => {}}
    />,
  )
  expect(screen.getByText("Definição do plano")).toBeInTheDocument()
  expect(document.querySelector("script")).toBeNull()
  expect(screen.getByText("<script>privado()</script>")).toBeInTheDocument()
  await waitFor(() => expect(print).toHaveBeenCalled())
  v.unmount()
  render(
    <ImpressaoEstudo
      documento={{ tipo: "sessao", valor: r.final }}
      fechar={() => {}}
    />,
  )
  expect(screen.getByText(/72 BPM/)).toBeInTheDocument()
  expect(screen.queryByText(/80 BPM/)).toBeNull()
})

test("resposta de perfil atrasada nao apaga nome digitado depois do envio", async () => {
  render(<PerfilEstudo sessao={s} />)
  await screen.findByText("teste@example.invalid")
  f.falhas.atraso = 80
  const input = screen.getByLabelText("Nome de exibição")
  fireEvent.change(input, { target: { value: "Enviado" } })
  fireEvent.click(screen.getByText("Salvar nome"))
  await waitFor(() => expect(f.chamadas.some((x) => x.metodo === "PATCH")).toBe(true))
  fireEvent.change(input, { target: { value: "Rascunho mais recente" } })
  await screen.findByText("Perfil confirmado.")
  await waitFor(() => expect(input).toHaveValue("Rascunho mais recente"))
  expect(f.perfil.nome).toBe("Enviado")
  await waitFor(() => expect(screen.getByText("Salvar nome")).toBeEnabled())
})

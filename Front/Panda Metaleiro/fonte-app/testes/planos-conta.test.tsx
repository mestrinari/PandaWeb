import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, expect, test, vi } from "vitest"

import type { SessaoAnotacoes } from "../src/modulos/mochila/anotacoes/contratos"
import { EditorPlanos } from "../src/modulos/mochila/planos/PlanosConta"
import type { Plano } from "../src/modulos/mochila/planos/api"
import { expandirAgenda } from "../src/modulos/mochila/planos/calendario"

afterEach(() => vi.unstubAllGlobals())
const sessao: SessaoAnotacoes = {
  uid: "qa-planos",
  projeto: "demo-planos",
  ambiente: "http://localhost:45997",
  obterToken: async () => "token-fixture-planos",
}
function plano(): Plano {
  return {
    plano: {
      publicId: crypto.randomUUID(),
      tipoPlanoId: 3,
      titulo: "Rotina",
      ativo: true,
      dataInicio: null,
      dataFim: null,
      fusoHorario: "America/Sao_Paulo",
      arquivadoEm: null,
      atualizadoEm: "2026-12-18T10:00:00Z",
      versao: "AAAAAAAAAAE=",
      duracaoPrevistaSegundos: 0,
    },
    descricao: null,
    objetivo: null,
    criadoEm: "2026-12-18T10:00:00Z",
    instrumentoIds: [],
    estiloMusicalIds: [],
    atividades: [],
    agenda: [
      { publicId: crypto.randomUUID(), diaSemana: 1, horario: null, ativo: true },
      { publicId: crypto.randomUUID(), diaSemana: 1, horario: "00:00:00", ativo: true },
      { publicId: crypto.randomUUID(), diaSemana: 7, horario: "19:00:00", ativo: true },
    ],
  }
}
test("previa usa 1 segunda e 7 domingo e conserva slots null e meia-noite distintos", () => {
  const p = plano()
  const r = expandirAgenda([p], "2026-12-21", 7)
  expect(r).toHaveLength(3)
  expect(r[0].data).toBe("2026-12-21")
  expect(r[0].horario).toBeNull()
  expect(r[1].horario).toBe("00:00:00")
  expect(r[2].data).toBe("2026-12-27")
  expect(new Set(r.map((x) => x.chave)).size).toBe(3)
})
test("vigencia inclusiva e estados filtram previsoes sem alterar o plano", () => {
  const p = plano()
  p.plano.dataInicio = "2026-12-21"
  p.plano.dataFim = "2026-12-21"
  const antes = JSON.stringify(p)
  expect(expandirAgenda([p], "2026-12-20", 9)).toHaveLength(2)
  expect(JSON.stringify(p)).toBe(antes)
  p.agenda[1].ativo = false
  expect(expandirAgenda([p], "2026-12-21", 1)).toHaveLength(1)
  p.plano.ativo = false
  expect(expandirAgenda([p], "2026-12-21", 1)).toEqual([])
  p.plano.ativo = true
  p.plano.arquivadoEm = "2026-12-18T10:00:00Z"
  expect(expandirAgenda([p], "2026-12-21", 1)).toEqual([])
})
test("agenda local nao desloca horario de verao nem converte regra em instante", () => {
  const p = plano()
  p.plano.fusoHorario = "America/New_York"
  p.agenda = [{ publicId: crypto.randomUUID(), diaSemana: 7, horario: "02:30:00", ativo: true }]
  expect(expandirAgenda([p], "2026-03-08", 1)[0]).toMatchObject({
    data: "2026-03-08",
    horario: "02:30:00",
    fusoHorario: "America/New_York",
  })
})
test("previa rejeita periodo maior que 92 dias e datas invalidas", () => {
  for (const dias of [0, 93, 2.5])
    expect(() => expandirAgenda([plano()], "2026-12-18", dias)).toThrow()
  expect(() => expandirAgenda([], "2026-02-31", 7)).toThrow()
  expect(() => expandirAgenda([], "nao-data", 7)).toThrow()
  expect(() => expandirAgenda([], "0000-01-01", 7)).toThrow()
  expect(() => expandirAgenda([], "9999-12-31", 2)).toThrow()
})
function servidor({ perder = false, conflito = false } = {}) {
  const e = crypto.randomUUID()
  const p = plano()
  const envios: { rota: string; metodo: string; corpo: any; chave: string; versao?: string }[] = []
  const ops = new Set<string>()
  let criado = false
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      const path = new URL(url).pathname
      const metodo = init.method || "GET"
      const headers = init.headers as Record<string, string>
      expect(headers.Authorization).toBe("Bearer token-fixture-planos")
      expect(init.cache).toBe("no-store")
      if (path.endsWith("/provisionar")) return Response.json({})
      if (path.includes("/catalogos/"))
        return Response.json(
          [1, 2, 3].map((id) => ({
            id,
            nome: ["Pontual", "Fixo", "Recorrente"][id - 1],
            codigo: "R" + id,
            ativo: true,
            descricao: null,
          })),
        )
      if (path.endsWith("/exercicios"))
        return Response.json({
          itens: [{ publicId: e, titulo: "Ficha sugerida", bpm: 60, duracaoSegundos: 300 }],
        })
      if (metodo === "GET")
        return path.endsWith("/planos-estudo")
          ? Response.json({
              itens: criado ? [p.plano] : [],
              total: criado ? 1 : 0,
              pagina: 1,
              tamanho: 20,
            })
          : Response.json(p)
      const body = init.body ? JSON.parse(init.body as string) : {}
      const chave = headers["Idempotency-Key"]
      envios.push({ rota: path, metodo, corpo: body, chave, versao: headers["If-Match"] })
      if (conflito && metodo === "PATCH") return Response.json({}, { status: 412 })
      if (!ops.has(chave)) {
        ops.add(chave)
        if (path.endsWith("/planos-estudo")) {
          criado = true
          Object.assign(p.plano, {
            publicId: body.publicId,
            titulo: body.titulo,
            tipoPlanoId: body.tipoPlanoId,
          })
        } else if (path.endsWith("/atividades")) {
          p.atividades.push({
            publicId: body.publicId,
            vinculada: Boolean(body.exercicioPublicId),
            exercicioPublicId: body.exercicioPublicId || null,
            exercicioDisponivel: Boolean(body.exercicioPublicId),
            titulo: body.titulo || "Ficha sugerida",
            descricao: Object.hasOwn(body, "descricao") ? body.descricao : "Sugestao",
            duracaoSegundos: Object.hasOwn(body, "duracaoSegundos") ? body.duracaoSegundos : 300,
            bpm: Object.hasOwn(body, "bpm") ? body.bpm : 60,
            ordem: body.ordem,
          })
        } else if (metodo === "PATCH") Object.assign(p.plano, body)
        if (perder) {
          perder = false
          throw new TypeError("Resposta perdida")
        }
      }
      return Response.json(
        {
          operacaoId: chave,
          recursoPublicId: p.plano.publicId,
          status: metodo === "POST" ? "CRIADO" : "OK",
        },
        { status: metodo === "POST" ? 201 : 200 },
      )
    }),
  )
  return { e, p, envios, ops }
}
async function criar() {
  const u = userEvent.setup()
  await u.click(await screen.findByRole("button", { name: "Novo plano" }))
  await u.type(screen.getByLabelText("Título do plano"), "Rotina pessoal")
  await u.click(screen.getByRole("button", { name: "Criar plano" }))
  return u
}
test("editor cria definicao de plano sem checkbox de conclusao ou escrita de sessao", async () => {
  const s = servidor()
  render(<EditorPlanos sessao={sessao} />)
  await criar()
  await screen.findByRole("button", { name: "Salvar plano" })
  expect(s.envios).toHaveLength(1)
  expect(s.envios[0].corpo).not.toHaveProperty("usuarioId")
  expect(s.envios[0].rota).toBe("/api/v1/planos-estudo")
  expect(screen.queryByText(/atividades concluídas/)).toBeNull()
  expect(screen.queryByRole("button", { name: /Iniciar prática|Concluir sessão/ })).toBeNull()
})
test("adicionar vinculada omite sugestoes e permite null explicito sem metas", async () => {
  const s = servidor()
  render(<EditorPlanos sessao={sessao} />)
  const u = await criar()
  await screen.findByRole("button", { name: "Salvar plano" })
  await u.selectOptions(screen.getByLabelText("Exercício de referência"), s.e)
  await u.click(screen.getByRole("button", { name: "Adicionar atividade" }))
  await screen.findByText("Ficha sugerida", { selector: "strong" })
  const primeiro = s.envios.at(-1)!.corpo
  expect(primeiro.exercicioPublicId).toBe(s.e)
  expect(primeiro).not.toHaveProperty("bpm")
  expect(primeiro).not.toHaveProperty("titulo")
  expect(primeiro).not.toHaveProperty("duracaoSegundos")
  await u.selectOptions(screen.getByLabelText("Exercício de referência"), s.e)
  await u.click(screen.getByLabelText("Usar sugestões de descrição, duração e BPM da ficha"))
  await u.click(screen.getByRole("button", { name: "Adicionar atividade" }))
  await waitFor(() =>
    expect(s.envios.filter((x) => x.rota.endsWith("/atividades"))).toHaveLength(2),
  )
  expect(s.envios.at(-1)!.corpo).toMatchObject({
    bpm: null,
    duracaoSegundos: null,
    descricao: null,
  })
})
test("perda de resposta reenvia exatamente a mesma operacao de criacao", async () => {
  const s = servidor({ perder: true })
  render(<EditorPlanos sessao={sessao} />)
  const u = await criar()
  await u.click(await screen.findByRole("button", { name: "Reenviar mesma operação" }))
  await screen.findByRole("button", { name: "Salvar plano" })
  expect(s.envios).toHaveLength(2)
  expect(s.envios[0]).toEqual(s.envios[1])
  expect(s.ops.size).toBe(1)
})
test("412 mantem formulario e nao tenta salvar outra versao automaticamente", async () => {
  const s = servidor({ conflito: true })
  render(<EditorPlanos sessao={sessao} />)
  const u = await criar()
  await screen.findByRole("button", { name: "Salvar plano" })
  const input = screen.getByLabelText("Título do plano")
  await u.clear(input)
  await u.type(input, "Meu texto preservado")
  await u.click(screen.getByRole("button", { name: "Salvar plano" }))
  expect(await screen.findByRole("alert")).toHaveTextContent("Seu formulário foi preservado")
  expect(input).toHaveValue("Meu texto preservado")
  expect(s.envios.filter((x) => x.metodo === "PATCH")).toHaveLength(1)
})
test("abrir e atualizar calendario so expande leitura local sem mutacao HTTP", async () => {
  const s = servidor()
  render(<EditorPlanos sessao={sessao} />)
  const u = await criar()
  await screen.findByRole("button", { name: "Salvar plano" })
  s.p.plano.tipoPlanoId = 3
  const antes = s.envios.length
  await u.clear(screen.getByLabelText("Início da prévia"))
  await u.type(screen.getByLabelText("Início da prévia"), "2026-12-21")
  await u.click(screen.getByRole("button", { name: "Atualizar prévia do calendário" }))
  expect(s.envios).toHaveLength(antes)
  expect(screen.getByText(/Esta prévia não inicia práticas/)).toBeInTheDocument()
})

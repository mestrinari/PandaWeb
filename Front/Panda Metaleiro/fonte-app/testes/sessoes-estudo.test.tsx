import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, expect, test, vi } from "vitest"

import type { SessaoAnotacoes } from "../src/modulos/mochila/anotacoes/contratos"
import type { Plano } from "../src/modulos/mochila/planos/api"
import ExecucoesEstudo from "../src/modulos/mochila/sessoes/ExecucoesEstudo"
import type { SessaoExecucao } from "../src/modulos/mochila/sessoes/api"

afterEach(() => vi.unstubAllGlobals())
const auth: SessaoAnotacoes = {
  uid: "qa-sessoes",
  projeto: "demo-sessoes",
  ambiente: "http://localhost:45996",
  obterToken: async () => "token-fixture-sessoes",
}
function ambiente({ perder = false, conflito = false } = {}) {
  const pid = crypto.randomUUID()
  const plan: Plano = {
    plano: {
      publicId: pid,
      titulo: "Plano atual",
      tipoPlanoId: 2,
      ativo: true,
      arquivadoEm: null,
      dataInicio: null,
      dataFim: null,
      fusoHorario: "America/Sao_Paulo",
      versao: "AAAAAAAAAAE=",
      atualizadoEm: "2026-12-18T10:00:00Z",
      duracaoPrevistaSegundos: 300,
    },
    descricao: null,
    objetivo: null,
    criadoEm: "2026-12-18T10:00:00Z",
    instrumentoIds: [],
    estiloMusicalIds: [],
    atividades: [],
    agenda: [],
  }
  const id = crypto.randomUUID()
  const cid = crypto.randomUUID()
  const s: SessaoExecucao = {
    sessao: {
      publicId: id,
      planoPublicId: pid,
      tituloAtualPlano: "Plano atual",
      dataReferencia: "2026-12-21",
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
        duracaoPlanejadaConhecidaSegundos: 300,
        itensSemDuracaoPlanejada: 0,
        duracaoRealConhecidaSegundos: null,
        itensSemMedicao: 1,
        duracaoRelogioSegundos: null,
        inconsistente: false,
      },
    },
    criadoEm: "2026-12-18T10:00:00Z",
    atividades: [
      {
        publicId: cid,
        planoAtividadePublicId: crypto.randomUUID(),
        exercicioPublicId: null,
        exercicioDisponivel: false,
        titulo: "Snapshot preservado",
        descricao: "Instrucoes originais",
        ordem: 1,
        duracaoPlanejadaSegundos: 300,
        duracaoRealSegundos: null,
        bpmPlanejado: 60,
        bpmRealizado: null,
        concluidoEm: null,
        observacao: null,
      },
    ],
  }
  const envios: { rota: string; metodo: string; corpo: any; chave: string; versao?: string }[] = []
  const leituras: string[] = []
  let existe = false
  const ops = new Set<string>()
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      const path = new URL(url).pathname
      const metodo = init.method || "GET"
      const headers = init.headers as Record<string, string>
      expect(headers.Authorization).toBe("Bearer token-fixture-sessoes")
      expect(init.cache).toBe("no-store")
      if (metodo === "GET") {
        leituras.push(path)
        if (path.endsWith("/calendario"))
          return Response.json({ dataInicio: "2026-12-18", dataFim: "2027-01-16", itens: [] })
        if (path.endsWith("/sessoes-estudo"))
          return Response.json({
            itens: existe ? [s.sessao] : [],
            total: existe ? 1 : 0,
            pagina: 1,
            tamanho: 20,
          })
        if (path.includes("/planos-estudo/")) return Response.json(plan)
        return Response.json(s)
      }
      const corpo = init.body ? JSON.parse(init.body as string) : {}
      const chave = headers["Idempotency-Key"]
      envios.push({ rota: path, metodo, corpo, chave, versao: headers["If-Match"] })
      if (conflito && metodo === "PATCH") return Response.json({}, { status: 412 })
      if (!ops.has(chave)) {
        ops.add(chave)
        if (path.endsWith("/sessoes")) existe = true
        else if (path.endsWith("/conclusao")) {
          s.atividades[0].concluidoEm = corpo.concluido ? "2026-12-21T12:00:00Z" : null
          s.sessao.iniciadoEm = "2026-12-21T12:00:00Z"
          s.sessao.finalizadoEm = s.atividades[0].concluidoEm
          s.sessao.progresso.concluidas = corpo.concluido ? 1 : 0
          s.sessao.progresso.pendentes = corpo.concluido ? 0 : 1
          s.sessao.progresso.percentual = corpo.concluido ? 100 : 0
        } else if (path.endsWith("/medicao")) {
          Object.assign(s.atividades[0], corpo)
          s.sessao.progresso.duracaoRealConhecidaSegundos = corpo.duracaoRealSegundos
          s.sessao.progresso.itensSemMedicao = corpo.duracaoRealSegundos === null ? 1 : 0
        }
        if (perder) {
          perder = false
          throw new TypeError("Resposta perdida depois do commit")
        }
      }
      return Response.json(
        {
          operacaoId: chave,
          recursoPublicId: id,
          status: path.endsWith("/sessoes") ? "CRIADO" : "OK",
        },
        { status: path.endsWith("/sessoes") ? 201 : 200 },
      )
    }),
  )
  return { plan, s, envios, leituras, ops }
}
async function materializar() {
  const u = userEvent.setup()
  await u.click(await screen.findByRole("button", { name: "Materializar ou recuperar checklist" }))
  await screen.findByRole("region", { name: "Checklist da execução" })
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Iniciar execução" })).toBeEnabled(),
  )
  return u
}

test("abrir historico e calendario nao materializa nem inicia sessao", async () => {
  const a = ambiente()
  render(
    <ExecucoesEstudo
      sessao={auth}
      plano={a.plan}
    />,
  )
  await waitFor(() => expect(a.leituras.length).toBeGreaterThanOrEqual(2))
  expect(a.envios).toEqual([])
})
test("acao explicita materializa com UUID estavel e versao do plano", async () => {
  const a = ambiente()
  render(
    <ExecucoesEstudo
      sessao={auth}
      plano={a.plan}
    />,
  )
  await materializar()
  expect(a.envios).toHaveLength(1)
  expect(a.envios[0].corpo).toMatchObject({
    versaoPlanoEsperada: a.plan.plano.versao,
    fusoHorario: "America/Sao_Paulo",
  })
  expect(a.envios[0].corpo.publicId).toMatch(/^[0-9a-f-]{36}$/)
  expect(a.envios[0].corpo).not.toHaveProperty("chaveOcorrencia")
  expect(screen.getByText(/Duração real conhecida: Não informada/)).toBeInTheDocument()
})
test("resposta perdida repete chave e corpo sem nova intencao manual", async () => {
  const a = ambiente({ perder: true })
  render(
    <ExecucoesEstudo
      sessao={auth}
      plano={a.plan}
    />,
  )
  const u = userEvent.setup()
  await u.click(screen.getByRole("button", { name: "Materializar ou recuperar checklist" }))
  await u.click(await screen.findByRole("button", { name: "Reenviar mesma operação de execução" }))
  await screen.findByRole("region", { name: "Checklist da execução" })
  expect(a.envios).toHaveLength(2)
  expect(a.envios[0]).toEqual(a.envios[1])
  expect(a.ops.size).toBe(1)
})
test("conclusao e reabertura enviam estados explicitos e ID do snapshot", async () => {
  const a = ambiente()
  render(
    <ExecucoesEstudo
      sessao={auth}
      plano={a.plan}
    />,
  )
  const u = await materializar()
  await u.click(screen.getByRole("button", { name: "Concluir atividade da execução" }))
  await screen.findByRole("button", { name: "Reabrir atividade da execução" })
  expect(a.envios.at(-1)!.corpo).toEqual({ concluido: true })
  expect(a.envios.at(-1)!.rota).toContain(a.s.atividades[0].publicId)
  expect(a.envios.at(-1)!.rota).not.toContain(a.s.atividades[0].planoAtividadePublicId)
  await u.click(screen.getByRole("button", { name: "Reabrir atividade da execução" }))
  await screen.findByRole("button", { name: "Concluir atividade da execução" })
  expect(a.envios.at(-1)!.corpo).toEqual({ concluido: false })
})
test("medidas vazias enviam null sem alterar os valores planejados", async () => {
  const a = ambiente()
  render(
    <ExecucoesEstudo
      sessao={auth}
      plano={a.plan}
    />,
  )
  const u = await materializar()
  await u.click(screen.getByRole("button", { name: "Registrar medidas desta atividade" }))
  await u.click(screen.getByRole("button", { name: "Salvar medidas reais" }))
  await waitFor(() => expect(a.envios.at(-1)!.metodo).toBe("PATCH"))
  expect(a.envios.at(-1)!.corpo).toEqual({
    duracaoRealSegundos: null,
    bpmRealizado: null,
    observacao: null,
  })
  expect(a.envios.at(-1)!.corpo).not.toHaveProperty("bpmPlanejado")
  expect(screen.getByText(/Planejado: 300 s · 60 BPM/)).toBeInTheDocument()
})
test("412 preserva medidas e releitura nao descarta o formulario", async () => {
  const a = ambiente({ conflito: true })
  render(
    <ExecucoesEstudo
      sessao={auth}
      plano={a.plan}
    />,
  )
  const u = await materializar()
  await u.click(screen.getByRole("button", { name: "Registrar medidas desta atividade" }))
  await u.type(screen.getByLabelText("Duração real em segundos"), "120")
  await u.type(screen.getByLabelText("Observação da prática"), "Minha observacao")
  await u.click(screen.getByRole("button", { name: "Salvar medidas reais" }))
  expect(await screen.findByRole("alert")).toHaveTextContent("Suas medidas foram preservadas")
  expect(screen.getByLabelText("Duração real em segundos")).toHaveValue(120)
  await u.click(screen.getByRole("button", { name: "Reler execução preservando medidas" }))
  expect(screen.getByLabelText("Observação da prática")).toHaveValue("Minha observacao")
  expect(a.envios.filter((e) => e.metodo === "PATCH")).toHaveLength(1)
})
test("dados do snapshot sao texto seguro e nenhum BPM real e inventado", async () => {
  const a = ambiente()
  a.s.atividades[0].descricao = '<img src=x onerror="alert(1)">'
  render(
    <ExecucoesEstudo
      sessao={auth}
      plano={a.plan}
    />,
  )
  await materializar()
  expect(document.querySelector("img,script,iframe")).toBeNull()
  expect(screen.getByText(/Realizado: sem duração medida · sem BPM medido/)).toBeInTheDocument()
})
test("duplo clique durante leitura do plano nao cria duas intencoes manuais", async () => {
  const a = ambiente()
  const original = globalThis.fetch
  let liberar!: () => void
  const gate = new Promise<void>((resolve) => {
    liberar = resolve
  })
  let planos = 0
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      if (new URL(url).pathname.includes("/planos-estudo/") && init.method === "GET") {
        planos++
        await gate
      }
      return original(url, init)
    }),
  )
  render(
    <ExecucoesEstudo
      sessao={auth}
      plano={a.plan}
    />,
  )
  const button = screen.getByRole("button", { name: "Materializar ou recuperar checklist" })
  fireEvent.click(button)
  fireEvent.click(button)
  await waitFor(() => expect(planos).toBe(1))
  liberar()
  await screen.findByRole("region", { name: "Checklist da execução" })
  expect(a.envios).toHaveLength(1)
})

test("confirmacao de outra execucao nao muda a selecao nem apaga medidas locais", async () => {
  const a = ambiente()
  render(
    <ExecucoesEstudo
      sessao={auth}
      plano={a.plan}
    />,
  )
  const u = await materializar()
  await u.click(screen.getByRole("button", { name: "Registrar medidas desta atividade" }))
  await u.type(screen.getByLabelText("Observação da prática"), "Rascunho da sessao selecionada")
  const outra = crypto.randomUUID()
  const antes = a.leituras.filter((x) => x.includes(outra)).length
  window.dispatchEvent(
    new CustomEvent("maestro-confirmada", {
      detail: {
        particao: JSON.stringify([auth.projeto, auth.ambiente, auth.uid]),
        confirmacao: { recursoPublicId: outra },
        rota: "sessoes-estudo/" + outra,
      },
    }),
  )
  await waitFor(() =>
    expect(screen.getByLabelText("Observação da prática")).toHaveValue(
      "Rascunho da sessao selecionada",
    ),
  )
  expect(a.leituras.filter((x) => x.includes(outra))).toHaveLength(antes)
})

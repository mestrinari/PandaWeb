import { useState } from "react"

import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, expect, test, vi } from "vitest"

import type { SessaoAnotacoes } from "../src/modulos/mochila/anotacoes/contratos"
import { particaoSessao } from "../src/modulos/mochila/anotacoes/contratos"
import { EditorAnotacoes } from "../src/modulos/mochila/anotacoes/editor"
import RascunhoEstudo from "../src/modulos/mochila/sincronizacao/RascunhoEstudo"
import {
  guardar,
  guardarRascunho,
  registro,
  registros,
  salvar,
} from "../src/modulos/mochila/sincronizacao/banco"
import type { EnvioDuravel } from "../src/modulos/mochila/sincronizacao/banco"
import {
  definirContaSincronizacao,
  operacoesConta,
  retomarOperacao,
  sincronizarConta,
  transporteEstudo,
} from "../src/modulos/mochila/sincronizacao/transporte"

const auth: SessaoAnotacoes = {
  projeto: "demo-fila",
  ambiente: "http://localhost:45995",
  uid: "fila-um",
  obterToken: async () => "token-fixture-fila",
}
const sinal = () => new AbortController().signal
const command = (): EnvioDuravel => ({
  metodo: "PATCH",
  rota: "planos-estudo/" + crypto.randomUUID(),
  versao: "AAAAAAAAAAE=",
  chave: crypto.randomUUID(),
  corpo: { descricao: "Texto local" },
})
const enviar = (e: EnvioDuravel, s = auth, sig = sinal()) =>
  transporteEstudo(s, sig, e.rota, e.metodo, e.corpo, e)
function online(value: boolean) {
  Object.defineProperty(navigator, "onLine", { configurable: true, value })
}
beforeEach(() => {
  definirContaSincronizacao(auth)
  online(true)
})
afterEach(() => {
  vi.unstubAllGlobals()
  definirContaSincronizacao(null)
})
function remoto({ perder = false, status = 200, retry = "" } = {}) {
  const chamadas: { rota: string; init: RequestInit }[] = []
  const ops = new Map<string, any>()
  let gravacoes = 0
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      chamadas.push({ rota: url, init })
      if (init.method === "GET")
        return Response.json({
          plano: { publicId: url.split("/").at(-1), versao: "AAAAAAAAAAI=" },
          atividades: [],
        })
      const e = init.headers as Record<string, string>
      const key = e["Idempotency-Key"]
      if (status !== 200)
        return Response.json({}, { status, headers: retry ? { "Retry-After": retry } : {} })
      if (!ops.has(key)) {
        gravacoes++
        ops.set(key, {
          operacaoId: key,
          recursoPublicId: new URL(url).pathname.split("/")[4],
          status: "OK",
        })
        if (perder) {
          perder = false
          throw new TypeError("Resposta perdida apos commit")
        }
      }
      return Response.json(ops.get(key))
    }),
  )
  return {
    chamadas,
    ops,
    get gravacoes() {
      return gravacoes
    },
  }
}
test("intencao persiste antes do fetch e nao contem token", async () => {
  const e = command()
  online(false)
  remoto()
  await expect(enviar(e)).rejects.toThrow("Salvo localmente")
  const rows = await operacoesConta(auth)
  expect(rows).toHaveLength(1)
  expect(rows[0].envio).toEqual(e)
  expect(JSON.stringify(await registros(particaoSessao(auth)))).not.toContain("token-fixture")
  expect(fetch).not.toHaveBeenCalled()
})
test("perda apos commit e reinicio do transporte reenviam chave corpo e versao sem duplicar", async () => {
  const r = remoto({ perder: true })
  const e = command()
  await expect(enviar(e)).rejects.toThrow("Salvo localmente")
  expect(r.gravacoes).toBe(1)
  const row = (await operacoesConta(auth))[0]
  expect(row.congelado).toEqual(e)
  await retomarOperacao(auth, e.chave)
  await sincronizarConta({ ...auth }, sinal())
  expect(r.gravacoes).toBe(1)
  expect(await operacoesConta(auth)).toEqual([])
  const writes = r.chamadas.filter((c) => c.init.method !== "GET")
  expect(writes).toHaveLength(2)
  expect(writes[0].init.body).toEqual(writes[1].init.body)
  expect(writes[0].init.headers).toEqual(writes[1].init.headers)
})
test("corpo alterado com chave em fila ou confirmada nunca substitui intencao", async () => {
  const e = command()
  online(false)
  await expect(enviar(e)).rejects.toThrow()
  await expect(enviar({ ...e, corpo: { descricao: "Outro texto" } })).rejects.toThrow(
    "outra intenção",
  )
  online(true)
  remoto()
  await enviar(e)
  await expect(enviar({ ...e, corpo: { descricao: "Outro texto" } })).rejects.toThrow(
    "Intenção diferente",
  )
})
test("dois processadores simultaneos confirmam uma entrada e apenas uma mutacao", async () => {
  const e = command()
  online(false)
  await expect(enviar(e)).rejects.toThrow()
  online(true)
  const r = remoto()
  await Promise.all([sincronizarConta(auth, sinal()), sincronizarConta(auth, sinal())])
  expect(r.gravacoes).toBe(1)
  expect(r.chamadas.filter((c) => c.init.method !== "GET")).toHaveLength(1)
})
test("412 guarda texto versao e remoto sem atualizar precondicao silenciosamente", async () => {
  const e = command()
  remoto({ status: 412 })
  const r = await enviar(e)
  expect(r.status).toBe(412)
  const op = (await operacoesConta(auth))[0]
  expect(op.estado).toBe("conflito")
  expect(op.envio.corpo).toEqual(e.corpo)
  expect(op.congelado?.versao).toBe(e.versao)
  expect(op.remoto).toBeTruthy()
  await sincronizarConta(auth, sinal())
  expect(fetch).toHaveBeenCalledTimes(2)
  const pid = crypto.randomUUID()
  const novo: EnvioDuravel = {
    metodo: "POST",
    rota: "planos-estudo/" + pid + "/sessoes",
    chave: crypto.randomUUID(),
    corpo: {
      publicId: crypto.randomUUID(),
      dataReferencia: "2026-12-18",
      versaoPlanoEsperada: "AAAAAAAAAAE=",
    },
  }
  const server = remoto({ status: 412 })
  await enviar(novo)
  expect(
    server.chamadas.some((c) => c.init.method === "GET" && c.rota.endsWith("planos-estudo/" + pid)),
  ).toBe(true)
})
test("bloqueio de agregado nao impede outro e preserva sequencia", async () => {
  const a = command()
  const b = { ...command(), rota: a.rota }
  const c = command()
  online(false)
  for (const e of [a, b, c]) await expect(enviar(e)).rejects.toThrow()
  online(true)
  const r = remoto({ status: 412 })
  await sincronizarConta(auth, sinal())
  expect(
    r.chamadas
      .filter((c) => c.init.method !== "GET")
      .map((c) => (c.init.headers as any)["Idempotency-Key"]),
  ).toEqual([a.chave, c.chave])
})
test("401 renova uma vez e suspende; 403 nao retenta em loop", async () => {
  const token = vi.fn(async () => "token-fixture-fila")
  const s = { ...auth, obterToken: token }
  remoto({ status: 401 })
  const a = command()
  expect((await enviar(a, s)).status).toBe(401)
  expect(token.mock.calls).toEqual([[false], [true]])
  expect((await operacoesConta(s))[0].estado).toBe("autenticacao")
  await sincronizarConta(s, sinal())
  expect(token).toHaveBeenCalledTimes(2)
  remoto({ status: 403 })
  await retomarOperacao(auth, a.chave)
  expect((await enviar(a)).status).toBe(403)
  await sincronizarConta(auth, sinal())
  expect(fetch).toHaveBeenCalledTimes(1)
  expect((await operacoesConta(auth)).some((x) => x.estado === "negada")).toBe(true)
})
test("429 respeita Retry-After e limita tentativas automaticas", async () => {
  const e = command()
  remoto({ status: 429, retry: "120" })
  const now = Date.now()
  await enviar(e)
  const op = (await operacoesConta(auth))[0]
  expect(op.proxima).toBeGreaterThanOrEqual(now + 120000)
  await sincronizarConta(auth, sinal())
  expect(fetch).toHaveBeenCalledTimes(1)
})
test("logout enquanto token e obtido impede requisicao e preserva fila", async () => {
  let liberar!: (token: string) => void
  const token = new Promise<string>((r) => {
    liberar = r
  })
  const s = { ...auth, obterToken: () => token }
  remoto()
  const task = enviar(command(), s)
  await waitFor(async () => expect((await operacoesConta(s))[0]?.estado).toBe("enviada"))
  definirContaSincronizacao(null)
  liberar("token-fixture-fila")
  await expect(task).rejects.toThrow()
  expect(fetch).not.toHaveBeenCalled()
  expect(await operacoesConta(s)).toHaveLength(1)
})
test("projeto ambiente UID particionam fila e cache; mesma chave isolada", async () => {
  const e = command()
  online(false)
  for (const s of [
    auth,
    { ...auth, uid: "outro" },
    { ...auth, projeto: "outro" },
    { ...auth, ambiente: "http://localhost:45994" },
  ]) {
    definirContaSincronizacao(s)
    await expect(enviar(e, s)).rejects.toThrow()
    await guardar(particaoSessao(s), "cache", "planos-estudo", { itens: [s.uid] })
    expect(await operacoesConta(s)).toHaveLength(1)
  }
  definirContaSincronizacao(auth)
  expect(
    ((await registro(particaoSessao(auth), "cache", "planos-estudo")) as any).valor.itens,
  ).toEqual([auth.uid])
  const other = { ...auth, uid: "outro" }
  await expect(transporteEstudo(other, sinal(), "planos-estudo")).rejects.toThrow("Conta suspensa")
})
test("GET offline usa copia exata sem interpretar pagina ausente como exclusao", async () => {
  await guardar(particaoSessao(auth), "cache", "planos-estudo?pagina=1", {
    itens: ["um"],
    total: 2,
  })
  online(false)
  const r = await transporteEstudo(auth, sinal(), "planos-estudo?pagina=1")
  expect(await r.json()).toEqual({ itens: ["um"], total: 2 })
  await expect(transporteEstudo(auth, sinal(), "planos-estudo?pagina=2")).rejects.toThrow()
})
test("snapshot canonico resolve raiz e filho antes do primeiro envio dependente", async () => {
  const key = crypto.randomUUID()
  const proposed = crypto.randomUUID()
  const canonical = crypto.randomUUID()
  const original = crypto.randomUUID()
  const child = crypto.randomUUID()
  await guardar(particaoSessao(auth), "confirmacao", key, {
    confirmacao: { recursoPublicId: canonical },
    estado: {
      sessao: { versao: "AAAAAAAAAAI=" },
      atividades: [
        {
          publicId: child,
          planoAtividadePublicId: original,
          concluidoEm: null,
          duracaoRealSegundos: null,
          bpmRealizado: null,
          observacao: null,
        },
      ],
    },
  })
  const e: EnvioDuravel = {
    ...command(),
    rota: `sessoes-estudo/${proposed}/atividades/${original}/conclusao`,
    metodo: "PUT",
    corpo: { concluido: true },
    dependeDe: key,
    atividadeOrigem: original,
  }
  const r = remoto()
  await enviar(e)
  const write = r.chamadas.find((c) => c.init.method === "PUT")!
  expect(write.rota).toContain(canonical + "/atividades/" + child)
  expect((write.init.headers as any)["If-Match"]).toBe('"AAAAAAAAAAI="')
})
test("ocorrencia canonica com pratica diferente exige comparacao sem sobrescrever", async () => {
  const key = crypto.randomUUID()
  const original = crypto.randomUUID()
  await guardar(particaoSessao(auth), "confirmacao", key, {
    confirmacao: { recursoPublicId: crypto.randomUUID() },
    estado: {
      sessao: { versao: "AAAAAAAAAAI=" },
      atividades: [
        {
          publicId: crypto.randomUUID(),
          planoAtividadePublicId: original,
          concluidoEm: "2026-12-18T10:00:00Z",
        },
      ],
    },
  })
  const e = { ...command(), dependeDe: key, atividadeOrigem: original }
  remoto()
  await expect(enviar(e)).rejects.toThrow("Salvo localmente")
  expect(fetch).not.toHaveBeenCalled()
  expect((await operacoesConta(auth))[0].estado).toBe("conflito")
})
test("rascunho do formulario sobrevive desmontagem e so restaura por acao explicita", async () => {
  function Form() {
    const [texto, setTexto] = useState("")
    return (
      <RascunhoEstudo
        sessao={auth}
        id="formulario"
        valor={{ texto }}
        restaurar={(r) => setTexto(r.texto)}
      >
        <label>
          Texto de teste
          <input
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
        </label>
      </RascunhoEstudo>
    )
  }
  const u = userEvent.setup()
  const a = render(<Form />)
  await u.type(screen.getByLabelText("Texto de teste"), "Rascunho offline")
  await screen.findByText("Rascunho salvo localmente.")
  a.unmount()
  render(<Form />)
  expect(screen.getByLabelText("Texto de teste")).toHaveValue("")
  await u.click(
    await screen.findByRole("button", { name: "Restaurar rascunho local deste formulário" }),
  )
  expect(screen.getByLabelText("Texto de teste")).toHaveValue("Rascunho offline")
})
test("duas abas nao sobrescrevem silenciosamente o mesmo rascunho", async () => {
  const p = particaoSessao(auth)
  expect(await guardarRascunho(p, "form", { texto: "Primeira aba" }, 0)).toBe(1)
  await expect(guardarRascunho(p, "form", { texto: "Segunda aba" }, 0)).rejects.toThrow("Outra aba")
  expect(((await registro(p, "rascunho", "form")) as any).valor.texto).toBe("Primeira aba")
})
test("limite de tentativas impede loop e retomada manual respeita Retry-After", async () => {
  const e = command()
  remoto({ status: 429, retry: "120" })
  await enviar(e)
  await retomarOperacao(auth, e.chave)
  await sincronizarConta(auth, sinal())
  expect(fetch).toHaveBeenCalledTimes(1)
  const op = (await operacoesConta(auth))[0]
  await salvar({ ...op, tentativas: 5, proxima: 0, retryDepois: 0 })
  await sincronizarConta(auth, sinal())
  expect(fetch).toHaveBeenCalledTimes(1)
})
test("falha da releitura apos commit conserva operacao ate confirmar estado", async () => {
  const e = command()
  const r = remoto()
  const original = fetch
  let negar = true
  vi.stubGlobal(
    "fetch",
    vi.fn(async (...args: Parameters<typeof fetch>) => {
      if ((args[1] as RequestInit).method === "GET" && negar) throw new TypeError("Sem leitura")
      return original(...args)
    }),
  )
  await expect(enviar(e)).rejects.toThrow("Salvo localmente")
  expect(r.gravacoes).toBe(1)
  expect(await operacoesConta(auth)).toHaveLength(1)
  negar = false
  await retomarOperacao(auth, e.chave)
  await sincronizarConta(auth, sinal())
  expect(r.gravacoes).toBe(1)
  expect(await operacoesConta(auth)).toEqual([])
})
test("403 de consulta nao usa cache para esconder negacao do servidor", async () => {
  const path = "planos-estudo/" + crypto.randomUUID()
  await guardar(particaoSessao(auth), "cache", path, { titulo: "Copia anterior" })
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({}, { status: 403 })),
  )
  expect((await transporteEstudo(auth, sinal(), path)).status).toBe(403)
})
test("anotacoes existentes persistem Retry-After e nao retentam antes do prazo apos reiniciar", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({}, { status: 429, headers: { "Retry-After": "120" } })),
  )
  const a = new EditorAnotacoes(auth, () => {})
  await a.carregar()
  const id = await a.criar(null, "Texto duravel")
  await a.sincronizar(id)
  expect(a.itens[0].tentativas).toBe(1)
  expect(a.itens[0].proximaTentativa).toBeGreaterThan(Date.now() + 110000)
  a.encerrar()
  const b = new EditorAnotacoes(auth, () => {})
  await b.carregar()
  await b.tentarNovamente(id)
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(b.itens[0].texto).toBe("Texto duravel")
  b.encerrar()
})
test("numeros nao finitos nunca entram na fila nem seguem para API", async () => {
  const e = { ...command(), corpo: { duracaoRealSegundos: NaN } }
  remoto()
  await expect(enviar(e)).rejects.toThrow("Número inválido")
  expect(await operacoesConta(auth)).toEqual([])
  expect(fetch).not.toHaveBeenCalled()
})
test("reconsulta de servidor nao apaga rascunho posterior digitado no formulario", async () => {
  function Form() {
    const [texto, setTexto] = useState("")
    return (
      <RascunhoEstudo
        sessao={auth}
        id="nao-apagar"
        valor={{ texto }}
        restaurar={(r) => setTexto(r.texto)}
      >
        <label>
          Texto preservado
          <input
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
        </label>
        <button
          type="button"
          onClick={() => setTexto("Servidor")}
        >
          Reler teste
        </button>
      </RascunhoEstudo>
    )
  }
  const u = userEvent.setup()
  render(<Form />)
  await u.type(screen.getByLabelText("Texto preservado"), "Digitado localmente")
  await screen.findByText("Rascunho salvo localmente.")
  await u.click(screen.getByRole("button", { name: "Reler teste" }))
  expect(screen.getByLabelText("Texto preservado")).toHaveValue("Servidor")
  expect(
    ((await registro(particaoSessao(auth), "rascunho", "nao-apagar")) as any).valor.texto,
  ).toBe("Digitado localmente")
})

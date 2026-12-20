import { afterEach, describe, expect, it, vi } from "vitest"

import { ConflitoLocalAnotacao, criarBancoAnotacoes } from "../src/modulos/mochila/anotacoes/banco"
import {
  type Anotacao,
  type SessaoAnotacoes,
  particaoSessao,
} from "../src/modulos/mochila/anotacoes/contratos"
import { EditorAnotacoes } from "../src/modulos/mochila/anotacoes/editor"

const sessao = (uid = "A", ambiente = "http://api.test"): SessaoAnotacoes => ({
  uid,
  ambiente,
  projeto: "demo",
  obterToken: async () => "fixture-sem-token-real",
})
const editors: EditorAnotacoes[] = []
afterEach(() => {
  editors.forEach((e) => e.encerrar())
  editors.length = 0
  vi.unstubAllGlobals()
})
function editor(uid = "A", banco = criarBancoAnotacoes()) {
  const e = new EditorAnotacoes(sessao(uid), () => {}, banco)
  editors.push(e)
  return e
}
function servidor() {
  const notas = new Map<string, Anotacao>()
  const operacoes = new Set<string>()
  let versao = 0
  let perder = false
  let aguardar: Promise<void> | null = null
  const fetcher = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const path = new URL(String(url)).pathname
    const id = path.split("/").at(-1)!
    if (init?.method) {
      const key = new Headers(init.headers).get("Idempotency-Key")!
      if (!operacoes.has(key)) {
        const body = JSON.parse(init.body as string)
        if (
          init.method === "PATCH" &&
          new Headers(init.headers).get("If-Match") !== `"${notas.get(id)!.versao}"`
        )
          return new Response("{}", { status: 412 })
        const publico = body.publicId ?? id
        const old = notas.get(publico)
        notas.set(publico, {
          publicId: publico,
          titulo: body.titulo,
          texto: body.texto,
          criadoEm: old?.criadoEm ?? new Date().toISOString(),
          atualizadoEm: new Date().toISOString(),
          arquivadoEm: null,
          versao: `versao-${++versao}`,
        })
        operacoes.add(key)
      }
      if (aguardar) await aguardar
      if (perder) {
        perder = false
        throw new TypeError("resposta perdida")
      }
      return Response.json({ status: "OK" })
    }
    return Response.json(notas.get(id))
  })
  vi.stubGlobal("fetch", fetcher)
  return {
    notas,
    operacoes,
    fetcher,
    perder: () => {
      perder = true
    },
    atrasar: (p: Promise<void> | null) => {
      aguardar = p
    },
  }
}

describe("anotações pessoais", () => {
  it("persistência local sobrevive a outra instância e separa conta/projeto/ambiente", async () => {
    const a = editor()
    await a.carregar()
    const id = await a.criar(null, "Rascunho sem rede")
    const segundo = editor()
    await segundo.carregar()
    expect(segundo.itens[0].publicId).toBe(id)
    expect(segundo.itens[0].texto).toBe("Rascunho sem rede")
    const b = editor("B")
    await b.carregar()
    expect(b.itens).toEqual([])
    expect(particaoSessao(sessao("A", "http://outro.test"))).not.toBe(a.particao)
    expect(particaoSessao({ ...sessao(), projeto: "outro" })).not.toBe(a.particao)
    expect(JSON.stringify(a.itens)).not.toContain("fixture-sem-token-real")
  })
  it("vinte edições mantêm UUID único e texto vazio", async () => {
    const server = servidor()
    const e = editor()
    await e.carregar()
    const id = await e.criar()
    for (let n = 0; n < 20; n++)
      await e.editar(id, "Mesmo título", `Texto ${n}`, e.itens[0].revisao)
    await e.editar(id, null, "", e.itens[0].revisao)
    await e.sincronizar(id)
    expect(server.notas.size).toBe(1)
    expect(server.notas.get(id)!.texto).toBe("")
    expect(e.itens[0].alterado).toBe(false)
  })
  it("perda de resposta mantém chave/body/versão para repetir sem duplicar", async () => {
    const server = servidor()
    const e = editor()
    await e.carregar()
    const id = await e.criar("Título", "Salvo")
    server.perder()
    await e.sincronizar(id)
    const chave = e.itens[0].pendente!.chave
    expect(e.itens[0].erro).toContain("aguardando conexão")
    expect(server.notas.size).toBe(1)
    await e.tentarNovamente(id)
    expect(server.operacoes.has(chave)).toBe(true)
    expect(server.operacoes.size).toBe(1)
    expect(e.itens[0].pendente).toBeNull()
  })
  it("resposta atrasada não substitui texto digitado após o envio", async () => {
    const server = servidor()
    const e = editor()
    await e.carregar()
    const id = await e.criar(null, "Primeiro")
    let liberar!: () => void
    const wait = new Promise<void>((resolve) => {
      liberar = resolve
    })
    server.atrasar(wait)
    const envio = e.sincronizar(id)
    await vi.waitFor(() => expect(server.notas.size).toBe(1))
    await e.editar(id, null, "Mais novo local", e.itens[0].revisao)
    liberar()
    await envio
    expect(e.itens[0].texto).toBe("Mais novo local")
    expect(e.itens[0].alterado).toBe(true)
    server.atrasar(null)
    await e.sincronizar(id)
    expect(server.notas.get(id)!.texto).toBe("Mais novo local")
  })
  it("412 mantém rascunho e exige resolução explícita com nova chave", async () => {
    const server = servidor()
    const e = editor()
    await e.carregar()
    const id = await e.criar(null, "Inicial")
    await e.sincronizar(id)
    server.notas.set(id, {
      ...server.notas.get(id)!,
      texto: "Outro dispositivo",
      versao: "remota-nova",
    })
    await e.editar(id, null, "Meu rascunho", e.itens[0].revisao)
    await e.sincronizar(id)
    expect(e.itens[0].conflito!.texto).toBe("Outro dispositivo")
    expect(e.itens[0].texto).toBe("Meu rascunho")
    const antes = server.fetcher.mock.calls.length
    await e.sincronizar(id)
    expect(server.fetcher.mock.calls.length).toBe(antes)
    await e.resolver(id, false)
    await e.sincronizar(id)
    expect(server.notas.get(id)!.texto).toBe("Meu rascunho")
  })
  it("IndexedDB detecta edição concorrente de outra aba sem sobrescrever", async () => {
    const a = editor()
    await a.carregar()
    const id = await a.criar(null, "A")
    const b = editor()
    await b.carregar()
    const revisao = b.itens[0].revisao
    await a.editar(id, null, "A mudou", a.itens[0].revisao)
    await expect(b.editar(id, null, "B antigo", revisao)).rejects.toBeInstanceOf(
      ConflitoLocalAnotacao,
    )
    const c = editor()
    await c.carregar()
    expect(c.itens[0].texto).toBe("A mudou")
  })
  it("StrictMode pode encerrar e reabrir o editor sem quebrar o banco", async () => {
    const e = editor()
    const carregando = e.carregar()
    e.encerrar()
    const retorno = e.carregar()
    await Promise.all([carregando, retorno])
    expect(await e.criar(null, "Persistiu")).toBeTruthy()
  })
})

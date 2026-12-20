import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, expect, test, vi } from "vitest"

import MetronomoMochila from "../src/modulos/mochila/abas/MetronomoMochila"
import type { SessaoAnotacoes } from "../src/modulos/mochila/anotacoes/contratos"
import { EditorExercicios } from "../src/modulos/mochila/exercicios/ExerciciosConta"
import MaterialSeguro, { musicXmlSeguro } from "../src/modulos/mochila/exercicios/MaterialSeguro"

afterEach(() => vi.unstubAllGlobals())
const sessao: SessaoAnotacoes = {
  uid: "uid-fixture",
  projeto: "demo-exercicios",
  ambiente: "http://localhost:45998",
  obterToken: async () => "token-fixture",
}
function servidor({ perder = false, conflito = false } = {}) {
  const envios: {
    rota: string
    metodo: string
    corpo: Record<string, unknown>
    chave: string
    versao: string | undefined
  }[] = []
  let ficha: any = null
  const ops = new Map<string, string>()
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      const rota = new URL(url).pathname
      const metodo = init.method || "GET"
      const headers = init.headers as Record<string, string>
      expect(headers.Authorization).toBe("Bearer token-fixture")
      expect(init.cache).toBe("no-store")
      if (rota.endsWith("/provisionar")) return Response.json({})
      if (rota.includes("/catalogos/"))
        return Response.json(
          [1, 2, 3, 4].map((id) => ({
            id,
            nome: "Referência " + id,
            codigo: "R" + id,
            ativo: true,
            descricao: null,
          })),
        )
      if (metodo === "GET") {
        if (rota.endsWith("/exercicios"))
          return Response.json({
            itens: ficha ? [ficha.ficha] : [],
            total: ficha ? 1 : 0,
            pagina: 1,
            tamanho: 20,
          })
        if (rota.endsWith("/conteudos")) return Response.json([])
        return Response.json(ficha)
      }
      const corpo = JSON.parse((init.body as string) || "{}")
      const chave = headers["Idempotency-Key"]
      envios.push({ rota, metodo, corpo, chave, versao: headers["If-Match"] })
      if (conflito && metodo === "PATCH") return Response.json({}, { status: 412 })
      if (!ops.has(chave)) {
        const publicId = corpo.publicId || ficha?.ficha.publicId
        ficha = {
          ficha: {
            publicId,
            origem: "PESSOAL",
            codigo: null,
            categoriaId: 1,
            titulo: corpo.titulo,
            descricao: corpo.descricao ?? null,
            duracaoSegundos: corpo.duracaoSegundos ?? null,
            bpm: corpo.bpm ?? null,
            ativo: true,
            atualizadoEm: "2026-12-18T10:00:00Z",
            versao: "AAAAAAAAAAE=",
          },
          objetivo: corpo.objetivo ?? null,
          criadoEm: "2026-12-18T10:00:00Z",
          instrumentoIds: [],
          estiloMusicalIds: [],
          conteudos: [],
        }
        ops.set(chave, publicId)
        if (perder) {
          perder = false
          throw new TypeError("Resposta perdida depois de gravar")
        }
      }
      return Response.json(
        {
          operacaoId: chave,
          recursoPublicId: ops.get(chave),
          status: metodo === "POST" ? "CRIADO" : "OK",
        },
        { status: metodo === "POST" ? 201 : 200 },
      )
    }),
  )
  return { envios, ops }
}
async function criarTitulo(titulo = "Ficha pessoal") {
  const user = userEvent.setup()
  await user.click(await screen.findByRole("button", { name: "Nova ficha pessoal" }))
  await user.type(screen.getByLabelText("Título da ficha"), titulo)
  await user.click(screen.getByRole("button", { name: "Criar ficha" }))
  return user
}

test("texto e Markdown nunca executam HTML e links aceitam somente http/https", () => {
  const { container } = render(
    <MaterialSeguro
      tipo={2}
      texto={
        "# Título\n**Forte** `codigo`\n<script>alert(1)</script>\n<img src=x onerror=alert(1)>\n[seguro](https://example.org) [bloqueado](javascript:alert) [arquivo](file:///etc/passwd)"
      }
    />,
  )
  expect(screen.getByRole("heading", { name: "Título" })).toBeInTheDocument()
  expect(container.querySelector("strong")?.textContent).toBe("Forte")
  expect(container.querySelector("script,img,iframe")).toBeNull()
  expect(container.textContent).toContain("<script>")
  const links = screen.getAllByRole("link")
  expect(links).toHaveLength(1)
  expect(links[0]).toHaveAttribute("rel", "noopener noreferrer")
  expect(links[0]).toHaveAttribute("href", "https://example.org/")
})
test("XML generico permanece como texto e MusicXML inseguro nao chega ao renderer", async () => {
  const { unmount } = render(
    <MaterialSeguro
      tipo={4}
      texto={'<svg onload="alert(1)"><script>x</script></svg>'}
    />,
  )
  expect(document.querySelector("svg,script")).toBeNull()
  expect(screen.getByText(/<svg onload/)).toBeInTheDocument()
  unmount()
  render(
    <MaterialSeguro
      tipo={3}
      texto={
        '<!DOCTYPE score-partwise SYSTEM "https://evil.invalid/x"><score-partwise version="4.0"/>'
      }
    />,
  )
  fireEvent.click(screen.getByRole("button", { name: "Visualizar partitura" }))
  expect(await screen.findByRole("alert")).toHaveTextContent("Formato musical não suportado")
  expect(document.querySelector("svg,iframe,img")).toBeNull()
})
test("adaptador MusicXML recusa recursos externos, estrutura profunda e tipo generico", () => {
  const xml =
    '<score-partwise version="4.0"><part-list><score-part id="P1"/></part-list><part id="P1"><measure number="1"/></part></score-partwise>'
  expect(musicXmlSeguro(xml)).toBe(true)
  expect(
    musicXmlSeguro(xml.replace("<measure", '<image source="https://evil.invalid/x"/><measure')),
  ).toBe(false)
  expect(
    musicXmlSeguro(
      xml.replace(
        "<measure",
        '<link xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="https://evil.invalid/x"/><measure',
      ),
    ),
  ).toBe(false)
  expect(musicXmlSeguro("<exercicio/> ")).toBe(false)
  expect(
    musicXmlSeguro(xml.replace('<measure number="1"/>', "<x>".repeat(66) + "</x>".repeat(66))),
  ).toBe(false)
})
test("cria ficha pessoal sem inventar BPM ou vinculo de planejamento", async () => {
  const s = servidor()
  render(
    <EditorExercicios
      sessao={sessao}
      onEnviarBpm={vi.fn()}
    />,
  )
  await criarTitulo()
  await screen.findByRole("button", { name: "Salvar metadados" })
  expect(s.envios).toHaveLength(1)
  expect(s.envios[0].corpo.bpm).toBeNull()
  expect(s.envios[0].corpo).not.toHaveProperty("usuarioId")
  expect(s.envios[0].corpo).not.toHaveProperty("codigo")
  expect(screen.getByText(/Sem BPM recomendado/)).toBeInTheDocument()
  expect(screen.queryByRole("button", { name: /Enviar .*BPM/ })).toBeNull()
  expect(screen.queryByRole("button", { name: "Adicionar ao Plano" })).toBeNull()
})
test("resposta perdida reutiliza exatamente UUID, corpo e chave da operacao", async () => {
  const s = servidor({ perder: true })
  render(<EditorExercicios sessao={sessao} />)
  const user = await criarTitulo("Perda de resposta")
  await user.click(await screen.findByRole("button", { name: "Reenviar mesma operação" }))
  await screen.findByRole("button", { name: "Salvar metadados" })
  expect(s.envios).toHaveLength(2)
  expect(s.envios[0]).toEqual(s.envios[1])
  expect(s.ops.size).toBe(1)
})
test("conflito 412 preserva o formulario e nao tenta sobrescrever automaticamente", async () => {
  const s = servidor({ conflito: true })
  render(<EditorExercicios sessao={sessao} />)
  const user = await criarTitulo("Servidor original")
  await screen.findByRole("button", { name: "Salvar metadados" })
  const input = screen.getByLabelText("Título da ficha")
  await user.clear(input)
  await user.type(input, "Meu texto preservado")
  await user.click(screen.getByRole("button", { name: "Salvar metadados" }))
  expect(await screen.findByRole("alert")).toHaveTextContent("A ficha foi alterada")
  expect(input).toHaveValue("Meu texto preservado")
  await waitFor(() => expect(s.envios.filter((e) => e.metodo === "PATCH")).toHaveLength(1))
  expect(s.envios.at(-1)?.versao).toBe('"AAAAAAAAAAE="')
})
test("preset de BPM sem compasso preserva compasso configurado no metronomo", () => {
  const { rerender } = render(<MetronomoMochila preset={{ bpm: 80, compasso: 3, seq: 1 }} />)
  const selector = screen.getByRole("combobox")
  expect(selector).toHaveValue("3")
  rerender(<MetronomoMochila preset={{ bpm: 90, seq: 2, origem: "Ficha real" }} />)
  expect(selector).toHaveValue("3")
  expect(screen.getByText(/Preset carregado/)).not.toHaveTextContent("undefined")
})

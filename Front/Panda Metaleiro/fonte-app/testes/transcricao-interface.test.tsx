import { useState } from "react"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { expect, test, vi } from "vitest"

import type { Job, ServicoTranscricao } from "../src/api/transcricao/contrato"
import { ErroTranscricao } from "../src/api/transcricao/http"
import type { SessaoAudio, Take } from "../src/audio/sessao/SessaoAudio"
import { PainelTranscricao } from "../src/modulos/pet/transcricao/PainelTranscricao"
import { useTranscricao } from "../src/modulos/pet/transcricao/useTranscricao"

const take: Take = {
  id: 1,
  nome: "teste",
  origem: "arquivo",
  duracao: 1,
  canais: 1,
  taxa: 48000,
  formato: "WAV",
  picos: [],
}
const wav = new Blob([new Uint8Array(32044)], { type: "audio/wav" })
function montar({
  suportaCancelar = true,
  demora = false,
  ambiguo = false,
  maxSegundos = 180,
  progresso,
}: {
  suportaCancelar?: boolean
  demora?: boolean
  ambiguo?: boolean
  maxSegundos?: number
  progresso?: number
} = {}) {
  let chave: string
  let atual = take
  let resolver: ((v: Job) => void) | undefined
  const base = () => ({
    id: "8e03a940-c5dd-4c05-9c4d-52778b194f8f",
    tentativa: chave,
    revisao: 0,
    atualizadoEm: "2026-12-16T20:10:00Z",
    segundos: 1,
  })
  const pronto = (): Job => ({
    ...base(),
    revisao: 2,
    estado: "concluido",
    texto: "Resultado do motor",
    segmentos: [],
  })
  const servico: ServicoTranscricao = {
    identidade: "teste",
    destino: "https://panda.test",
    capacidade: vi.fn(async () => ({
      nome: "Panda de teste",
      formato: "audio/wav" as const,
      maxSegundos,
      maxBytes: 6000000,
      cancelar: suportaCancelar,
      intervaloMs: 1000,
    })),
    criar: vi.fn<ServicoTranscricao["criar"]>(async (envio) => {
      chave = envio.tentativa
      if (ambiguo) throw new ErroTranscricao(0, "Envio incerto.")
      if (demora)
        return new Promise<Job>((resolve) => {
          resolver = resolve
        })
      return { ...base(), estado: "processando", progresso }
    }),
    porTentativa: vi.fn(async () => pronto()),
    consultar: vi.fn(async () => pronto()),
    cancelar: vi.fn(async () => ({ ...base(), revisao: 1, estado: "cancelado" as const })),
  }
  const audio = {
    estadoAtual: () => ({ take: atual }),
    exportarParaTranscricao: vi.fn(async () => wav),
  } as unknown as SessaoAudio
  const cliente = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } })
  function Teste() {
    const [t, mudar] = useState(take)
    const [texto, editar] = useState("Meu rascunho")
    const transcricao = useTranscricao(servico, audio, t, true)
    return (
      <>
        <button
          onClick={() => {
            atual = { ...take, id: 2 }
            mudar(atual)
          }}
        >
          Trocar take
        </button>
        <textarea
          aria-label="Editor"
          value={texto}
          onChange={(e) => editar(e.target.value)}
        />
        <PainelTranscricao
          servico={servico}
          take={t}
          transcricao={transcricao}
          aplicar={editar}
          editorPreenchido={Boolean(texto)}
        />
      </>
    )
  }
  render(
    <QueryClientProvider client={cliente}>
      <Teste />
    </QueryClientProvider>,
  )
  const botao = (nome: string) => screen.getByRole("button", { name: nome })
  const conectar = async () => {
    fireEvent.click(botao("Verificar conexão"))
    await screen.findByText(/Panda de teste/)
  }
  const confirmar = async () => {
    fireEvent.click(botao("Preparar envio"))
    fireEvent.click(botao("Confirmar e enviar áudio"))
    await waitFor(() => expect(servico.criar).toHaveBeenCalledTimes(1))
  }
  return { audio, servico, botao, conectar, confirmar, resolver: () => resolver?.(pronto()) }
}

test("exige confirmação explícita e permite recuperar o estado sem segundo upload", async () => {
  const { audio, servico, botao, conectar, confirmar } = montar({ ambiguo: true })
  await conectar()
  fireEvent.click(botao("Preparar envio"))
  expect(audio.exportarParaTranscricao).not.toHaveBeenCalled()
  expect(servico.criar).not.toHaveBeenCalled()
  fireEvent.click(botao("Voltar sem enviar"))
  await confirmar()
  expect(await screen.findByRole("alert")).toHaveFocus()
  fireEvent.click(botao("Consultar tentativa"))
  await screen.findByText("Transcrição concluída")
  expect(servico.porTentativa).toHaveBeenCalledTimes(1)
  expect(servico.criar).toHaveBeenCalledTimes(1)
  expect(screen.getByRole("textbox", { name: "Editor" })).toHaveValue("Meu rascunho")
  fireEvent.click(botao("Usar resultado no editor"))
  expect(screen.getByRole("textbox", { name: "Editor" })).toHaveValue("Meu rascunho")
  fireEvent.click(botao("Confirmar substituição do texto"))
  expect(screen.getByRole("textbox", { name: "Editor" })).toHaveValue("Resultado do motor")
})

test("cancelar depende da capacidade e o servidor confirma o estado", async () => {
  const { conectar, confirmar, botao, servico } = montar({ progresso: 0.45 })
  await conectar()
  await confirmar()
  expect(await screen.findByRole("progressbar")).toHaveValue(0.45)
  fireEvent.click(botao("Solicitar cancelamento"))
  await screen.findByText("Job cancelado pelo serviço")
  expect(servico.cancelar).toHaveBeenCalledTimes(1)
})

test("pausar separa consulta de cancelamento e pode retomar", async () => {
  const { conectar, confirmar, botao, servico } = montar({ suportaCancelar: false })
  await conectar()
  await confirmar()
  expect(screen.queryByRole("button", { name: "Solicitar cancelamento" })).not.toBeInTheDocument()
  fireEvent.click(botao("Pausar consulta"))
  expect(servico.cancelar).not.toHaveBeenCalled()
  fireEvent.click(botao("Consultar tentativa"))
  await screen.findByText("Transcrição concluída")
})

test("resultado tardio de um take anterior nunca substitui o rascunho atual", async () => {
  const { conectar, confirmar, botao, resolver } = montar({ demora: true })
  await conectar()
  await confirmar()
  fireEvent.change(screen.getByRole("textbox", { name: "Editor" }), {
    target: { value: "Edição nova" },
  })
  fireEvent.click(botao("Trocar take"))
  await act(async () => {
    resolver()
  })
  await screen.findByText(/Take anterior/)
  expect(screen.queryByRole("button", { name: "Usar resultado no editor" })).not.toBeInTheDocument()
  expect(screen.getByRole("textbox", { name: "Editor" })).toHaveValue("Edição nova")
})

test("bloqueia payload além do limite do serviço antes de gerar WAV", async () => {
  const { conectar, audio } = montar({ maxSegundos: 0.5 })
  await conectar()
  expect(screen.getByText(/take excede/)).toBeVisible()
  expect(screen.queryByRole("button", { name: "Preparar envio" })).not.toBeInTheDocument()
  expect(audio.exportarParaTranscricao).not.toHaveBeenCalled()
})

test("polling consulta a mesma tentativa e para em estado terminal", async () => {
  const { conectar, confirmar, servico } = montar()
  await conectar()
  await confirmar()
  await screen.findByText("Transcrição concluída", {}, { timeout: 3000 })
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 1100))
  })
  expect(servico.consultar).toHaveBeenCalledTimes(1)
  expect(servico.criar).toHaveBeenCalledTimes(1)
})

import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { expect, test, vi } from "vitest"

import { SessaoAudio } from "../src/audio/sessao/SessaoAudio"
import { CapturaAudio, TransporteAudio } from "../src/audio/visualizacao/Controles"
import TunerTab from "../src/modulos/tutor/abas/TunerTab"
import { wavPCM } from "./fixtures/audio"
import { plataformaFalsa } from "./fixtures/plataformaAudio"

vi.mock("../src/audio/visualizacao/Onda", () => ({
  default: () => <div>Forma de onda de teste</div>,
}))

test("mostra permissão negada sem inventar uma gravação e deixa importar", async () => {
  const fake = plataformaFalsa()
  fake.plataforma.solicitar = async () => {
    throw new DOMException("", "NotAllowedError")
  }
  const sessao = new SessaoAudio(fake.plataforma)
  render(
    <CapturaAudio
      sessao={sessao}
      dispositivo=""
    />,
  )
  const u = userEvent.setup()
  await u.click(screen.getByRole("button", { name: "Gravar áudio" }))
  expect(await screen.findByRole("alert")).toHaveTextContent(/permissão.*negada/)
  expect(screen.getByRole("button", { name: "Abrir áudio" })).toBeEnabled()
  expect(screen.queryByRole("button", { name: "Parar gravação" })).not.toBeInTheDocument()
  sessao.encerrar()
})

test("transporte acessível importa, busca por controle e alterna reprodução", async () => {
  const fake = plataformaFalsa()
  const sessao = new SessaoAudio(fake.plataforma)
  render(
    <>
      <CapturaAudio
        sessao={sessao}
        dispositivo=""
      />
      <TransporteAudio sessao={sessao} />
    </>,
  )
  const arquivo = new File([wavPCM()], "teste.wav")
  Object.defineProperties(arquivo, {
    slice: { value: (a: number, b: number) => new Blob([wavPCM().slice(a, b)]) },
    arrayBuffer: { value: async () => wavPCM() },
  })
  const fatia = arquivo.slice
  Object.defineProperty(Blob.prototype, "arrayBuffer", {
    configurable: true,
    value: function (this: Blob) {
      return new Promise((resolve) => {
        const leitor = new FileReader()
        leitor.onload = () => resolve(leitor.result)
        leitor.readAsArrayBuffer(this)
      })
    },
  })
  const u = userEvent.setup()
  try {
    expect(fatia).toBeDefined()
    fireEvent.change(screen.getByLabelText("Arquivo de áudio local"), {
      target: { files: [arquivo] },
    })
    expect(await screen.findByText("teste.wav")).toBeVisible()
    fireEvent.change(screen.getByRole("slider", { name: "Posição do áudio" }), {
      target: { value: "1" },
    })
    await u.click(screen.getByRole("button", { name: "Reproduzir" }))
    await waitFor(() => expect(fake.fontes[0].start).toHaveBeenCalledWith(0, 1))
    await u.click(screen.getByRole("button", { name: "Pausar" }))
    await u.click(screen.getByRole("button", { name: "Descartar take" }))
    expect(screen.queryByRole("slider")).not.toBeInTheDocument()
  } finally {
    Reflect.deleteProperty(Blob.prototype, "arrayBuffer")
    sessao.encerrar()
  }
})

test("afinador anuncia falha de permissão e fica disponível para outra tentativa", async () => {
  const fake = plataformaFalsa()
  fake.plataforma.solicitar = async () => {
    throw new DOMException("", "NotFoundError")
  }
  const sessao = new SessaoAudio(fake.plataforma)
  render(
    <TunerTab
      sessao={sessao}
      dispositivo=""
    />,
  )
  await userEvent.click(screen.getByRole("button", { name: "Iniciar afinador ao vivo" }))
  expect(await screen.findByRole("alert")).toHaveTextContent("Nenhum microfone disponível.")
  expect(screen.getByRole("button", { name: "Iniciar afinador ao vivo" })).toHaveFocus()
  sessao.encerrar()
})

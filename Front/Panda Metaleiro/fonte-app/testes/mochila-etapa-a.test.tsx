import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import App from "../src/App"

afterEach(() => {
  cleanup()
})

describe("Mochila — Etapa A", () => {
  it("abre a Mochila pela Home, navega pelas abas de estudo, equipa redimensionamento e retorna foco ao fechar", async () => {
    render(<App />)

    const botaoAbrir = screen.getByRole("button", { name: /mochila/i })
    expect(botaoAbrir.id).toBe("abrir-mochila")
    fireEvent.click(botaoAbrir)

    const titulo = await screen.findByRole("heading", { name: /^mochila$/i }, { timeout: 5000 })
    expect(titulo).toBeTruthy()

    await waitFor(() => {
      const painel = document.querySelector<HTMLElement>(".mochila-panel")
      expect(painel?.dataset.redimAlvo).toBe("true")
    })

    // Alterna entre as abas e preserva o retorno de foco
    fireEvent.click(screen.getByRole("tab", { name: /anotação/i }))
    expect(screen.getByLabelText(/minhas anotações/i)).toBeTruthy()

    fireEvent.click(screen.getByRole("tab", { name: /livro de teoria/i }))
    expect(screen.getAllByRole("heading", { name: /d[oó] · maior/i })).toHaveLength(2)

    fireEvent.click(screen.getByRole("tab", { name: /exercícios/i }))
    expect(screen.getByRole("button", { name: /cromático 1–2–3–4/i })).toBeTruthy()

    fireEvent.click(screen.getByRole("tab", { name: /plano de estudo/i }))
    expect(screen.getByText(/0 de 3 atividades concluídas/i)).toBeTruthy()

    for (const nome of ["Conta", "Prática diária", "Histórico"]) {
      fireEvent.click(screen.getByRole("tab", { name: new RegExp("^" + nome) }))
      expect(screen.getByRole("tabpanel", { name: nome })).toBeTruthy()
    }

    // Fecha e confirma retorno de foco para #abrir-mochila
    fireEvent.click(screen.getByRole("button", { name: /voltar à clareira/i }))
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: /^mochila$/i })).toBeNull()
    })
    expect(document.activeElement?.id).toBe("abrir-mochila")
  })
})

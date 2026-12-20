import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import App from "../src/App"
import RedimensionamentoGlobal from "../src/compartilhado/RedimensionamentoGlobal"
import KubbLab from "../src/modulos/kubb/KubbLab"

afterEach(() => {
  cleanup()
})

describe("RedimensionamentoGlobal", () => {
  it("equipa cards da Home, permite arrastar sem disparar clique e restaura o layout", async () => {
    render(<App />)

    const launcher = document.querySelector<HTMLElement>(".launcher-panel")
    const moduleCard = document.querySelector<HTMLElement>("#abrir-kubb")
    expect(launcher?.dataset.redimAlvo).toBe("true")
    expect(moduleCard?.dataset.redimAlvo).toBe("true")

    const alcaXY = moduleCard?.querySelector<HTMLElement>('[data-redim-handle="xy"]')
    expect(alcaXY).toBeTruthy()

    fireEvent.pointerDown(alcaXY!, { clientX: 100, clientY: 100 })
    fireEvent.pointerMove(window, { clientX: 190, clientY: 160 })
    fireEvent.pointerUp(window, { clientX: 190, clientY: 160 })

    // Arrastar a alça não deve abrir o módulo Kubb (continua na Home)
    expect(screen.queryByRole("heading", { name: /laboratório kubb/i })).toBeNull()
    expect(moduleCard?.dataset.redimensionado).toBe("true")
    expect(moduleCard?.style.width).toBe("410px")
    expect(moduleCard?.style.height).toBe("280px")

    const botaoReset = await screen.findByRole("button", { name: /restaurar layout \(1\)/i })
    fireEvent.click(botaoReset)

    await waitFor(() => {
      expect(screen.queryByRole("button", { name: /restaurar layout/i })).toBeNull()
    })
    expect(moduleCard?.dataset.redimensionado).toBeUndefined()
    expect(moduleCard?.style.width).toBe("")
    expect(moduleCard?.style.height).toBe("")
  })

  it("redimensiona colunas de grade (.kubb-split) e restaura com duplo clique", async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <RedimensionamentoGlobal />
        <KubbLab onClose={() => {}} />
      </QueryClientProvider>,
    )

    await waitFor(() => {
      const lateral = document.querySelector<HTMLElement>(".kubb-lista-lateral")
      expect(lateral?.dataset.redimAlvo).toBe("true")
    })

    const grid = document.querySelector<HTMLElement>(".kubb-split")
    const lateral = document.querySelector<HTMLElement>(".kubb-lista-lateral")

    const alcaX = lateral?.querySelector<HTMLElement>('[data-redim-handle="x"]')
    expect(alcaX).toBeTruthy()

    fireEvent.pointerDown(alcaX!, { clientX: 200, clientY: 200 })
    fireEvent.pointerMove(window, { clientX: 280, clientY: 200 })
    fireEvent.pointerUp(window, { clientX: 280, clientY: 200 })

    expect(lateral?.dataset.redimensionado).toBe("true")
    expect(grid?.style.gridTemplateColumns).toContain("400px")

    fireEvent.dblClick(alcaX!)

    await waitFor(() => {
      expect(lateral?.dataset.redimensionado).toBeUndefined()
    })
    expect(grid?.style.gridTemplateColumns).toBe("")
  })

  it("equipa automaticamente blocos e colunas montados dinamicamente no DOM (Tutor / Pet)", async () => {
    render(
      <div>
        <RedimensionamentoGlobal />
        <div className="tutor-global">
          <div
            className="global-block"
            data-testid="bloco-tutor"
          />
        </div>
        <div className="two-column">
          <div
            className="control-column"
            data-testid="col-pet"
          />
          <div
            className="panel"
            data-testid="painel-pet"
          />
        </div>
      </div>,
    )

    const blocoTutor = screen.getByTestId("bloco-tutor")
    const colPet = screen.getByTestId("col-pet")
    const painelPet = screen.getByTestId("painel-pet")

    expect(blocoTutor.dataset.redimAlvo).toBe("true")
    expect(colPet.dataset.redimAlvo).toBe("true")
    expect(painelPet.dataset.redimAlvo).toBe("true")
    expect(blocoTutor.querySelectorAll("[data-redim-handle]").length).toBe(3)
  })
})

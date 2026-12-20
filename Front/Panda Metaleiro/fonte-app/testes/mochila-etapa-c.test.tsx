import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import Mochila from "../src/modulos/mochila/Mochila"
import {
  construirAcorde,
  construirEscala,
  construirIntervalo,
  sequenciaParaFrequencias,
  spell,
} from "../src/modulos/mochila/dados/teoria"
import { ContextoPersistencia } from "../src/persistencia/contexto"
import { type Registro, type Repositorio, tornarRegistro } from "../src/persistencia/contratos"

afterEach(() => {
  cleanup()
})

function criarRepositorioMemoria(): Repositorio {
  const mapa = new Map<string, Registro<unknown>>()
  return {
    async ler(chave) {
      return (mapa.get(chave) as Registro<any> | undefined) ?? null
    },
    async listar(prefixo) {
      return Array.from(mapa.values()).filter((r) => r.chave.startsWith(prefixo)) as any[]
    },
    async gravar(chave, schema, dados, revisao) {
      const reg = tornarRegistro(chave, schema, dados, revisao)
      mapa.set(chave, reg)
      return reg
    },
    async historico() {
      return []
    },
    async limparHistorico() {},
  }
}

describe("Mochila — Etapa C/D (Componentização e integrações)", () => {
  it("calcula enarmonia, escalas, acordes, intervalos e frequências em dados/teoria.ts", () => {
    expect(spell("Dó", 4, 2)).toBe("Mi")
    expect(spell("Fá", 5, 3)).toBe("Si♭")
    expect(construirEscala("Sol", "Maior")).toContain("Fá♯")
    expect(construirAcorde("Lá", "Menor")).toEqual(["Lá", "Dó", "Mi"])
    expect(construirIntervalo("Dó", "Quinta justa")).toEqual({
      notas: ["Dó", "Sol"],
      semitons: 7,
    })
    expect(sequenciaParaFrequencias(["Lá"], 4)).toEqual([440])
  })

  it("abre exercício no Dialogo compartilhado, adiciona ao Plano de estudo e envia BPM ao Metrônomo", async () => {
    const repo = criarRepositorioMemoria()
    render(
      <ContextoPersistencia.Provider value={repo}>
        <Mochila onClose={() => {}} />
      </ContextoPersistencia.Provider>,
    )

    fireEvent.click(screen.getByRole("tab", { name: /exercícios/i }))
    fireEvent.click(screen.getByRole("button", { name: /trocas de acordes/i }))

    const dialogo = await screen.findByRole("dialog")
    expect(dialogo).toBeTruthy()
    expect(screen.getByRole("heading", { name: /trocas de acordes/i })).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: /adicionar ao plano/i }))
    expect(screen.getByText(/adicionado ao plano de estudo!/i)).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: /fechar/i }))
    fireEvent.click(screen.getByRole("tab", { name: /plano de estudo/i }))

    await waitFor(() => {
      expect(screen.getByText(/trocas de acordes · 10 min \(72 bpm\)/i)).toBeTruthy()
      expect(screen.getByText(/0 de 4 atividades concluídas/i)).toBeTruthy()
    })

    fireEvent.click(screen.getByRole("tab", { name: /exercícios/i }))
    fireEvent.click(screen.getByRole("button", { name: /trocas de acordes/i }))
    fireEvent.click(screen.getByRole("button", { name: /praticar no metrônomo \(72 bpm\)/i }))

    await waitFor(() => {
      expect(screen.getByText(/preset carregado:/i)).toBeTruthy()
      expect(screen.getByText("72")).toBeTruthy()
    })
  })

  it("consulta notas via Kubb + Zod no Livro de teoria (modo simulado)", async () => {
    const repo = criarRepositorioMemoria()
    render(
      <ContextoPersistencia.Provider value={repo}>
        <Mochila onClose={() => {}} />
      </ContextoPersistencia.Provider>,
    )

    fireEvent.click(screen.getByRole("tab", { name: /livro de teoria/i }))
    fireEvent.click(screen.getByRole("button", { name: /consultar nota na api \(kubb\)/i }))

    await waitFor(() => {
      expect(within(screen.getByRole("region", { name: "Consulta de notas via Kubb" })).getByText("C4")).toBeTruthy()
      expect(screen.getByText(/midi 60 · 261\.63 hz/i)).toBeTruthy()
    })
  })

  it("alterna o afinador da aba Treino para o modo Cromático completo (Estúdio) via lazy", async () => {
    const repo = criarRepositorioMemoria()
    render(
      <ContextoPersistencia.Provider value={repo}>
        <Mochila onClose={() => {}} />
      </ContextoPersistencia.Provider>,
    )

    fireEvent.click(screen.getByRole("button", { name: /cromático completo \(estúdio\)/i }))
    const heading = await screen.findByRole("heading", { name: /afinador cromático/i })
    expect(heading).toBeTruthy()
  })
})

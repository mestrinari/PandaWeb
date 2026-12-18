import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import * as kubbKyClients from "../src/api/kubb-ky/clients"
import * as kubbClients from "../src/api/kubb/clients"
import * as kubbHooks from "../src/api/kubb/hooks"
import PlaygroundFinal from "../src/modulos/kubb/PlaygroundFinal"
import { INVENTARIO_ENDPOINTS, montarOpcoesEndpoint } from "../src/modulos/kubb/inventario-kubb"
import {
  CONTAGEM_POR_DOMINIO,
  ROTAS_OPENAPI,
  idClientKubb,
} from "../src/modulos/kubb/rotas-openapi"

afterEach(() => {
  cleanup()
})

describe("Kubb Lab — Inventário completo das 67 rotas (Maestro + Harmonia)", () => {
  it("deriva 67 rotas do v1.json distribuídas por domínio", () => {
    expect(ROTAS_OPENAPI).toHaveLength(67)
    expect(INVENTARIO_ENDPOINTS).toHaveLength(67)
    expect(CONTAGEM_POR_DOMINIO).toEqual({
      Catálogos: 10,
      Escalas: 16,
      Intervalos: 15,
      Notas: 19,
      "Teoria Musical": 5,
      Harmonia: 2,
    })
  })

  it("mapeia cada rota para client Fetch, client Ky e hooks React Query gerados pelo Kubb", () => {
    expect(idClientKubb("GET", "/api/v1/escalas/formas/{formaId}/gerar")).toBe(
      "getApiV1EscalasFormasFormaidGerar",
    )

    for (const rota of ROTAS_OPENAPI) {
      expect((kubbClients as Record<string, unknown>)[rota.id], `client ${rota.id}`).toBeTypeOf(
        "function",
      )
      expect((kubbKyClients as Record<string, unknown>)[rota.id], `ky ${rota.id}`).toBeTypeOf(
        "function",
      )
      const hookKey = rota.metodo === "GET" ? `${rota.id}QueryOptions` : `${rota.id}MutationOptions`
      expect((kubbHooks as Record<string, unknown>)[hookKey], `hook ${hookKey}`).toBeTypeOf(
        "function",
      )
    }
  })

  it("fornece body JSON válido para os 3 POSTs do Maestro", () => {
    for (const id of [
      "postApiV1NotasLote",
      "postApiV1IntervalosCompararLote",
      "postApiV1EscalasComparar",
    ]) {
      const ep = INVENTARIO_ENDPOINTS.find((e) => e.id === id)
      expect(ep, id).toBeTruthy()
      const opcoes = montarOpcoesEndpoint(ep!, {})
      expect(opcoes.body, id).toBeTypeOf("object")
      expect(opcoes.body).not.toBeNull()
    }
  })

  it("filtra a lista de endpoints por domínio na interface do Playground Final", () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <PlaygroundFinal
          baseURL="https://localhost:7174"
          onChangeBaseURL={() => {}}
        />
      </QueryClientProvider>,
    )

    expect(screen.getByRole("button", { name: /^todos \(67\)$/i })).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: /^escalas \(16\)$/i }))

    expect(screen.getByRole("button", { name: /e12 — gerar uma forma de escala/i })).toBeTruthy()
    expect(screen.queryByRole("button", { name: /n02 — obter nota por id/i })).toBeNull()
  })
})

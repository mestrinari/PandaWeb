import { expect, it, vi } from "vitest"
import { sairDoAccess } from "../src/api/saidaAccess"

it("encerra a sessao Access com retorno explicito a Home publica", () => {
  const navegar = vi.fn()
  vi.stubGlobal("window", { location: { assign: navegar } })
  try {
    sairDoAccess()
    expect(navegar).toHaveBeenCalledOnce()
    const destino = new URL(navegar.mock.calls[0][0], "https://www.pandametaleiro.com.br")
    expect(destino.origin).toBe("https://www.pandametaleiro.com.br")
    expect(destino.pathname).toBe("/cdn-cgi/access/logout")
    expect(destino.searchParams.get("returnTo")).toBe("https://www.pandametaleiro.com.br/")
  } finally { vi.unstubAllGlobals() }
})

it("ignora destino externo ou pagina de login fornecidos na URL atual", () => {
  const navegar = vi.fn()
  vi.stubGlobal("window", { location: { assign: navegar, origin: "https://fora.invalid", pathname: "/auth/entrar", search: "?returnTo=https://fora.invalid/" } })
  try {
    sairDoAccess()
    const destino = new URL(navegar.mock.calls[0][0], "https://www.pandametaleiro.com.br")
    expect(destino.searchParams.get("returnTo")).toBe("https://www.pandametaleiro.com.br/")
    expect(destino.href).not.toContain("fora.invalid")
    expect(destino.href).not.toContain("auth/entrar")
  } finally { vi.unstubAllGlobals() }
})

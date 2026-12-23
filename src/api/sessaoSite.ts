import { AUTENTICACAO_ACCESS } from "../compartilhado/publicacaoEquipe"

export type EstadoSessaoSite = "inativo" | "verificando" | "anonimo" | "autenticado" | "indisponivel"
export const URL_ENTRADA_SITE = "/auth/entrar"
let estado: EstadoSessaoSite = "inativo"
let expiraEm = 0
let consultadoEm = 0
let geracao = 0
let flight: Promise<boolean> | undefined
let timer: ReturnType<typeof setTimeout> | undefined
const observers = new Set<() => void>()
export const estadoSessaoSite = () => estado
export function observarSessaoSite(callback: () => void) { observers.add(callback); return () => { observers.delete(callback) } }
function publicar(value: EstadoSessaoSite) { estado = value; for (const observer of observers) observer() }

export function encerrarSessaoSite() {
  geracao++
  clearTimeout(timer)
  expiraEm = 0
  consultadoEm = 0
  publicar("anonimo")
}

// O navegador recebe somente o resultado da verificacao do servidor, nunca o JWT Access.
export function consultarSessaoSite(renovar = false): Promise<boolean> {
  if (!AUTENTICACAO_ACCESS) return Promise.resolve(false)
  if (flight) return flight
  const agora = Date.now() / 1000
  if (!renovar && estado === "autenticado" && expiraEm > agora) return Promise.resolve(true)
  if (!renovar && estado === "anonimo" && agora - consultadoEm < 30) return Promise.resolve(false)
  const tentativa = geracao
  publicar("verificando")
  flight = (async () => {
    try {
      const response = await fetch("/auth/sessao", {
        headers: { Accept: "application/json" }, credentials: "same-origin",
        cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000),
      })
      if (!response.ok || !response.headers.get("Content-Type")?.includes("application/json")) throw new Error()
      const data: unknown = await response.json()
      if (!data || typeof data !== "object" || !("autenticado" in data) || typeof data.autenticado !== "boolean") throw new Error()
      if (tentativa !== geracao) return false
      clearTimeout(timer)
      consultadoEm = Date.now() / 1000
      if (!data.autenticado) { expiraEm = 0; publicar("anonimo"); return false }
      if (!("expiraEm" in data) || typeof data.expiraEm !== "number" || !Number.isSafeInteger(data.expiraEm) ||
          data.expiraEm <= consultadoEm || data.expiraEm > consultadoEm + 8 * 3600 + 5) throw new Error()
      expiraEm = data.expiraEm
      publicar("autenticado")
      timer = setTimeout(() => { expiraEm = 0; publicar("anonimo") }, Math.max(0, expiraEm * 1000 - Date.now()))
      return true
    } catch {
      if (tentativa === geracao) { clearTimeout(timer); expiraEm = 0; publicar("indisponivel") }
      throw new Error("Não foi possível verificar sua conta.")
    }
  })().finally(() => { flight = undefined })
  return flight
}

export function entrarNoSite() { window.location.assign(URL_ENTRADA_SITE) }

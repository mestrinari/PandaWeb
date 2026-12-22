import { type Auth, type User, browserLocalPersistence, setPersistence, signInWithCustomToken, signOut } from "firebase/auth"
import { consultarSessaoSite, estadoSessaoSite } from "./sessaoSite"

type Estado = "inativo" | "conectando" | "autenticado" | "indisponivel" | "saindo"
let estado: Estado = "inativo"
const observers = new Set<() => void>()
const flights = new WeakMap<Auth, Promise<void>>()
const sessions = new WeakMap<Auth, { uid: string; expires: number }>()
export const estadoSessaoAccess = () => estado
export function observarEstadoAccess(callback: () => void) { observers.add(callback); return () => { observers.delete(callback) } }
function publicar(value: Estado) { estado = value; for (const observer of observers) observer() }
export function contaAccessConfirmada(auth: Auth, user: User | null): boolean {
  const session = sessions.get(auth)
  return !!user && session?.uid === user.uid && session.expires > Date.now() / 1000
}
export function encerrarSessaoAccess(auth: Auth) { sessions.delete(auth); publicar("saindo") }

export function conectarContaAccess(auth: Auth): Promise<void> {
  if (estado === "saindo") return Promise.reject(new Error("Sessao encerrada."))
  if (contaAccessConfirmada(auth, auth.currentUser) && estadoSessaoSite() === "autenticado") return Promise.resolve()
  const flight = flights.get(auth)
  if (flight) return flight
  const task = (async () => {
    let semConta = false
    publicar("conectando")
    try {
      await auth.authStateReady()
      if (!await consultarSessaoSite()) { semConta = true; throw new Error() }
      if (estadoSessaoAccess() === "saindo") throw new Error()
      const response = await fetch("/api/v1/autenticacao/access", {
        method: "POST", headers: { Accept: "application/json" }, credentials: "same-origin",
        cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000),
      })
      if (!response.ok || !response.headers.get("Content-Type")?.includes("application/json")) throw new Error()
      const data: unknown = await response.json()
      if (!data || typeof data !== "object") throw new Error()
      const { token, uid, expiraEm } = data as Record<string, unknown>
      if (typeof token !== "string" || token.length < 1 || token.length > 16384 || typeof uid !== "string" || uid.length < 1 || uid.length > 128 ||
          typeof expiraEm !== "number" || !Number.isSafeInteger(expiraEm) || expiraEm <= Date.now() / 1000 || expiraEm > Date.now() / 1000 + 8 * 3600 + 5) throw new Error()
      if (auth.currentUser && auth.currentUser.uid !== uid) await signOut(auth)
      await setPersistence(auth, browserLocalPersistence)
      if (estadoSessaoAccess() === "saindo") throw new Error()
      const credential = await signInWithCustomToken(auth, token)
      if (credential.user.uid !== uid || estadoSessaoAccess() === "saindo") throw new Error()
      sessions.set(auth, { uid, expires: expiraEm })
      publicar("autenticado")
    } catch {
      sessions.delete(auth)
      // Nao reutilizar uma conta persistida sem conferir a identidade atual do Access.
      try { await signOut(auth) } catch { /* O transporte e a UI continuam sem sessao. */ }
      if (estadoSessaoAccess() !== "saindo") publicar(semConta ? "inativo" : "indisponivel")
      throw new Error("Nao foi possivel conectar sua conta ao servico de estudos.")
    }
  })().finally(() => { flights.delete(auth) })
  flights.set(auth, task)
  return task
}

export async function revalidarContaDivergente(response: Response, auth: Auth) {
  if (response.status !== 403 || !response.headers.get("Content-Type")?.includes("application/json")) return
  try {
    const data = await response.clone().json()
    if (data?.codigo !== "SESSAO_DIVERGENTE") return
    sessions.delete(auth)
    publicar("conectando")
    await conectarContaAccess(auth)
  } catch { /* A resposta original continua sendo recusada, sem repetir a operacao. */ }
}

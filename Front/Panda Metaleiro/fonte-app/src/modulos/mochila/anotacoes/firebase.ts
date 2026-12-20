import {
  GoogleAuthProvider,
  type User,
  browserLocalPersistence,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signOut,
} from "firebase/auth"

import { config, firebaseConfigurado, obterAuthAnotacoes } from "../../../api/firebaseAuth"
import { obterUrlMaestroSalva } from "../../../api/maestro/cliente"
import { definirContaSincronizacao } from "../sincronizacao/transporte"
import type { SessaoAnotacoes } from "./contratos"

export { firebaseConfigurado, obterAuthAnotacoes } from "../../../api/firebaseAuth"

export function sessaoDoUsuario(user: User): SessaoAnotacoes {
  const ambiente = obterUrlMaestroSalva()
  const url = new URL(ambiente)
  if (
    url.protocol !== "https:" &&
    !(url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
  )
    throw new Error("A API das anotações exige HTTPS.")
  return {
    uid: user.uid,
    projeto: config.projectId!,
    ambiente,
    obterToken: async (renovar) => {
      const auth = obterAuthAnotacoes()
      await auth.authStateReady()
      const conferir = () => {
        if (auth.currentUser?.uid !== user.uid)
          throw new DOMException("Conta suspensa", "AbortError")
      }
      conferir()
      const token = await user.getIdToken(renovar)
      conferir()
      return token
    },
  }
}
export const observarLoginAnotacoes = (callback: (sessao: SessaoAnotacoes | null) => void) => {
  const atualizar = (user: User | null) => {
    const s = user ? sessaoDoUsuario(user) : null
    definirContaSincronizacao(s)
    callback(s)
  }
  const cancelar = onAuthStateChanged(obterAuthAnotacoes(), atualizar)
  const configurar = () => atualizar(obterAuthAnotacoes().currentUser)
  window.addEventListener("maestro-api-config", configurar)
  return () => {
    cancelar()
    window.removeEventListener("maestro-api-config", configurar)
  }
}
export async function entrarAnotacoes() {
  const auth = obterAuthAnotacoes()
  await setPersistence(auth, browserLocalPersistence)
  await signInWithPopup(auth, new GoogleAuthProvider())
}
export const sairAnotacoes = () => {
  definirContaSincronizacao(null)
  return signOut(obterAuthAnotacoes())
}

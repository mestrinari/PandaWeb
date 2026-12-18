import { obterTokenApi } from "../../../api/autenticacao"
import { obterUrlMaestroSalva } from "../../../api/maestro/cliente"
import { config, firebaseConfigurado, obterAuthAnotacoes } from "../../../api/firebaseAuth"
export { firebaseConfigurado, obterAuthAnotacoes } from "../../../api/firebaseAuth"
import {
  GoogleAuthProvider,
  type User,
  browserLocalPersistence,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signOut,
} from "firebase/auth"

import { definirContaSincronizacao } from "../sincronizacao/transporte"
import type { SessaoAnotacoes } from "./contratos"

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
    obterToken: async (renovar) => await obterTokenApi(renovar) || await user.getIdToken(renovar),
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

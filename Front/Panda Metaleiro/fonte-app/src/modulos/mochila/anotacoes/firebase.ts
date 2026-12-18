import { definirProvedorTokenApi, obterTokenApi } from "../../../api/autenticacao"
import { obterUrlMaestroSalva } from "../../../api/maestro/cliente"
import { getApp, getApps, initializeApp } from "firebase/app"
import {
  GoogleAuthProvider,
  type User,
  browserLocalPersistence,
  getAuth,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signOut,
} from "firebase/auth"

import { definirContaSincronizacao } from "../sincronizacao/transporte"
import type { SessaoAnotacoes } from "./contratos"

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}
export const firebaseConfigurado = Object.values(config).every(
  (value) => typeof value === "string" && value.length > 0,
)
export function obterAuthAnotacoes() {
  if (!firebaseConfigurado) throw new Error("Login das anotações indisponível neste ambiente.")
  return getAuth(
    getApps().some((app) => app.name === "maestro-anotacoes")
      ? getApp("maestro-anotacoes")
      : initializeApp(config, "maestro-anotacoes"),
  )
}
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
definirProvedorTokenApi(async (renovar) => firebaseConfigurado ? obterAuthAnotacoes().currentUser?.getIdToken(renovar) : undefined)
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

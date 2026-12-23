import {
  type User,
  onAuthStateChanged,
  signOut,
} from "firebase/auth"

import { config, firebaseConfigurado as sdkConfigurado, obterAuthAnotacoes } from "../../../api/firebaseAuth"
import { sessaoLogin } from "../../../api/sessaoLogin"
import { definirTokenApi } from "../../../api/autenticacao"
import { obterUrlMaestroSalva } from "../../../api/maestro/cliente"
import { definirContaSincronizacao } from "../sincronizacao/transporte"
import type { SessaoAnotacoes } from "./contratos"
import { AUTENTICACAO_ACCESS } from "../../../compartilhado/publicacaoEquipe"
import { sairDoAccess } from "../../../api/saidaAccess"
import { consultarSessaoSite, encerrarSessaoSite, entrarNoSite, estadoSessaoSite, observarSessaoSite } from "../../../api/sessaoSite"

export { obterAuthAnotacoes } from "../../../api/firebaseAuth"
export const firebaseConfigurado = !AUTENTICACAO_ACCESS || sdkConfigurado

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
        const atual = auth.currentUser
        if (!atual || atual.uid !== user.uid)
          throw new DOMException("Conta suspensa", "AbortError")
        return atual
      }
      conferir()
      if (AUTENTICACAO_ACCESS) {
        const { conectarContaAccess } = await import("../../../api/sessaoAccess")
        await conectarContaAccess(auth)
        conferir()
      }
      const token = await conferir().getIdToken(renovar)
      conferir()
      return token
    },
  }
}
export const observarLoginAnotacoes = (callback: (sessao: SessaoAnotacoes | null) => void) => {
  if (!AUTENTICACAO_ACCESS) {
    const atualizarApi = () => {
      const conta = sessaoLogin.obterConta()
      const sessao: SessaoAnotacoes | null = conta ? {
        uid: conta.uid, projeto: conta.projeto, ambiente: conta.ambiente,
        obterToken: async (renovar) => {
          const token = await sessaoLogin.obterToken(conta, renovar)
          if (!token) throw new Error("Entre novamente para usar seus estudos pessoais.")
          return token
        },
      } : null
      definirContaSincronizacao(sessao)
      callback(sessao)
    }
    const cancelar = sessaoLogin.observar(atualizarApi)
    atualizarApi()
    return cancelar
  }
  const auth = obterAuthAnotacoes()
  let cancelado = false
  let cancelarAccess = () => {}
  let cancelarSite = () => {}
  let confirmado: (user: User | null) => boolean = () => !AUTENTICACAO_ACCESS
  const atualizar = (user: User | null) => {
    if (cancelado || user && !confirmado(user)) return
    const s = user ? sessaoDoUsuario(user) : null
    definirContaSincronizacao(s)
    callback(s)
  }
  const cancelar = onAuthStateChanged(auth, atualizar)
  if (AUTENTICACAO_ACCESS) {
    definirContaSincronizacao(null)
    callback(null)
    void import("../../../api/sessaoAccess").then(async (sso) => {
      if (cancelado) return
      confirmado = (user) => sso.contaAccessConfirmada(auth, user)
      cancelarAccess = sso.observarEstadoAccess(() => atualizar(confirmado(auth.currentUser) ? auth.currentUser : null))
      cancelarSite = observarSessaoSite(() => {
        if (estadoSessaoSite() !== "autenticado") atualizar(null)
      })
      await sso.conectarContaAccess(auth)
      atualizar(auth.currentUser)
    }).catch(() => atualizar(null))
  }
  const configurar = () => atualizar(obterAuthAnotacoes().currentUser)
  window.addEventListener("maestro-api-config", configurar)
  return () => {
    cancelado = true
    cancelarAccess()
    cancelarSite()
    cancelar()
    window.removeEventListener("maestro-api-config", configurar)
  }
}
export async function entrarAnotacoes(email?: string, senha?: string) {
  if (AUTENTICACAO_ACCESS) {
    if (!await consultarSessaoSite()) { entrarNoSite(); return }
    const { conectarContaAccess } = await import("../../../api/sessaoAccess")
    return conectarContaAccess(obterAuthAnotacoes())
  }
  if (!email || !senha) throw new Error("Informe o e-mail e a senha para entrar na conta.")
  definirTokenApi("")
  await sessaoLogin.entrar(email, senha)
}
export const sairAnotacoes = async () => {
  if (AUTENTICACAO_ACCESS) {
    encerrarSessaoSite()
    try {
      definirContaSincronizacao(null)
      if (firebaseConfigurado) {
        const { encerrarSessaoAccess } = await import("../../../api/sessaoAccess")
        const auth = obterAuthAnotacoes()
        encerrarSessaoAccess(auth)
        await signOut(auth)
      }
    } catch {
      // Uma falha local no Firebase nao pode impedir o encerramento do Access.
    } finally { sairDoAccess() }
    return
  }
  definirTokenApi("")
  sessaoLogin.sair()
  definirContaSincronizacao(null)
}

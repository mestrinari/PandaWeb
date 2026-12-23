import { AUTENTICACAO_ACCESS } from "../compartilhado/publicacaoEquipe"
import { sessaoLogin } from "./sessaoLogin"

let tokenManual = ""

export function definirTokenApi(token: string) {
  if (AUTENTICACAO_ACCESS && token.trim()) throw new Error("Use o login Google neste ambiente.")
  tokenManual = token.trim().replace(/^Bearer\s+/i, "")
}

export async function obterTokenApi(renovar = false): Promise<string | undefined> {
  if (!AUTENTICACAO_ACCESS) return (await sessaoLogin.obterToken(undefined, renovar)) || tokenManual || undefined
  const { firebaseConfigurado, obterAuthAnotacoes } = await import("./firebaseAuth")
  if (!firebaseConfigurado) {
    if (AUTENTICACAO_ACCESS) throw new Error("Não foi possível conectar sua conta ao serviço de estudos.")
    return undefined
  }
  const auth = obterAuthAnotacoes()
  // A restauracao da sessao persistida e assincrona.
  await auth.authStateReady()
  if (AUTENTICACAO_ACCESS) {
    const { conectarContaAccess } = await import("./sessaoAccess")
    await conectarContaAccess(auth)
  }
  const usuario = auth.currentUser
  if (!usuario) {
    if (AUTENTICACAO_ACCESS) throw new Error("Entre na conta para usar este recurso.")
    return undefined
  }
  const token = await usuario.getIdToken(renovar)
  if (AUTENTICACAO_ACCESS && auth.currentUser !== usuario) throw new DOMException("Conta suspensa", "AbortError")
  return token
}

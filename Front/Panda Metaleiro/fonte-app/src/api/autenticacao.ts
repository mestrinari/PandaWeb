import { PUBLICACAO_EQUIPE } from "../compartilhado/publicacaoEquipe"

let tokenManual = ""

export function definirTokenApi(token: string) {
  if (PUBLICACAO_EQUIPE && token.trim()) throw new Error("Use o login Google neste ambiente.")
  tokenManual = token.trim().replace(/^Bearer\s+/i, "")
}

export async function obterTokenApi(renovar = false): Promise<string | undefined> {
  if (tokenManual && !PUBLICACAO_EQUIPE) return tokenManual
  const { firebaseConfigurado, obterAuthAnotacoes } = await import("./firebaseAuth")
  if (!firebaseConfigurado) return undefined
  const auth = obterAuthAnotacoes()
  // A restaura??o da sess?o persistida ? ass?ncrona; currentUser pode ser null at? terminar.
  await auth.authStateReady()
  if (PUBLICACAO_EQUIPE) {
    const { conectarContaAccess } = await import("./sessaoAccess")
    await conectarContaAccess(auth)
  }
  return auth.currentUser?.getIdToken(renovar)
}

let tokenManual = ""

export function definirTokenApi(token: string) {
  tokenManual = token.trim().replace(/^Bearer\s+/i, "")
}

export async function obterTokenApi(renovar = false): Promise<string | undefined> {
  if (tokenManual) return tokenManual
  const { firebaseConfigurado, obterAuthAnotacoes } = await import("./firebaseAuth")
  if (!firebaseConfigurado) return undefined
  const auth = obterAuthAnotacoes()
  // A restaura??o da sess?o persistida ? ass?ncrona; currentUser pode ser null at? terminar.
  await auth.authStateReady()
  return auth.currentUser?.getIdToken(renovar)
}

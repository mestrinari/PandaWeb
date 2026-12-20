export function validarAmbientePublicacao(env: Record<string, string | undefined>) {
  if (env.VITE_PUBLICACAO_EQUIPE !== "true" || env.VITE_API_URL !== "/api")
    throw new Error("Publicacao exige VITE_PUBLICACAO_EQUIPE=true e VITE_API_URL=/api.")
  if (!env.VITE_FIREBASE_PROJECT_ID?.trim())
    throw new Error("VITE_FIREBASE_PROJECT_ID ausente. Use a configuracao publica versionada em .env.cloudflare.")
  if (env.VITE_FIREBASE_PROJECT_ID !== "panda-5854e")
    throw new Error("VITE_FIREBASE_PROJECT_ID deve ser panda-5854e. Verifique sobrescritas no ambiente Preview/Production do Pages.")
  for (const key of ["VITE_FIREBASE_API_KEY", "VITE_FIREBASE_APP_ID", "VITE_FIREBASE_AUTH_DOMAIN"]) {
    const value = env[key]?.trim()
    if (!value || /^(?:<|preencher|substituir)/i.test(value))
      throw new Error(`Configuracao publica Firebase obrigatoria: ${key}.`)
  }
  if (env.VITE_FIREBASE_AUTH_DOMAIN !== "panda-5854e.firebaseapp.com")
    throw new Error("Dominio Firebase da publicacao inesperado.")
  if (Object.values(env).some((value) => value && /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|"type"\s*:\s*"service_account"/.test(value)))
    throw new Error("Credencial administrativa nao pode integrar variaveis publicas do build.")
}

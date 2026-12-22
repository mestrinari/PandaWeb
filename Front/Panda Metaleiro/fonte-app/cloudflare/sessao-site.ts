import { type AccessVerifier, allowedEmails, type CloudflareEnv } from "./security"

// Um caminho publico nao recebe necessariamente o header injetado pelo Access.
// O cookie e lido somente no servidor e passa pela mesma verificacao criptografica.
export function assercaoDoSite(request: Request): string | undefined {
  const header = request.headers.get("CF-Access-Jwt-Assertion")
  if (header !== null) return header.length > 0 && header.length <= 16384 ? header : undefined
  const cookies = (request.headers.get("Cookie") || "").split(";").map((cookie) => cookie.trim())
    .filter((cookie) => cookie.startsWith("CF_Authorization="))
  if (cookies.length !== 1) return undefined
  const value = cookies[0].slice("CF_Authorization=".length)
  return value.length > 0 && value.length <= 16384 ? value : undefined
}

export async function verificarMembro(request: Request, env: CloudflareEnv, verifier: AccessVerifier) {
  const emails = allowedEmails(env.ACCESS_TEAM_EMAILS)
  if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_APP_AUD) throw new Error("ACCESS_CONFIGURATION")
  const assertion = assercaoDoSite(request)
  if (!assertion) return undefined
  try {
    const identity = await verifier(assertion, env)
    if (typeof identity.email !== "string" || !emails.includes(identity.email.toLowerCase())) return undefined
    return { assertion, identity }
  } catch { return undefined }
}

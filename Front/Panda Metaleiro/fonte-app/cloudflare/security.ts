import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose"

export interface CloudflareEnv {
  ASSETS: { fetch(request: Request): Promise<Response> }
  PUBLIC_HOST: string
  API_ORIGIN: string
  ACCESS_TEAM_DOMAIN: string
  ACCESS_APP_AUD: string
  ACCESS_TEAM_EMAILS: string
  ORIGIN_ACCESS_CLIENT_ID: string
  ORIGIN_ACCESS_CLIENT_SECRET: string
}

const keySets = new Map<string, ReturnType<typeof createRemoteJWKSet>>()
export type AccessVerifier = (token: string, env: CloudflareEnv) => Promise<JWTPayload>

export const verifyAccess: AccessVerifier = async (token, env) => {
  const issuer = env.ACCESS_TEAM_DOMAIN?.replace(/\/$/, "")
  if (!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer || "") || !env.ACCESS_APP_AUD) {
    throw new Error("ACCESS_CONFIGURATION")
  }
  let keys = keySets.get(issuer)
  if (!keys) {
    keys = createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`))
    keySets.set(issuer, keys)
  }
  const { payload } = await jwtVerify(token, keys, {
    issuer, audience: env.ACCESS_APP_AUD, algorithms: ["RS256"], maxTokenAge: "8h", clockTolerance: 5,
  })
  return payload
}

export function allowedEmails(value: string): string[] {
  const emails: unknown = JSON.parse(value)
  if (!Array.isArray(emails) || emails.length < 1 || emails.length > 3 ||
      emails.some((e) => typeof e !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))) throw new Error("TEAM_CONFIGURATION")
  const normalized = (emails as string[]).map((e) => e.toLowerCase())
  if (new Set(normalized).size !== normalized.length) throw new Error("TEAM_CONFIGURATION")
  return normalized
}

export function privateResponse(response: Response): Response {
  const headers = new Headers(response.headers)
  headers.set("Cache-Control", "private, no-store")
  headers.set("CDN-Cache-Control", "no-store")
  headers.set("Cloudflare-CDN-Cache-Control", "no-store")
  headers.set("X-Content-Type-Options", "nosniff")
  headers.set("Strict-Transport-Security", "max-age=31536000")
  headers.set("X-Frame-Options", "DENY")
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin")
  headers.set("Cross-Origin-Opener-Policy", "same-origin-allow-popups")
  headers.set("Content-Security-Policy", "base-uri 'self'; object-src 'none'; frame-ancestors 'none'")
  headers.set("Vary", "Cookie, Authorization")
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
}

export function apiError(status: number, code: string, message: string): Response {
  return privateResponse(Response.json({ status, codigo: code, mensagem: message }, { status }))
}

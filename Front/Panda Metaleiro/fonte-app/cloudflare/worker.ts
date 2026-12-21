import { proxyApi } from "./proxy"
import { allowedEmails, apiError, privateResponse, verifyAccess, type AccessVerifier, type CloudflareEnv } from "./security"

// Injetar dependencias permite testes; o handler publicado sempre usa o verificador real.
export function createPagesHandler(verifier: AccessVerifier = verifyAccess, upstream: typeof fetch = fetch) {
  return async (request: Request, env: CloudflareEnv): Promise<Response> => {
    const url = new URL(request.url)
    if (url.hostname === "pandametaleiro.com.br") {
      url.hostname = "www.pandametaleiro.com.br"; url.protocol = "https:"; url.port = ""
      return privateResponse(new Response(null, { status: 308, headers: { Location: url.href } }))
    }
    if (env.PUBLIC_HOST !== "www.pandametaleiro.com.br" || url.hostname !== env.PUBLIC_HOST || url.port) {
      return apiError(404, "NAO_ENCONTRADO", "Recurso nao encontrado.")
    }
    if (url.protocol !== "https:") {
      url.protocol = "https:"
      return privateResponse(new Response(null, { status: 308, headers: { Location: url.href } }))
    }
    let emails: string[]
    try {
      emails = allowedEmails(env.ACCESS_TEAM_EMAILS)
      if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_APP_AUD) throw new Error()
    } catch { return apiError(503, "INDISPONIVEL", "Aplicacao temporariamente indisponivel.") }
    const assertion = request.headers.get("CF-Access-Jwt-Assertion")
    if (!assertion || assertion.length > 16384) return apiError(403, "ACESSO_NEGADO", "Acesso restrito a equipe.")
    try {
      const identity = await verifier(assertion, env)
      if (typeof identity.email !== "string" || !emails.includes(identity.email.toLowerCase())) throw new Error()
    } catch { return apiError(403, "ACESSO_NEGADO", "Acesso restrito a equipe.") }
    const origin = request.headers.get("Origin")
    if (origin && origin !== url.origin) return apiError(403, "ORIGEM_NEGADA", "Origem nao autorizada.")
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) return proxyApi(request, env, upstream, assertion)
    if (request.method !== "GET" && request.method !== "HEAD") return apiError(405, "METODO_NAO_PERMITIDO", "Metodo nao permitido.")
    if (/^\/(?:\.git|\.env[^/]*|\.wrangler|_worker\.js|_routes\.json|functions|firebase-functions|cloudflare|node_modules)(?:\/|$)/i.test(url.pathname)) return apiError(404, "NAO_ENCONTRADO", "Recurso nao encontrado.")
    return privateResponse(await env.ASSETS.fetch(request))
  }
}

export default { fetch: createPagesHandler() }

import { proxyApi } from "./proxy"
import { apiError, privateResponse, verifyAccess, type AccessVerifier, type CloudflareEnv } from "./security"
import { verificarMembro } from "./sessao-site"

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
    const origin = request.headers.get("Origin")
    if (origin && origin !== url.origin) return apiError(403, "ORIGEM_NEGADA", "Origem nao autorizada.")
    const api = url.pathname === "/api" || url.pathname.startsWith("/api/")
    const sessao = url.pathname === "/auth/sessao"
    const entrar = url.pathname === "/auth/entrar"
    if ((sessao || entrar) && request.method !== "GET") return apiError(405, "METODO_NAO_PERMITIDO", "Metodo nao permitido.")
    if (api || sessao || entrar) {
      let membro: Awaited<ReturnType<typeof verificarMembro>>
      try { membro = await verificarMembro(request, env, verifier) }
      catch { return apiError(503, "INDISPONIVEL", "Aplicacao temporariamente indisponivel.") }
      if (sessao) {
        const agora = Math.floor(Date.now() / 1000)
        const expiraEm = Math.min(Number(membro?.identity.exp), Number(membro?.identity.iat) + 8 * 3600)
        const autenticado = !!membro && Number.isSafeInteger(expiraEm) && expiraEm > agora
        return privateResponse(Response.json(autenticado ? { autenticado, expiraEm } : { autenticado: false }))
      }
      if (!membro) return apiError(403, "ACESSO_NEGADO", "Acesso restrito a equipe.")
      if (entrar) return privateResponse(new Response(null, { status: 303, headers: { Location: "https://www.pandametaleiro.com.br/" } }))
      return proxyApi(request, env, upstream, membro.assertion)
    }
    if (request.method !== "GET" && request.method !== "HEAD") return apiError(405, "METODO_NAO_PERMITIDO", "Metodo nao permitido.")
    if (/^\/(?:\.git|\.env[^/]*|\.wrangler|_worker\.js|_routes\.json|functions|firebase-functions|cloudflare|node_modules)(?:\/|$)/i.test(url.pathname)) return apiError(404, "NAO_ENCONTRADO", "Recurso nao encontrado.")
    return privateResponse(await env.ASSETS.fetch(request))
  }
}

export default { fetch: createPagesHandler() }

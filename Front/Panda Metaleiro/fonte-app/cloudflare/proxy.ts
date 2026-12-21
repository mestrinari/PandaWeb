import routes from "./rotas-permitidas.json"
import { apiError, privateResponse, type CloudflareEnv } from "./security"

const MAX_BYTES = 1024 * 1024
const routeRules = Object.entries(routes).map(([path, methods]) => ({
  pattern: new RegExp(`^${path.split(/(\{[^}]+\})/).map((s) => s.startsWith("{") ? "[^/]+" : s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("")}/?$`),
  methods,
}))
const requestHeaders = ["accept", "content-type", "authorization", "if-match", "if-none-match", "idempotency-key"]
const responseHeaders = ["content-type", "etag", "retry-after", "deprecation", "x-correlation-id", "www-authenticate"]

export async function proxyApi(request: Request, env: CloudflareEnv, upstream: typeof fetch = fetch, accessAssertion?: string): Promise<Response> {
  const url = new URL(request.url)
  if (/%(?:2f|5c|25)|\\|;|\/\//i.test(url.pathname)) return apiError(400, "CAMINHO_INVALIDO", "Caminho invalido.")
  const rule = routeRules.find((r) => r.pattern.test(url.pathname))
  if (!rule) return apiError(404, "NAO_ENCONTRADO", "Recurso nao encontrado.")
  if (!rule.methods.includes(request.method.toLowerCase() as never) && !(request.method === "HEAD" && rule.methods.includes("get" as never))) {
    return apiError(405, "METODO_NAO_PERMITIDO", "Metodo nao permitido.")
  }
  const iniciarSessao = url.pathname === "/api/v1/autenticacao/access" && request.method === "POST"
  if (!accessAssertion) return apiError(401, "NAO_AUTENTICADO", "Sessao do site ausente ou expirada.")
  if (!iniciarSessao && (!/^Bearer [A-Za-z0-9._-]+$/.test(request.headers.get("Authorization") || "") ||
      (request.headers.get("Authorization")?.length || 0) > 16400)) return apiError(401, "NAO_AUTENTICADO", "Entre com o Google.")
  if (!env.ORIGIN_ACCESS_CLIENT_ID || !env.ORIGIN_ACCESS_CLIENT_SECRET) return apiError(503, "INDISPONIVEL", "Servico temporariamente indisponivel.")
  let origin: URL
  try {
    origin = new URL(env.API_ORIGIN)
    if (origin.protocol !== "https:" || !origin.hostname.endsWith(".pandametaleiro.com.br") || origin.username || origin.password ||
        origin.pathname !== "/" || origin.search || origin.hash || (origin.port && origin.port !== "443") || origin.hostname === env.PUBLIC_HOST) throw new Error()
  } catch { return apiError(503, "INDISPONIVEL", "Servico temporariamente indisponivel.") }
  const headers = new Headers()
  for (const name of requestHeaders) {
    if (iniciarSessao && name === "authorization") continue
    const value = request.headers.get(name)
    if (value !== null) headers.set(name, value)
  }
  headers.set("CF-Access-Client-Id", env.ORIGIN_ACCESS_CLIENT_ID)
  headers.set("CF-Access-Client-Secret", env.ORIGIN_ACCESS_CLIENT_SECRET)
  headers.set("X-Panda-Access-Assertion", accessAssertion)
  let body: ArrayBuffer | undefined
  if (!["GET", "HEAD"].includes(request.method)) {
    const declared = request.headers.get("Content-Length")
    if (declared && (!/^\d+$/.test(declared) || Number(declared) > MAX_BYTES)) return apiError(413, "CONTEUDO_MUITO_GRANDE", "Limite de 1 MiB por requisicao.")
    const reader = request.body?.getReader()
    if (reader) {
      const chunks: Uint8Array[] = []
      let size = 0
      try {
        while (true) {
          const part = await reader.read()
          if (part.done) break
          size += part.value.byteLength
          if (size > MAX_BYTES) { await reader.cancel(); return apiError(413, "CONTEUDO_MUITO_GRANDE", "Limite de 1 MiB por requisicao.") }
          chunks.push(part.value)
        }
      } finally { reader.releaseLock() }
      const joined = new Uint8Array(size)
      let offset = 0
      for (const chunk of chunks) { joined.set(chunk, offset); offset += chunk.byteLength }
      body = joined.buffer
    }
  }
  const destination = new URL(url.pathname + url.search, origin)
  try {
    const response = await upstream(destination, { method: request.method, headers, body, redirect: "manual", signal: AbortSignal.timeout(20000), cache: "no-store" })
    if (response.status >= 300 && response.status < 400 && response.status !== 304) {
      await response.body?.cancel()
      return apiError(502, "RESPOSTA_INVALIDA", "Nao foi possivel concluir a solicitacao.")
    }
    if (response.headers.get("Content-Type")?.includes("text/html")) {
      await response.body?.cancel()
      return apiError(response.status === 401 || response.status === 403 ? 403 : 502, "ORIGEM_INDISPONIVEL", "Nao foi possivel acessar a API.")
    }
    const outgoing = new Headers()
    for (const name of responseHeaders) {
      const value = response.headers.get(name)
      if (value !== null) outgoing.set(name, value)
    }
    const location = response.headers.get("Location")
    if (location) {
      const target = new URL(location, origin)
      if (target.origin !== origin.origin || !target.pathname.startsWith("/api/")) {
        await response.body?.cancel()
        return apiError(502, "RESPOSTA_INVALIDA", "Referencia de recurso invalida.")
      }
      outgoing.set("Location", new URL(target.pathname + target.search, url.origin).href)
    }
    return privateResponse(new Response(request.method === "HEAD" ? null : response.body, { status: response.status, headers: outgoing }))
  } catch { return apiError(503, "INDISPONIVEL", "API indisponivel. Seu rascunho permanece neste dispositivo.") }
}

import { afterEach, describe, expect, it, vi } from "vitest"
import { exportJWK, generateKeyPair, SignJWT } from "jose"
import { createPagesHandler } from "./worker"
import { verifyAccess, type CloudflareEnv } from "./security"

const emails = ["a@example.test", "b@example.test"]
function env(): CloudflareEnv {
  return {
    PUBLIC_HOST: "www.pandametaleiro.com.br", API_ORIGIN: "https://sai-fora-mane.pandametaleiro.com.br",
    ACCESS_TEAM_DOMAIN: "https://fixture-team.cloudflareaccess.com", ACCESS_APP_AUD: "fixture-audience",
    ACCESS_TEAM_EMAILS: JSON.stringify(emails), ORIGIN_ACCESS_CLIENT_ID: "fixture-service-id",
    ORIGIN_ACCESS_CLIENT_SECRET: "fixture-service-secret",
    ASSETS: { fetch: vi.fn(async () => new Response("private interface")) },
  }
}
function req(path = "/", options: RequestInit = {}): Request {
  const headers = new Headers({ "CF-Access-Jwt-Assertion": "fixture-assertion", Authorization: "Bearer fixture.user.token" })
  new Headers(options.headers).forEach((v, k) => headers.set(k, v))
  return new Request("https://www.pandametaleiro.com.br" + path, { ...options, headers })
}
const member = async () => ({ email: emails[0] })
afterEach(() => vi.unstubAllGlobals())

describe("fronteira Pages", () => {
  it.each(emails)("permite somente o membro explicito %s", async (email) => {
    const e = env(); const response = await createPagesHandler(async () => ({ email }))(req(), e)
    expect(response.status).toBe(200)
    expect(response.headers.get("Cache-Control")).toBe("private, no-store")
  })
  it("nega terceiro usuario antes de entregar interface ou executar proxy", async () => {
    const e = env(); const upstream = vi.fn()
    const response = await createPagesHandler(async () => ({ email: "fora@example.test" }), upstream)(req("/api/v1/notas"), e)
    expect(response.status).toBe(403); expect(e.ASSETS.fetch).not.toHaveBeenCalled(); expect(upstream).not.toHaveBeenCalled()
  })
  it("nega assercao ausente ou invalida", async () => {
    const e = env(); const request = req("/api/v1/notas"); request.headers.delete("CF-Access-Jwt-Assertion")
    expect((await createPagesHandler(member)(request, e)).status).toBe(403)
    expect((await createPagesHandler(async () => { throw new Error("invalid") })(req("/api/v1/notas"), e)).status).toBe(403)
    expect(e.ASSETS.fetch).not.toHaveBeenCalled()
  })
  it.each(["panda.pages.dev", "preview.panda.pages.dev", "antigo.pandametaleiro.com.br"])("nega host alternativo %s", async (host) => {
    const e = env(); const response = await createPagesHandler(member)(new Request(`https://${host}/api/v1/notas`), e)
    expect(response.status).toBe(404); expect(e.ASSETS.fetch).not.toHaveBeenCalled()
  })
  it("redireciona a raiz para www sem entregar interface", async () => {
    const e = env(); const response = await createPagesHandler(member)(new Request("https://pandametaleiro.com.br/maestro/exercicios"), e)
    expect(response.status).toBe(308)
    expect(response.headers.get("Location")).toBe("https://www.pandametaleiro.com.br/maestro/exercicios")
    expect(e.ASSETS.fetch).not.toHaveBeenCalled()
  })
  it("falha fechado sem secrets de Access", async () => {
    const e = env(); e.ACCESS_TEAM_EMAILS = ""
    expect((await createPagesHandler(member)(req("/api/v1/notas"), e)).status).toBe(503)
    expect(e.ASSETS.fetch).not.toHaveBeenCalled()
  })
  it("nega outra origem e arquivos operacionais", async () => {
    const handler = createPagesHandler(member)
    expect((await handler(req("/", { headers: { Origin: "https://outro.invalid" } }), env())).status).toBe(403)
    expect((await handler(req("/_worker.js"), env())).status).toBe(404)
    expect((await handler(req("/.git/config"), env())).status).toBe(404)
  })
})

describe("navegacao publica e sessao opcional", () => {
  const claims = () => ({ email: emails[0], iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600 })
  it.each(["/", "/maestro/exercicios", "/assets/app.js"])("entrega a interface sem login em %s sem chamar API ou verificador", async (path) => {
    const e = env(), verifier = vi.fn(), upstream = vi.fn()
    const response = await createPagesHandler(verifier, upstream)(new Request(`https://${e.PUBLIC_HOST}${path}`), e)
    expect(response.status).toBe(200); expect(e.ASSETS.fetch).toHaveBeenCalledOnce()
    expect(verifier).not.toHaveBeenCalled(); expect(upstream).not.toHaveBeenCalled()
  })
  it("informa anonimato sem expor cookies, claims ou credenciais e sem consultar a origem", async () => {
    const verifier = vi.fn(), upstream = vi.fn(), e = env()
    const response = await createPagesHandler(verifier, upstream)(new Request(`https://${e.PUBLIC_HOST}/auth/sessao`), e)
    expect(await response.json()).toEqual({ autenticado: false })
    expect(response.headers.get("Cache-Control")).toBe("private, no-store")
    expect(verifier).not.toHaveBeenCalled(); expect(upstream).not.toHaveBeenCalled()
  })
  it("reconhece cookie somente apos verifica-lo e devolve apenas estado e validade", async () => {
    const verifier = vi.fn(async () => claims()), upstream = vi.fn(), e = env()
    const request = new Request(`https://${e.PUBLIC_HOST}/auth/sessao`, { headers: { Cookie: "outro=1; CF_Authorization=fixture-signed-cookie" } })
    const response = await createPagesHandler(verifier, upstream)(request, e)
    expect(verifier).toHaveBeenCalledWith("fixture-signed-cookie", e)
    expect(await response.json()).toEqual({ autenticado: true, expiraEm: claims().exp })
    expect(upstream).not.toHaveBeenCalled(); expect(e.ASSETS.fetch).not.toHaveBeenCalled()
  })
  it.each(["invalido", "terceiro", "expirado", "sem-validade"])("nao libera equipe com cookie %s", async (tipo) => {
    const verifier = async () => {
      if (tipo === "invalido") throw new Error()
      return { ...claims(), ...(tipo === "terceiro" ? { email: "fora@example.test" } : {}),
        ...(tipo === "expirado" ? { exp: 1 } : {}), ...(tipo === "sem-validade" ? { exp: undefined } : {}) }
    }
    const request = req("/auth/sessao"); request.headers.delete("CF-Access-Jwt-Assertion"); request.headers.set("Cookie", "CF_Authorization=fixture")
    const response = await createPagesHandler(verifier)(request, env())
    expect(await response.json()).toEqual({ autenticado: false })
  })
  it("rejeita cookies duplicados e headers longos sem confiar no conteudo", async () => {
    const e = env(), verifier = vi.fn(), handler = createPagesHandler(verifier)
    const entradas: Record<string, string>[] = [{ Cookie: "CF_Authorization=a; CF_Authorization=b" }, { "CF-Access-Jwt-Assertion": "a".repeat(16385) }]
    for (const headers of entradas) {
      const response = await handler(new Request(`https://${e.PUBLIC_HOST}/auth/sessao`, { headers }), e)
      expect(await response.json()).toEqual({ autenticado: false })
    }
    expect(verifier).not.toHaveBeenCalled()
  })
  it("o retorno do login e fixo e exige membro validado", async () => {
    const handler = createPagesHandler(member)
    const response = await handler(req("/auth/entrar?retorno=https://fora.invalid"), env())
    expect(response.status).toBe(303); expect(response.headers.get("Location")).toBe("https://www.pandametaleiro.com.br/")
    expect((await createPagesHandler(async () => ({ email: "fora@example.test" }))(req("/auth/entrar"), env())).status).toBe(403)
    expect((await handler(req("/auth/sessao", { method: "POST" }), env())).status).toBe(405)
  })
})

describe("proxy da API", () => {
  it("inicia sessao somente por POST autorizado pelo Access sem confiar na conta enviada pelo cliente", async () => {
    const e = env()
    const upstream = vi.fn(async () => Response.json({ token: "fixture-custom-token", uid: "uid-existente", expiraEm: 123 }))
    const request = req("/api/v1/autenticacao/access", { method: "POST", headers: { "X-Panda-Access-Assertion": "forjado" } })
    request.headers.delete("Authorization")
    const response = await createPagesHandler(member, upstream as typeof fetch)(request, e)
    expect(response.status).toBe(200)
    const init = (upstream.mock.calls[0] as unknown as [URL, RequestInit])[1]
    const headers = new Headers(init.headers)
    expect(headers.get("X-Panda-Access-Assertion")).toBe("fixture-assertion")
    expect(headers.has("Authorization")).toBe(false)
    expect(headers.get("CF-Access-Client-Secret")).toBe(e.ORIGIN_ACCESS_CLIENT_SECRET)
    expect(response.headers.get("Cache-Control")).toContain("no-store")
  })
  it("nao encaminha Bearer antigo na troca de sessao nem aceita GET no bootstrap", async () => {
    let sent: RequestInit | undefined
    const upstream = vi.fn(async (_url, init) => { sent = init; return Response.json({}) }) as unknown as typeof fetch
    const handler = createPagesHandler(member, upstream)
    expect((await handler(req("/api/v1/autenticacao/access", { method: "POST" }), env())).status).toBe(200)
    expect(new Headers(sent?.headers).has("Authorization")).toBe(false)
    expect((await handler(req("/api/v1/autenticacao/access"), env())).status).toBe(405)
    expect(upstream).toHaveBeenCalledTimes(1)
  })
  it("bootstrap continua exigindo Access valido e credencial da origem", async () => {
    const upstream = vi.fn()
    const request = req("/api/v1/autenticacao/access", { method: "POST" })
    request.headers.delete("CF-Access-Jwt-Assertion")
    expect((await createPagesHandler(member, upstream)(request, env())).status).toBe(403)
    expect((await createPagesHandler(async () => { throw new Error() }, upstream)(req("/api/v1/autenticacao/access", { method: "POST" }), env())).status).toBe(403)
    const e = env(); e.ORIGIN_ACCESS_CLIENT_SECRET = ""
    expect((await createPagesHandler(member, upstream)(req("/api/v1/autenticacao/access", { method: "POST" }), e)).status).toBe(503)
    expect(upstream).not.toHaveBeenCalled()
  })
  it("preserva metodo, query, JSON, Bearer e concorrencia; substitui cabecalhos internos", async () => {
    const e = env(); let sent: RequestInit | undefined; let destination = ""
    const upstream = vi.fn(async (url, init) => {
      destination = String(url); sent = init
      return Response.json({ titulo: "Exercício" }, { status: 201, headers: { ETag: '"v1"', Location: `${e.API_ORIGIN}/api/v1/exercicios/123`, "CF-Access-Client-Secret": "nao-repassar", "Set-Cookie": "nao-repassar=1" } })
    }) as unknown as typeof fetch
    const response = await createPagesHandler(member, upstream)(req("/api/v1/exercicios?pagina=1", {
      method: "POST", body: JSON.stringify({ titulo: "Exercício" }), headers: { "Content-Type": "application/json", "If-Match": '"v0"', "Idempotency-Key": "fixture-key", "CF-Access-Client-Secret": "client-forgery", "X-User-Email": "forged@example.test", "X-Forwarded-Proto": "http", "X-Panda-Access-Assertion": "client-forgery" },
    }), e)
    expect(destination).toBe(`${e.API_ORIGIN}/api/v1/exercicios?pagina=1`)
    const headers = new Headers(sent?.headers)
    expect(headers.get("Authorization")).toBe("Bearer fixture.user.token")
    expect(headers.get("CF-Access-Client-Secret")).toBe(e.ORIGIN_ACCESS_CLIENT_SECRET)
    expect(headers.has("CF-Access-Jwt-Assertion")).toBe(false)
    expect(headers.get("X-Panda-Access-Assertion")).toBe("fixture-assertion")
    expect(headers.has("X-User-Email")).toBe(false)
    expect(headers.has("X-Forwarded-Proto")).toBe(false)
    expect(headers.get("If-Match")).toBe('"v0"')
    expect(sent?.redirect).toBe("manual")
    expect(JSON.parse(new TextDecoder().decode(sent?.body as ArrayBuffer))).toEqual({ titulo: "Exercício" })
    expect(response.status).toBe(201)
    expect(response.headers.get("ETag")).toBe('"v1"')
    expect(response.headers.get("Location")).toBe("https://www.pandametaleiro.com.br/api/v1/exercicios/123")
    expect(response.headers.has("Set-Cookie")).toBe(false)
    expect(response.headers.has("CF-Access-Client-Secret")).toBe(false)
  })
  it.each(["/api", "/api/", "/api/rota-inexistente", "/api/maestro/analyses", "/api/harmonia/v1/analises", "/api/musica/v1/jobs"])("404 JSON sem SPA nem chamadas para %s", async (path) => {
    const e = env(); const upstream = vi.fn()
    const response = await createPagesHandler(member, upstream)(req(path), e)
    expect(response.status).toBe(404); expect(response.headers.get("Content-Type")).toContain("application/json")
    expect(e.ASSETS.fetch).not.toHaveBeenCalled(); expect(upstream).not.toHaveBeenCalled()
  })
  it("nega Bearer e segredo de origem ausentes", async () => {
    const upstream = vi.fn(); const e = env(); const handler = createPagesHandler(member, upstream)
    const request = req("/api/v1/notas"); request.headers.delete("Authorization")
    expect((await handler(request, e)).status).toBe(401)
    e.ORIGIN_ACCESS_CLIENT_SECRET = ""
    expect((await handler(req("/api/v1/notas"), e)).status).toBe(503)
    expect(upstream).not.toHaveBeenCalled()
  })
  it("bloqueia corpo sem Content-Length acima de 1 MiB antes da origem", async () => {
    const upstream = vi.fn()
    const body = new ReadableStream({ start(c) { c.enqueue(new Uint8Array(1024 * 1024 + 1)); c.close() } })
    const response = await createPagesHandler(member, upstream)(req("/api/v1/exercicios", { method: "POST", body, duplex: "half" } as RequestInit), env())
    expect(response.status).toBe(413); expect(upstream).not.toHaveBeenCalled()
  })
  it("nao segue redirect nem entrega HTML da origem como resposta de API", async () => {
    const redirect = vi.fn(async () => new Response(null, { status: 302, headers: { Location: "https://outro.invalid" } })) as unknown as typeof fetch
    expect((await createPagesHandler(member, redirect)(req("/api/v1/notas"), env())).status).toBe(502)
    expect(redirect).toHaveBeenCalledTimes(1)
    const html = vi.fn(async () => new Response("<html>private</html>", { headers: { "Content-Type": "text/html" } })) as unknown as typeof fetch
    const response = await createPagesHandler(member, html)(req("/api/v1/notas"), env())
    expect(response.status).toBe(502); expect(await response.text()).not.toContain("<html>")
  })
  it("traduz queda da API sem perder o contrato JSON de indisponibilidade", async () => {
    const response = await createPagesHandler(member, async () => { throw new TypeError("network") })(req("/api/v1/notas"), env())
    expect(response.status).toBe(503); expect(response.headers.get("Cache-Control")).toContain("no-store")
  })
})

describe("verificacao Access real por biblioteca estabelecida", () => {
  it("valida assinatura, emissor, audiencia, expiracao e idade maxima", async () => {
    const e = env(); const { publicKey, privateKey } = await generateKeyPair("RS256")
    const jwk = { ...await exportJWK(publicKey), kid: "fixture-key", alg: "RS256", use: "sig" }
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ keys: [jwk] })))
    const sign = (aud = e.ACCESS_APP_AUD, age = 0, expired = false) => new SignJWT({ email: emails[0] }).setProtectedHeader({ alg: "RS256", kid: "fixture-key" }).setIssuer(e.ACCESS_TEAM_DOMAIN).setAudience(aud).setIssuedAt(Math.floor(Date.now() / 1000) - age).setExpirationTime(expired ? "-1h" : "1h").sign(privateKey)
    expect((await verifyAccess(await sign(), e)).email).toBe(emails[0])
    await expect(verifyAccess(await sign("outra-audiencia"), e)).rejects.toThrow()
    await expect(verifyAccess(await sign(e.ACCESS_APP_AUD, 0, true), e)).rejects.toThrow()
    await expect(verifyAccess(await sign(e.ACCESS_APP_AUD, 9 * 3600), e)).rejects.toThrow()
  })
})

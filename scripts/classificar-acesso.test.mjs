import { test } from "node:test"
import assert from "node:assert/strict"
import { classificarAcesso } from "./classificar-acesso.mjs"

test("dominio raiz protegido pode exigir login antes do redirecionamento canonico", () => {
  const r = classificarAcesso({ url: "https://pandametaleiro.com.br/", expected: "canonico", status: 302,
    location: "https://fixture.cloudflareaccess.com/cdn-cgi/access/login/pandametaleiro.com.br" })
  assert.equal(r.aprovado, true); assert.equal(r.redirecionaParaAccess, true)
})
test("dominio raiz pode redirecionar ao www", () => {
  assert.equal(classificarAcesso({ url: "https://pandametaleiro.com.br/", expected: "canonico", status: 308,
    location: "https://www.pandametaleiro.com.br/" }).aprovado, true)
})
test("erro 1010 da Cloudflare nao comprova que Access esta configurado", () => {
  const r = classificarAcesso({ url: "https://www.pandametaleiro.com.br/", expected: "restrito", status: 403,
    contentType: "text/plain", body: "error code: 1010" })
  assert.equal(r.aprovado, false); assert.equal(r.estado, "Inconclusivo")
})
test("recusa JSON conhecida da aplicacao e reconhecida sem provar login positivo", () => {
  assert.equal(classificarAcesso({ url: "https://www.pandametaleiro.com.br/", expected: "restrito", status: 403,
    contentType: "application/json", body: JSON.stringify({ status: 403, codigo: "ACESSO_NEGADO" }) }).aprovado, true)
})
test("pagina publica ou indisponivel reprova", () => {
  for (const status of [200, 503]) assert.equal(classificarAcesso({ url: "https://www.pandametaleiro.com.br/",
    expected: "restrito", status, contentType: "text/html", body: "<html>pagina</html>" }).aprovado, false)
})
test("redirecionamento externo ou para Access por HTTP nao aprova", () => {
  for (const location of ["https://outro.invalid/", "http://fixture.cloudflareaccess.com/login"]) {
    assert.equal(classificarAcesso({ url: "https://www.pandametaleiro.com.br/", expected: "restrito", status: 302, location }).aprovado, false)
  }
})

test("navegacao opcional exige a SPA publica e reprova redirecionamento ao login", () => {
  const base = { url: "https://www.pandametaleiro.com.br/", expected: "publico" }
  assert.equal(classificarAcesso({ ...base, status: 200, contentType: "text/html", body: '<html><div id="root"></div></html>' }).aprovado, true)
  assert.equal(classificarAcesso({ ...base, status: 200, contentType: "text/html", body: '<html>Erro</html>' }).aprovado, false)
  assert.equal(classificarAcesso({ ...base, status: 302, location: "https://fixture.cloudflareaccess.com/login" }).aprovado, false)
})

test("sessao publica anonima nao pode vazar identidade nem aceitar HTML ou redirect", () => {
  const base = { url: "https://www.pandametaleiro.com.br/auth/sessao", expected: "sessao-anonima", status: 200, contentType: "application/json" }
  assert.equal(classificarAcesso({ ...base, body: '{"autenticado":false}' }).aprovado, true)
  for (const body of ['{"autenticado":true}', '{"autenticado":false,"token":"indevido"}', '<html>login</html>']) {
    assert.equal(classificarAcesso({ ...base, body }).aprovado, false)
  }
  assert.equal(classificarAcesso({ ...base, status: 302, location: "https://fixture.cloudflareaccess.com/login" }).aprovado, false)
})

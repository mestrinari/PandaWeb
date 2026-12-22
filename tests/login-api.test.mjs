import assert from "node:assert/strict"
import { test } from "node:test"
import { criarSessaoApi, ErroLoginApi } from "../src/api/login/sessao.ts"

const sucesso = (uid = "uid-teste", extra = {}) => new Response(JSON.stringify({
  uid, idToken: "id-token-" + uid, refreshToken: "refresh-nao-usar", tipoToken: "Bearer", expiraEmSegundos: 3600, ...extra,
}), { headers: { "Content-Type": "application/json" } })

function fixture(t, opcoes = {}) {
  const sessao = criarSessaoApi({ obterAmbiente: () => "https://localhost:7037", projeto: "panda-5854e",
    fetcher: async () => sucesso(), ...opcoes })
  t.after(() => sessao.sair())
  return sessao
}

test("navegação anônima não chama a API", async t => {
  const sessao = fixture(t, { fetcher: () => { assert.fail("Sem chamada anônima") } })
  assert.equal(sessao.obterConta(), null)
  assert.equal(await sessao.obterToken(), undefined)
})

test("login envia somente e-mail e senha sem expor tokens no objeto da conta", async t => {
  const sessao = fixture(t, { fetcher: async (url, init) => {
    assert.equal(url, "https://localhost:7037/api/v1/autenticacao/login")
    assert.deepEqual(JSON.parse(init.body), { email: "pessoa@example.invalid", senha: " senha com espaços " })
    assert.equal(new Headers(init.headers).has("Authorization"), false)
    assert.equal(init.credentials, "omit")
    assert.equal(init.cache, "no-store")
    assert.equal(init.redirect, "error")
    return sucesso()
  } })
  await sessao.entrar(" pessoa@example.invalid ", " senha com espaços ")
  assert.equal(await sessao.obterToken(sessao.obterConta()), "id-token-uid-teste")
  assert.equal(sessao.obterConta().projeto, "panda-5854e")
  assert.doesNotMatch(JSON.stringify(sessao.obterConta()), /id-token|refresh|senha/)
})

for (const status of [401, 429, 503]) test("erro HTTP " + status + " não expõe a resposta nem mantém autenticação", async t => {
  const sessao = fixture(t, { fetcher: async () => new Response("SENTINELA-SENHA", { status }) })
  await assert.rejects(sessao.entrar("pessoa@example.invalid", "senha"), error =>
    error instanceof ErroLoginApi && error.status === status && !error.message.includes("SENTINELA"))
  assert.equal(sessao.obterConta(), null)
})

test("respostas inconsistentes e refreshToken sem ID token não criam sessão", async t => {
  for (const extra of [{ uid: "" }, { idToken: undefined }, { idToken: "Bearer token" },
    { tipoToken: "Basic" }, { expiraEmSegundos: 3601 }, { expiraEmSegundos: 0 }]) {
    const sessao = fixture(t, { fetcher: async () => sucesso("uid", extra) })
    await assert.rejects(sessao.entrar("pessoa@example.invalid", "senha"), ErroLoginApi)
    assert.equal(sessao.obterConta(), null)
  }
})

test("credenciais nunca são enviadas por HTTP nem a URLs com credenciais ou query", async t => {
  for (const ambiente of ["http://localhost:5099", "https://user:senha@localhost:7037", "https://localhost:7037?token=x"]) {
    const sessao = fixture(t, { obterAmbiente: () => ambiente, fetcher: () => assert.fail("Não enviar credenciais") })
    await assert.rejects(sessao.entrar("pessoa@example.invalid", "senha"), ErroLoginApi)
  }
})

test("expiração e recusa de Bearer renovam sem trocar a identidade da conta", async t => {
  let agora = 1000, renovacoes = 0
  const sessao = fixture(t, { agora: () => agora, fetcher: async (url, init) => {
    if (url.endsWith("/renovar")) {
      renovacoes++
      assert.deepEqual(JSON.parse(init.body), { refreshToken: "refresh-nao-usar" })
      return sucesso("uid-teste", { idToken: "renovado-" + renovacoes })
    }
    return sucesso()
  } })
  await sessao.entrar("pessoa@example.invalid", "senha")
  const conta = sessao.obterConta()
  agora = conta.expiraEm + 1
  assert.equal(await sessao.obterToken(conta), "renovado-1")
  assert.equal(sessao.obterConta(), conta)
  assert.equal(await sessao.obterToken(conta, true), "renovado-2")
  assert.equal(sessao.obterConta(), conta)
})
test("mudar a API encerra a sessão antes de reutilizar o token", async t => {
  let ambiente = "https://localhost:7037"
  const sessao = fixture(t, { obterAmbiente: () => ambiente })
  await sessao.entrar("pessoa@example.invalid", "senha")
  const conta = sessao.obterConta()
  ambiente = "https://outro.example.invalid"
  await assert.rejects(sessao.obterToken(conta), { name: "AbortError" })
  assert.equal(await sessao.obterToken(), undefined)
})

test("resposta tardia após logout não restaura a sessão", async t => {
  let resolver
  const sessao = fixture(t, { fetcher: () => new Promise(resolve => { resolver = resolve }) })
  const login = sessao.entrar("pessoa@example.invalid", "senha")
  const recusado = assert.rejects(login)
  sessao.sair()
  resolver(sucesso())
  await recusado
  assert.equal(await sessao.obterToken(), undefined)
})

test("fechar o formulário cancela a adoção de um login pendente", async t => {
  let resolver
  const abort = new AbortController()
  const sessao = fixture(t, { fetcher: () => new Promise(resolve => { resolver = resolve }) })
  const login = sessao.entrar("pessoa@example.invalid", "senha", abort.signal)
  const recusado = assert.rejects(login)
  abort.abort()
  resolver(sucesso())
  await recusado
  assert.equal(sessao.obterConta(), null)
})

test("login antigo e sessões anteriores não tomam o lugar da conta atual", async t => {
  const respostas = []
  const sessao = fixture(t, { fetcher: () => new Promise(resolve => respostas.push(resolve)) })
  const primeiro = sessao.entrar("antigo@example.invalid", "senha")
  const recusado = assert.rejects(primeiro)
  const segundo = sessao.entrar("novo@example.invalid", "senha")
  respostas[1](sucesso("novo"))
  await segundo
  respostas[0](sucesso("antigo"))
  await recusado
  const conta = sessao.obterConta()
  assert.equal(conta.uid, "novo")
  sessao.sair()
  await assert.rejects(sessao.obterToken(conta), { name: "AbortError" })
})

test("erro de transporte não vaza detalhes internos", async t => {
  const sessao = fixture(t, { fetcher: async () => { throw new Error("SENTINELA-SENHA") } })
  await assert.rejects(sessao.entrar("pessoa@example.invalid", "senha"), error =>
    error instanceof ErroLoginApi && error.status === 503 && !error.message.includes("SENTINELA"))
})

function storageMemoria() {
  const dados = new Map()
  return { getItem: chave => dados.get(chave) ?? null, setItem: (chave, valor) => dados.set(chave, valor),
    removeItem: chave => dados.delete(chave), dados }
}

test("restaura a sessão persistida após recarregar sem chamar login nem salvar a senha", async t => {
  const storage = storageMemoria()
  const primeira = fixture(t, { armazenamento: () => storage })
  await primeira.entrar("pessoa@example.invalid", "senha-sentinela")
  primeira.descartar()
  assert.doesNotMatch(JSON.stringify([...storage.dados]), /senha-sentinela/)
  const segunda = fixture(t, { armazenamento: () => storage, fetcher: () => assert.fail("Não refazer login") })
  assert.equal(segunda.obterConta().uid, "uid-teste")
  assert.equal(await segunda.obterToken(), "id-token-uid-teste")
})

test("reabrir com token expirado usa somente refresh e persiste sua rotação", async t => {
  let agora = 1000
  const storage = storageMemoria()
  const primeira = fixture(t, { agora: () => agora, armazenamento: () => storage })
  await primeira.entrar("pessoa@example.invalid", "senha")
  agora = primeira.obterConta().expiraEm + 1
  primeira.descartar()
  let chamadas = 0
  const segunda = fixture(t, { agora: () => agora, armazenamento: () => storage, fetcher: async (url, init) => {
    chamadas++
    assert.ok(url.endsWith("/autenticacao/renovar"))
    assert.deepEqual(JSON.parse(init.body), { refreshToken: "refresh-nao-usar" })
    return sucesso("uid-teste", { idToken: "id-novo", refreshToken: "refresh-rotacionado" })
  } })
  assert.equal(await segunda.obterToken(), "id-novo")
  assert.equal(chamadas, 1)
  assert.equal(JSON.parse(storage.getItem(segunda.chavePersistencia())).refreshToken, "refresh-rotacionado")
})

test("chamadas concorrentes compartilham uma renovação sem remontar a conta", async t => {
  let renovacoes = 0
  const sessao = fixture(t, { fetcher: async url => {
    if (url.endsWith("/renovar")) { renovacoes++; return sucesso("uid-teste", { idToken: "novo" }) }
    return sucesso()
  } })
  await sessao.entrar("pessoa@example.invalid", "senha")
  const conta = sessao.obterConta()
  let alteracoes = 0
  const cancelar = sessao.observar(() => alteracoes++)
  t.after(cancelar)
  assert.deepEqual(await Promise.all(Array.from({ length: 20 }, () => sessao.obterToken(conta, true))), Array(20).fill("novo"))
  assert.equal(renovacoes, 1)
  assert.equal(alteracoes, 0)
  assert.equal(sessao.obterConta(), conta)
})

for (const status of [429, 503]) test("falha temporária " + status + " mantém sessão persistida e respeita espera", async t => {
  let agora = 1000, chamadas = 0
  const storage = storageMemoria()
  const sessao = fixture(t, { agora: () => agora, armazenamento: () => storage, fetcher: async url => {
    if (url.endsWith("/renovar")) { chamadas++; return new Response("temporario", { status, headers: { "Retry-After": "60" } }) }
    return sucesso()
  } })
  await sessao.entrar("pessoa@example.invalid", "senha")
  const conta = sessao.obterConta()
  agora = conta.expiraEm + 1
  await assert.rejects(sessao.obterToken(conta), ErroLoginApi)
  assert.equal(sessao.obterConta(), conta)
  assert.ok(storage.getItem(sessao.chavePersistencia()))
  await assert.rejects(sessao.obterToken(conta), ErroLoginApi)
  assert.equal(chamadas, 1)
})

test("refresh definitivamente recusado limpa a sessão e sua persistência", async t => {
  const storage = storageMemoria()
  const sessao = fixture(t, { armazenamento: () => storage, fetcher: async url =>
    url.endsWith("/renovar") ? new Response("recusado", { status: 401 }) : sucesso() })
  await sessao.entrar("pessoa@example.invalid", "senha")
  await assert.rejects(sessao.obterToken(sessao.obterConta(), true), ErroLoginApi)
  assert.equal(sessao.obterConta(), null)
  assert.equal(storage.getItem(sessao.chavePersistencia()), null)
})

test("logout em outra aba e troca de conta invalidam os provedores anteriores", async t => {
  const storage = storageMemoria()
  const a = fixture(t, { armazenamento: () => storage })
  await a.entrar("pessoa@example.invalid", "senha")
  const antiga = a.obterConta()
  const b = fixture(t, { armazenamento: () => storage })
  b.sair()
  a.sincronizar()
  assert.equal(a.obterConta(), null)
  await assert.rejects(a.obterToken(antiga), { name: "AbortError" })
  await b.entrar("outra@example.invalid", "senha")
  a.sincronizar()
  assert.equal(a.obterConta().email, "outra@example.invalid")
})

test("duas abas com trava compartilham uma renovação e adotam o mesmo refresh novo", async t => {
  const storage = storageMemoria()
  let fila = Promise.resolve(), chamadas = 0
  const exclusivo = (_chave, executar) => { const p = fila.then(executar); fila = p.catch(() => {}); return p }
  const opcoes = { armazenamento: () => storage, exclusivo, fetcher: async url => {
    if (url.endsWith("/renovar")) { chamadas++; return sucesso("uid-teste", { idToken: "novo", refreshToken: "rotacionado" }) }
    return sucesso()
  } }
  const a = fixture(t, opcoes)
  await a.entrar("pessoa@example.invalid", "senha")
  const b = fixture(t, opcoes)
  const resultado = await Promise.all([a.obterToken(undefined, true), b.obterToken(undefined, true)])
  assert.deepEqual(resultado, ["novo", "novo"])
  assert.equal(chamadas, 1)
})

test("renovação tardia após logout não restaura nem persiste a sessão", async t => {
  const storage = storageMemoria()
  let resolver
  const sessao = fixture(t, { armazenamento: () => storage, fetcher: url =>
    url.endsWith("/renovar") ? new Promise(resolve => { resolver = resolve }) : Promise.resolve(sucesso()) })
  await sessao.entrar("pessoa@example.invalid", "senha")
  const pendente = sessao.obterToken(undefined, true)
  const rejeitada = assert.rejects(pendente)
  await Promise.resolve()
  sessao.sair()
  resolver(sucesso("uid-teste", { idToken: "tardio" }))
  await rejeitada
  assert.equal(sessao.obterConta(), null)
  assert.equal(storage.getItem(sessao.chavePersistencia()), null)
})

test("refresh com UID divergente encerra a sessão", async t => {
  const sessao = fixture(t, { fetcher: async url => url.endsWith("/renovar") ? sucesso("outra-pessoa") : sucesso() })
  await sessao.entrar("pessoa@example.invalid", "senha")
  await assert.rejects(sessao.obterToken(undefined, true), ErroLoginApi)
  assert.equal(sessao.obterConta(), null)
})

test("storage bloqueado permite login e uso em memória sem guardar senha", async t => {
  const sessao = fixture(t, { armazenamento: () => { throw new DOMException("Storage bloqueado", "SecurityError") } })
  await sessao.entrar("pessoa@example.invalid", "senha")
  assert.equal(await sessao.obterToken(), "id-token-uid-teste")
})

/* Chrome persistente, componentes e SDK reais; Firebase/HTTP remotos sao fixtures. */
const { chromium } = require("playwright-core")
const fs = require("node:fs/promises")
const path = require("node:path")
const os = require("node:os")
const http = require("node:http")
const crypto = require("node:crypto")
const assert = require("node:assert/strict")
const { spawnSync } = require("node:child_process")
async function main() {
  const root = path.resolve(__dirname, "..")
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "Maestro-Fila-Browser-"))
  const build = path.join(tmp, "build")
  const perfil = path.join(tmp, "perfil")
  const out = path.join(root, "evidencias/sincronizacao-etapa7")
  await fs.mkdir(out, { recursive: true })
  const result = {
    aprovado: false,
    verificacoes: [],
    servicosRemotos: "Fixtures HTTP isoladas; sem chamadas ao Firebase real ou SQL nesta prova",
  }
  const check = (ok, nome) => {
    result.verificacoes.push({ nome, aprovado: Boolean(ok) })
    assert.ok(ok, nome)
  }
  const compiled = spawnSync(
    process.execPath,
    [
      "node_modules/vite/bin/vite.js",
      "build",
      "--config",
      "qa/vite-sincronizacao.config.ts",
      "--outDir",
      build,
      "--emptyOutDir",
    ],
    {
      cwd: root,
      encoding: "utf8",
      env: {
        ...process.env,
        VITE_FIREBASE_API_KEY: "chave-publica-ficticia-qa",
        VITE_FIREBASE_PROJECT_ID: "demo-maestro-anotacoes",
        VITE_FIREBASE_AUTH_DOMAIN: "demo-maestro-anotacoes.firebaseapp.com",
        VITE_FIREBASE_APP_ID: "1:123:web:qa",
        VITE_ANOTACOES_API_URL: "http://127.0.0.1:45999",
      },
    },
  )
  await fs.writeFile(path.join(out, "build-qa.txt"), compiled.stdout + compiled.stderr)
  assert.equal(compiled.status, 0)
  const server = http.createServer(async (req, res) => {
    try {
      let pathname = new URL(req.url, "http://local").pathname
      if (pathname.endsWith("/")) pathname += "index.html"
      const file = path.resolve(build, "." + decodeURIComponent(pathname))
      if (!file.startsWith(build + path.sep)) {
        res.writeHead(403).end()
        return
      }
      const data = await fs.readFile(file)
      const mime = {
        ".js": "text/javascript",
        ".css": "text/css",
        ".html": "text/html",
        ".svg": "image/svg+xml",
      }
      res.writeHead(200, {
        "Content-Type": mime[path.extname(file)] || "application/octet-stream",
        "Cache-Control": "no-cache",
      })
      res.end(data)
    } catch {
      res.writeHead(404).end()
    }
  })
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  const origem = `http://127.0.0.1:${server.address().port}`
  const plans = new Map()
  const sessions = new Map()
  const ops = new Map()
  const writes = []
  const erros = []
  let counter = 0
  let context
  let renovar = false
  let renovacoes = 0
  let perder = true
  let mutacoesPratica = 0
  let ultimaPagina
  const version = () => {
    const b = Buffer.alloc(8)
    b.writeBigUInt64BE(BigInt(++counter))
    return b.toString("base64")
  }
  const now = "2026-12-18T12:00:00Z"
  const jwt = (uid) =>
    [
      Buffer.from(JSON.stringify({ alg: "none" })).toString("base64url"),
      Buffer.from(
        JSON.stringify({
          sub: uid,
          user_id: uid,
          aud: "demo-maestro-anotacoes",
          iss: "https://securetoken.google.com/demo-maestro-anotacoes",
          exp: Math.floor(Date.now() / 1000) + 3600,
          iat: Math.floor(Date.now() / 1000),
          auth_time: Math.floor(Date.now() / 1000),
          firebase: { identities: {}, sign_in_provider: "custom" },
        }),
      ).toString("base64url"),
      "assinatura-fixture",
    ].join(".")
  function criarSessao(p, id, data) {
    const d = {
      sessao: {
        publicId: id,
        planoPublicId: p.plano.publicId,
        tituloAtualPlano: p.plano.titulo,
        dataReferencia: data,
        horarioPrevisto: null,
        fusoHorario: p.plano.fusoHorario,
        iniciadoEm: null,
        finalizadoEm: null,
        versao: version(),
        estado: "PENDENTE",
      },
      criadoEm: now,
      atividades: p.atividades.map((a) => ({
        publicId: crypto.randomUUID(),
        planoAtividadePublicId: a.publicId,
        exercicioPublicId: null,
        exercicioDisponivel: false,
        titulo: a.titulo,
        descricao: a.descricao,
        ordem: a.ordem,
        duracaoPlanejadaSegundos: a.duracaoSegundos,
        duracaoRealSegundos: null,
        bpmPlanejado: a.bpm,
        bpmRealizado: null,
        concluidoEm: null,
        observacao: null,
      })),
    }
    atualizar(d)
    return d
  }
  function atualizar(d) {
    const s = d.sessao
    const done = d.atividades.filter((a) => a.concluidoEm).length
    s.finalizadoEm = done === d.atividades.length ? now : null
    s.estado = s.finalizadoEm ? "CONCLUIDA" : s.iniciadoEm ? "EM_ANDAMENTO" : "PENDENTE"
    const medidas = d.atividades.filter((a) => a.duracaoRealSegundos !== null)
    s.progresso = {
      total: d.atividades.length,
      concluidas: done,
      pendentes: d.atividades.length - done,
      percentual: (100 * done) / d.atividades.length,
      duracaoPlanejadaConhecidaSegundos: 300,
      itensSemDuracaoPlanejada: 0,
      duracaoRealConhecidaSegundos: medidas.length
        ? medidas.reduce((s, a) => s + a.duracaoRealSegundos, 0)
        : null,
      itensSemMedicao: d.atividades.length - medidas.length,
      duracaoRelogioSegundos: null,
      inconsistente: false,
    }
  }
  async function launch(offline) {
    context = await chromium.launchPersistentContext(perfil, {
      executablePath:
        process.env.PANDA_CHROME || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
      headless: true,
      viewport: { width: 1280, height: 1000 },
    })
    // Configura a URL do Maestro somente no perfil descartavel de QA.
    await context.addInitScript(() => localStorage.setItem("panda-metaleiro:maestro-base-url", "http://127.0.0.1:45999"))
    await context.route("https://**/*", async (route) => {
      const req = route.request()
      const url = req.url()
      let b = {}
      try {
        b = req.postDataJSON() || {}
      } catch {}
      let data
      if (url.includes("accounts:signInWithCustomToken"))
        data = {
          localId: b.token,
          idToken: jwt(b.token),
          refreshToken: "qa-refresh-" + b.token,
          expiresIn: "3600",
          isNewUser: false,
        }
      else if (url.includes("accounts:lookup")) {
        const uid = JSON.parse(Buffer.from(b.idToken.split(".")[1], "base64url")).sub
        data = {
          users: [
            {
              localId: uid,
              displayName: uid,
              email: uid + "@example.invalid",
              createdAt: "1700000000000",
              lastLoginAt: "1700000000000",
              providerUserInfo: [],
            },
          ],
        }
      } else if (url.includes("securetoken.googleapis.com")) {
        renovacoes++
        const uid = req.postData().includes("qa-b") ? "qa-b" : "qa-a"
        data = {
          access_token: jwt(uid),
          id_token: jwt(uid),
          refresh_token: "qa-refresh-" + uid,
          expires_in: "3600",
          user_id: uid,
          project_id: "123",
        }
      } else data = { authorizedDomains: ["localhost", "127.0.0.1"] }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify(data),
      })
    })
    await context.route("http://127.0.0.1:45999/**", async (route) => {
      const req = route.request()
      const url = new URL(req.url())
      const headers = {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "*",
        "Access-Control-Allow-Methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS",
      }
      const reply = (status, value) =>
        route.fulfill({
          status,
          headers,
          contentType: "application/json",
          body: JSON.stringify(value),
        })
      if (req.method() === "OPTIONS") return reply(200, {})
      const token = req.headers().authorization?.slice(7)
      if (!token) return reply(401, {})
      const uid = JSON.parse(Buffer.from(token.split(".")[1], "base64url")).sub
      if (!["qa-a", "qa-b"].includes(uid)) return reply(401, {})
      if (renovar) {
        renovar = false
        return reply(401, {})
      }
      if (url.pathname.endsWith("/provisionar")) return reply(200, {})
      if (url.pathname.includes("/catalogos/"))
        return reply(
          200,
          [1, 2, 3].map((id) => ({
            id,
            codigo: "R" + id,
            nome: url.pathname.endsWith("tipos-plano")
              ? ["Pontual", "Fixo", "Recorrente"][id - 1]
              : "Referencia " + id,
            ativo: true,
            descricao: null,
          })),
        )
      if (url.pathname.endsWith("/exercicios")) return reply(200, { itens: [], total: 0 })
      const parts = url.pathname.split("/").filter(Boolean)
      const id = parts[3]
      const p = plans.get(id)
      const mine = [...sessions.values()].filter(
        (d) => plans.get(d.sessao.planoPublicId)?.uid === uid,
      )
      if (req.method() === "GET") {
        if (parts[2] === "planos-estudo")
          return id
            ? p?.uid === uid
              ? reply(200, p)
              : reply(404, {})
            : reply(200, {
                itens: [...plans.values()].filter((p) => p.uid === uid).map((p) => p.plano),
                total: [...plans.values()].filter((p) => p.uid === uid).length,
                pagina: 1,
                tamanho: 20,
              })
        if (parts[2] === "estudos") {
          const itens = [...plans.values()]
            .filter((p) => p.uid === uid)
            .flatMap((p) =>
              p.agenda.map((a) => {
                const d = mine.find((d) => d.sessao.planoPublicId === p.plano.publicId)
                return {
                  planoPublicId: p.plano.publicId,
                  tituloAtualPlano: p.plano.titulo,
                  agendaPublicId: a.publicId,
                  dataReferencia: "2026-12-18",
                  horarioPrevisto: null,
                  fusoHorario: p.plano.fusoHorario,
                  sessaoPublicId: d?.sessao.publicId || null,
                  estado: d?.sessao.estado || "PREVISTA",
                  previsao: !d,
                }
              }),
            )
          return reply(200, {
            dataInicio: url.searchParams.get("dataInicio"),
            dataFim: url.searchParams.get("dataFim"),
            itens,
          })
        }
        if (!id)
          return reply(200, {
            itens: mine.map((d) => d.sessao),
            total: mine.length,
            pagina: 1,
            tamanho: 20,
          })
        return mine.some((d) => d.sessao.publicId === id)
          ? reply(200, sessions.get(id))
          : reply(404, {})
      }
      const b = req.postData() ? req.postDataJSON() : {}
      const key = req.headers()["idempotency-key"]
      const opkey = uid + ":" + key
      writes.push({
        uid,
        key,
        rota: url.pathname,
        metodo: req.method(),
        body: b,
        versao: req.headers()["if-match"],
      })
      if (ops.has(opkey)) return reply(ops.get(opkey).status, ops.get(opkey).body)
      let resource
      let status = 200
      if (parts[2] === "planos-estudo" && parts[4] !== "sessoes") {
        if (!id) {
          resource = b.publicId
          status = 201
          plans.set(resource, {
            uid,
            plano: {
              publicId: resource,
              tipoPlanoId: b.tipoPlanoId,
              titulo: b.titulo,
              ativo: true,
              dataInicio: null,
              dataFim: null,
              fusoHorario: b.fusoHorario,
              arquivadoEm: null,
              atualizadoEm: now,
              versao: version(),
              duracaoPrevistaSegundos: 0,
            },
            descricao: b.descricao,
            objetivo: b.objetivo,
            criadoEm: now,
            instrumentoIds: [],
            estiloMusicalIds: [],
            atividades: [],
            agenda: [],
          })
        } else {
          if (p?.uid !== uid) return reply(404, {})
          if (req.headers()["if-match"] !== '"' + p.plano.versao + '"') return reply(412, {})
          resource = id
          if (parts[4] === "atividades") {
            p.atividades.push({
              publicId: b.publicId,
              vinculada: false,
              exercicioPublicId: null,
              exercicioDisponivel: false,
              titulo: b.titulo,
              descricao: b.descricao,
              duracaoSegundos: b.duracaoSegundos,
              bpm: b.bpm,
              ordem: b.ordem,
            })
            p.plano.duracaoPrevistaSegundos = 300
            status = 201
          } else if (parts[4] === "agenda") {
            p.agenda.push(b)
            status = 201
          } else {
            Object.assign(p.plano, b)
            p.descricao = b.descricao
          }
          p.plano.versao = version()
        }
      } else if (parts[4] === "sessoes") {
        const old = mine.find((d) => d.sessao.planoPublicId === id)
        if (old) resource = old.sessao.publicId
        else {
          resource = b.publicId
          status = 201
          sessions.set(resource, criarSessao(p, resource, b.dataReferencia))
        }
      } else {
        const d = sessions.get(id)
        if (!d || !mine.includes(d)) return reply(404, {})
        if (req.headers()["if-match"] !== '"' + d.sessao.versao + '"') return reply(412, {})
        resource = id
        const a = d.atividades.find((a) => a.publicId === parts[5])
        assert.ok(a, "Rota deve usar filho canonico")
        if (parts[6] === "conclusao") {
          a.concluidoEm = b.concluido ? now : null
          d.sessao.iniciadoEm ||= now
        } else Object.assign(a, b)
        d.sessao.versao = version()
        atualizar(d)
        mutacoesPratica++
      }
      const body = {
        operacaoId: key,
        recursoPublicId: resource,
        status: status === 201 ? "CRIADO" : "OK",
      }
      ops.set(opkey, { status, body })
      if (parts[2] === "sessoes-estudo" && perder) {
        perder = false
        return route.abort("connectionreset")
      }
      return reply(status, body)
    })
    await context.setOffline(offline)
    const page = await context.newPage()
    ultimaPagina = page
    page.on("pageerror", (e) => erros.push(e.message))
    return page
  }
  async function dados(page) {
    return page.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const r = indexedDB.open("maestro-estudo-offline-v1")
          r.onsuccess = () => {
            const tx = r.result.transaction("registros")
            const q = tx.objectStore("registros").getAll()
            tx.oncomplete = () => {
              resolve(q.result)
              r.result.close()
            }
          }
          r.onerror = reject
        }),
    )
  }
  try {
    let page = await launch(false)
    await page.goto(origem + "/anotacoes-offline/qa.html")
    await page.locator("#a").click()
    await page.locator("#resultado").filter({ hasText: "qa-a" }).waitFor()
    await page.goto(origem + "/estudos-offline/")
    await page.getByRole("button", { name: "Novo plano", exact: true }).click()
    await page.getByLabel("Título do plano", { exact: true }).fill("Rotina duravel A")
    await page.getByLabel("Modalidade", { exact: true }).selectOption("3")
    await page.getByLabel("Fuso IANA", { exact: true }).fill("America/Sao_Paulo")
    await page.getByRole("button", { name: "Criar plano", exact: true }).click()
    await page.getByRole("button", { name: "Salvar plano", exact: true }).waitFor()
    const p = [...plans.values()][0]
    await page.getByLabel("Título da atividade", { exact: true }).fill("Pratica preservada")
    await page.getByLabel("Duração planejada em segundos", { exact: true }).fill("300")
    await page.getByLabel("BPM planejado", { exact: true }).fill("60")
    await page.getByRole("button", { name: "Adicionar atividade", exact: true }).click()
    await page.getByRole("button", { name: "Editar atividade", exact: true }).waitFor()
    await page.getByLabel("Dia semanal", { exact: true }).selectOption("5")
    await page.getByRole("button", { name: "Adicionar regra", exact: true }).click()
    await page.getByRole("button", { name: "Editar regra", exact: true }).waitFor()
    await page.getByRole("button", { name: "Abrir execuções e histórico", exact: true }).click()
    await page
      .getByRole("button", { name: "Abrir checklist desta previsão", exact: true })
      .waitFor()
    check(sessions.size === 0, "Previsao e historico nao materializam sem intencao")
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller))
    await context.setOffline(true)
    await page.getByRole("button", { name: "Abrir checklist desta previsão", exact: true }).click()
    await page.getByText(/Checklist local ainda não confirmado/).waitFor()
    await page.getByRole("button", { name: "Concluir atividade da execução", exact: true }).click()
    await page.getByRole("button", { name: "Reabrir atividade da execução", exact: true }).waitFor()
    let rows = await dados(page)
    check(
      rows.filter((r) => r.tipo === "operacao").length === 2 && sessions.size === 0,
      "Materializacao e conclusao dependente sao duraveis offline sem chamar servidor",
    )
    check(
      !JSON.stringify(rows).includes("refreshToken") && !JSON.stringify(rows).includes("Bearer "),
      "Fila e cache nao armazenam credenciais",
    )
    await context.close()
    page = await launch(true)
    await page.goto(origem + "/estudos-offline/", { waitUntil: "domcontentloaded" })
    await page.getByRole("button", { name: "Rotina duravel A", exact: true }).click()
    await page.getByRole("button", { name: "Abrir execuções e histórico", exact: true }).click()
    await page
      .getByRole("button", { name: "Restaurar checklist local pendente", exact: true })
      .click()
    await page.getByRole("button", { name: "Reabrir atividade da execução", exact: true }).waitFor()
    check(
      true,
      "Novo processo Chrome offline recupera shell Firebase conta cache e checklist pendente",
    )
    await page
      .getByRole("button", { name: "Registrar medidas desta atividade", exact: true })
      .click()
    await page.getByLabel("Duração real em segundos", { exact: true }).fill("120")
    await page.getByLabel("BPM realizado", { exact: true }).fill("80")
    await page.getByLabel("Observação da prática", { exact: true }).fill("Rascunho offline A")
    await page.getByRole("button", { name: "Salvar medidas reais", exact: true }).click()
    await page.waitForFunction(() => document.body.textContent.includes("Salvo localmente"))
    rows = await dados(page)
    check(
      rows.filter((r) => r.tipo === "operacao").length === 3,
      "Medicao posterior depende da conclusao sem alterar comando ja congelado",
    )
    const canonical = crypto.randomUUID()
    sessions.set(canonical, criarSessao(p, canonical, "2026-12-18"))
    const beforeRefresh = renovacoes
    renovar = true
    await context.setOffline(false)
    const deadline = Date.now() + 45000
    while (Date.now() < deadline && (await dados(page)).some((r) => r.tipo === "operacao"))
      await new Promise((resolve) => setTimeout(resolve, 250))
    check(
      !(await dados(page)).some((r) => r.tipo === "operacao"),
      "Fila confirma todas as dependencias antes de remover entradas",
    )
    const d = sessions.get(canonical)
    result.diagnostico = { sessoes: [...sessions.values()], writes, locais: await dados(page) }
    check(
      sessions.size === 1 &&
        d.atividades[0].duracaoRealSegundos === 120 &&
        d.atividades[0].bpmRealizado === 80 &&
        d.atividades[0].concluidoEm,
      "Dois dispositivos convergem para ocorrencia canonica e reconciliam filhos antes da pratica",
    )
    check(mutacoesPratica === 2, "Resposta perdida apos commit reenvia chave sem repetir mutacao")
    const completions = writes.filter((w) => w.rota.endsWith("/conclusao"))
    check(
      completions.length === 2 &&
        completions[0].key === completions[1].key &&
        completions[0].versao === completions[1].versao &&
        JSON.stringify(completions[0].body) === JSON.stringify(completions[1].body),
      "Comando enviado permanece congelado apos timeout",
    )
    check(renovacoes > beforeRefresh, "401 renova token pelo SDK sem trocar conta da fila")
    await page
      .getByRole("button", { name: "Reler execução preservando medidas", exact: true })
      .click()
    await page.getByText(/Realizado: 120 s.*80 BPM/).waitFor()
    check(
      d.atividades[0].duracaoPlanejadaSegundos === 300 && d.atividades[0].bpmPlanejado === 60,
      "Releitura autoritativa preserva metas e medidas distintas",
    )
    p.plano.versao = version()
    await page.getByLabel("Descrição do plano", { exact: true }).fill("Conflito local preservado A")
    await page.getByRole("button", { name: "Salvar plano", exact: true }).click()
    await page.getByRole("button", { name: "Comparar intenção e servidor", exact: true }).click()
    check(
      (await page
        .getByRole("region", { name: "Definição do plano", exact: true })
        .locator("textarea")
        .first()
        .inputValue()) === "Conflito local preservado A",
      "412 preserva formulario e oferece comparacao sem sobrescrever versao",
    )
    await page.screenshot({ path: path.join(out, "fila-conflito-fixture.png"), fullPage: true })
    await page.setViewportSize({ width: 390, height: 844 })
    check(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      "Fila e comparacao cabem no viewport movel",
    )
    await page.screenshot({ path: path.join(out, "fila-mobile-fixture.png"), fullPage: true })
    page.once("dialog", (dialog) => dialog.accept())
    await page
      .getByRole("button", { name: "Limpar cópias de consulta da conta", exact: true })
      .click()
    const limparAte = Date.now() + 5000
    while (Date.now() < limparAte && (await dados(page)).some((r) => r.tipo === "cache"))
      await new Promise((resolve) => setTimeout(resolve, 100))
    rows = await dados(page)
    check(
      !rows.some((r) => r.tipo === "cache") &&
        rows.some((r) => r.tipo === "operacao") &&
        rows.some((r) => r.tipo === "rascunho"),
      "Limpeza explicita remove consultas sem apagar conflito ou rascunho",
    )
    await page.goto(origem + "/anotacoes-offline/qa.html")
    await page.locator("#b").click()
    await page.locator("#resultado").filter({ hasText: "qa-b" }).waitFor()
    await page.goto(origem + "/estudos-offline/")
    await page.getByRole("button", { name: "Novo plano", exact: true }).waitFor()
    check(
      (await page.getByText("Rotina duravel A", { exact: true }).count()) === 0 &&
        !(await page.getByText("Conflito local preservado A", { exact: true }).count()),
      "Troca de UID nao le fila cache ou rascunho da conta anterior",
    )
    const totalWrites = writes.filter((w) => w.uid === "qa-b").length
    check(totalWrites === 0, "Token da conta B nunca envia intencao da conta A")
    await page.getByRole("button", { name: "Sair da conta", exact: true }).click()
    await page.getByRole("button", { name: "Entrar com Google", exact: true }).waitFor()
    check(
      !(await page.getByRole("region", { name: "Sincronização da conta", exact: true }).count()),
      "Logout suspende processamento e remove dados privados da tela",
    )
    check(erros.length === 0, "Fluxo sem erros JavaScript")
    delete result.diagnostico
    result.aprovado = true
  } catch (e) {
    result.erro = String(e).slice(0, 2200)
    result.errosJS = erros
    if (ultimaPagina) {
      await ultimaPagina.screenshot({ path: path.join(out, "falha-fixture.png"), fullPage: true })
      result.textoFalha = await ultimaPagina.locator("body").innerText()
    }
  } finally {
    await context?.close()
    await new Promise((resolve) => server.close(resolve))
    await fs.writeFile(path.join(out, "browser.json"), JSON.stringify(result, null, 2))
  }
  console.log(JSON.stringify(result, null, 2))
  if (!result.aprovado) process.exitCode = 1
}
main().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})

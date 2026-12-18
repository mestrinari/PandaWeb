/* Componentes e Chrome reais; transporte HTTP controlado apenas neste build de QA. */
const { chromium } = require("playwright-core")
const fs = require("node:fs/promises")
const path = require("node:path")
const os = require("node:os")
const http = require("node:http")
const { spawnSync } = require("node:child_process")
const assert = require("node:assert/strict")
const crypto = require("node:crypto")
async function main() {
  const root = path.resolve(__dirname, "..")
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "Maestro-Planos-Browser-"))
  const build = path.join(tmp, "build")
  const out = path.join(root, "evidencias/planos-etapa5")
  await fs.mkdir(out, { recursive: true })
  const result = {
    aprovado: false,
    verificacoes: [],
    servicosRemotos: "Fixtures HTTP isoladas; nao chama Firebase ou SQL neste teste",
  }
  const check = (ok, nome) => {
    result.verificacoes.push({ nome, aprovado: Boolean(ok) })
    assert.ok(ok, nome)
  }
  const r = spawnSync(
    process.execPath,
    [
      "node_modules/vite/bin/vite.js",
      "build",
      "--config",
      "qa/vite-planos.config.ts",
      "--outDir",
      build,
      "--emptyOutDir",
    ],
    {
      cwd: root,
      encoding: "utf8",
      env: {
        ...process.env,
        VITE_FIREBASE_API_KEY: "",
        VITE_FIREBASE_PROJECT_ID: "",
        VITE_FIREBASE_AUTH_DOMAIN: "",
        VITE_FIREBASE_APP_ID: "",
      },
    },
  )
  await fs.writeFile(path.join(out, "build-qa.txt"), r.stdout + r.stderr)
  assert.equal(r.status, 0)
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
      res.writeHead(200, { "Content-Type": mime[path.extname(file)] || "application/octet-stream" })
      res.end(data)
    } catch {
      res.writeHead(404).end()
    }
  })
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  const planos = new Map()
  const operacoes = new Map()
  const escritos = []
  const leituras = []
  let numero = 0
  let browser
  const e = {
    publicId: crypto.randomUUID(),
    titulo: "Ficha de apoio",
    descricao: "Sugestao de estudo",
    bpm: 60,
    duracaoSegundos: 300,
  }
  const version = () => {
    const b = Buffer.alloc(8)
    b.writeBigUInt64BE(BigInt(++numero))
    return b.toString("base64")
  }
  const resumir = (p) => ({
    ...p.plano,
    duracaoPrevistaSegundos: p.atividades.reduce((s, a) => s + (a.duracaoSegundos || 0), 0),
  })
  try {
    browser = await chromium.launch({
      executablePath:
        process.env.PANDA_CHROME || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
      headless: true,
    })
    const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } })
    await context.route("http://127.0.0.1:45997/**", async (route) => {
      const req = route.request()
      const url = new URL(req.url())
      const headers = {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "*",
        "Access-Control-Allow-Methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS",
      }
      const reply = (status, data) =>
        route.fulfill({
          status,
          headers,
          contentType: "application/json",
          body: JSON.stringify(data),
        })
      if (req.method() === "OPTIONS") return reply(200, {})
      if (req.headers().authorization !== "Bearer token-fixture-planos") return reply(401, {})
      if (url.pathname.endsWith("/provisionar")) return reply(200, {})
      if (url.pathname.includes("/catalogos/"))
        return reply(
          200,
          [1, 2, 3].map((id) => ({
            id,
            nome: url.pathname.endsWith("tipos-plano")
              ? ["Pontual", "Fixo", "Recorrente"][id - 1]
              : "Referencia " + id,
            codigo: "R" + id,
            descricao: null,
            ativo: true,
          })),
        )
      if (url.pathname.endsWith("/exercicios")) return reply(200, { itens: [e] })
      const parts = url.pathname.split("/").filter(Boolean)
      const id = parts[3]
      const p = planos.get(id)
      if (req.method() === "GET") {
        leituras.push(url.pathname)
        if (!id)
          return reply(200, {
            itens: [...planos.values()].filter((x) => !x.excluido).map(resumir),
            total: planos.size,
            pagina: 1,
            tamanho: 20,
          })
        return p && !p.excluido ? reply(200, { ...p, plano: resumir(p) }) : reply(404, {})
      }
      const key = req.headers()["idempotency-key"]
      if (operacoes.has(key)) return reply(operacoes.get(key).status, operacoes.get(key).body)
      const body = req.postData() ? req.postDataJSON() : {}
      if (p && req.headers()["if-match"] !== '"' + p.plano.versao + '"') return reply(412, {})
      const metodo = req.method()
      let status = 200
      let alvo = p
      if (!id) {
        alvo = {
          plano: {
            publicId: body.publicId,
            titulo: body.titulo,
            tipoPlanoId: body.tipoPlanoId,
            ativo: true,
            arquivadoEm: null,
            dataInicio: body.dataInicio,
            dataFim: body.dataFim,
            fusoHorario: body.fusoHorario,
            atualizadoEm: "2026-12-18T10:00:00Z",
          },
          descricao: body.descricao,
          objetivo: body.objetivo,
          criadoEm: "2026-12-18T10:00:00Z",
          instrumentoIds: body.instrumentoIds || [],
          estiloMusicalIds: body.estiloMusicalIds || [],
          atividades: [],
          agenda: [],
        }
        planos.set(body.publicId, alvo)
        status = 201
      } else if (parts[4] === "atividades") {
        if (metodo === "POST") {
          const vinculada = Boolean(body.exercicioPublicId)
          alvo.atividades.push({
            publicId: body.publicId,
            vinculada,
            exercicioPublicId: body.exercicioPublicId || null,
            exercicioDisponivel: vinculada,
            titulo: body.titulo || e.titulo,
            descricao: Object.hasOwn(body, "descricao")
              ? body.descricao
              : vinculada
                ? e.descricao
                : null,
            duracaoSegundos: Object.hasOwn(body, "duracaoSegundos")
              ? body.duracaoSegundos
              : vinculada
                ? e.duracaoSegundos
                : null,
            bpm: Object.hasOwn(body, "bpm") ? body.bpm : vinculada ? e.bpm : null,
            ordem: body.ordem,
          })
          status = 201
        } else if (parts[5] === "ordenacao")
          for (const item of body.itens)
            alvo.atividades.find((a) => a.publicId === item.publicId).ordem = item.ordem
        else if (metodo === "DELETE")
          alvo.atividades = alvo.atividades.filter((a) => a.publicId !== parts[5])
        else
          Object.assign(
            alvo.atividades.find((a) => a.publicId === parts[5]),
            body,
          )
        alvo.atividades.sort((a, b) => a.ordem - b.ordem)
      } else if (parts[4] === "agenda") {
        if (metodo === "POST") {
          alvo.agenda.push(body)
          status = 201
        } else if (metodo === "DELETE")
          alvo.agenda = alvo.agenda.filter((a) => a.publicId !== parts[5])
        else
          Object.assign(
            alvo.agenda.find((a) => a.publicId === parts[5]),
            body,
          )
      } else if (parts[4] === "instrumentos") alvo.instrumentoIds = body.ids
      else if (parts[4] === "estilos-musicais") alvo.estiloMusicalIds = body.ids
      else if (parts[4] === "arquivamento")
        alvo.plano.arquivadoEm = body.arquivado ? "2026-12-18T10:00:00Z" : null
      else if (metodo === "DELETE") alvo.excluido = true
      else Object.assign(alvo.plano, body)
      alvo.plano.versao = version()
      escritos.push({ metodo, rota: url.pathname, body, key })
      const resposta = {
        operacaoId: key,
        recursoPublicId: alvo.plano.publicId,
        status: status === 201 ? "CRIADO" : "OK",
      }
      operacoes.set(key, { status, body: resposta })
      return reply(status, resposta)
    })
    const page = await context.newPage()
    const erros = []
    page.on("pageerror", (e) => erros.push(e.message))
    page.on("dialog", (d) => d.accept())
    await page.goto(`http://127.0.0.1:${server.address().port}/qa/planos.html`)
    await page.getByRole("button", { name: "Novo plano", exact: true }).click()
    await page.getByLabel("Título do plano", { exact: true }).fill("Rotina no navegador")
    await page.getByLabel("Modalidade", { exact: true }).selectOption("3")
    await page.getByLabel("Fuso IANA", { exact: true }).fill("America/Sao_Paulo")
    await page.getByRole("button", { name: "Criar plano", exact: true }).click()
    await page.getByRole("button", { name: "Salvar plano", exact: true }).waitFor()
    const p = [...planos.values()][0]
    check(
      p.plano.tipoPlanoId === 3 && p.plano.fusoHorario === "America/Sao_Paulo",
      "Plano recorrente criado com fuso e sem sessoes",
    )
    await page.getByLabel("Título da atividade", { exact: true }).fill("Atividade livre")
    await page.getByRole("button", { name: "Adicionar atividade", exact: true }).click()
    await page
      .getByText("Atividade livre", { exact: true })
      .filter({ has: page.locator("xpath=self::strong") })
      .waitFor()
    await page.getByLabel("Exercício de referência", { exact: true }).selectOption(e.publicId)
    await page.getByRole("button", { name: "Adicionar atividade", exact: true }).click()
    await page.locator("strong").filter({ hasText: "Ficha de apoio" }).waitFor()
    check(
      p.atividades.length === 2 &&
        p.atividades[0].exercicioPublicId === null &&
        p.atividades[1].bpm === 60,
      "Livre e vinculada coexistem com sugestoes copiadas",
    )
    await page.getByLabel("Exercício de referência", { exact: true }).selectOption(e.publicId)
    await page
      .getByLabel("Usar sugestões de descrição, duração e BPM da ficha", { exact: true })
      .uncheck()
    await page.getByRole("button", { name: "Adicionar atividade", exact: true }).click()
    await page.waitForFunction(() => document.querySelectorAll("button").length > 0)
    await page.getByRole("button", { name: "Editar atividade", exact: true }).nth(2).waitFor()
    check(
      p.atividades.length === 3 &&
        p.atividades[2].bpm === null &&
        p.atividades[2].duracaoSegundos === null,
      "Mesmo exercicio aceita atividade distinta sem metas com null explicito",
    )
    const ids = p.atividades.map((a) => a.publicId)
    const ordenacaoConfirmada = page.waitForResponse(
      (r) =>
        r.url().endsWith("/atividades/ordenacao") &&
        r.request().method() === "PUT" &&
        r.status() === 200,
    )
    await page.getByRole("button", { name: "Mover atividade acima", exact: true }).nth(2).click()
    await ordenacaoConfirmada
    await page.getByRole("button", { name: "Editar atividade", exact: true }).nth(2).waitFor()
    check(
      p.atividades[1].publicId === ids[2] && p.atividades[2].publicId === ids[1],
      "Reordenacao conserva as identidades das atividades",
    )
    await page.getByLabel("Dia semanal", { exact: true }).selectOption("1")
    await page.getByRole("button", { name: "Adicionar regra", exact: true }).click()
    await page.getByRole("button", { name: "Editar regra", exact: true }).waitFor()
    await page.getByLabel("Horário local opcional", { exact: true }).fill("00:00:00")
    await page.getByRole("button", { name: "Adicionar regra", exact: true }).click()
    await page.getByRole("button", { name: "Editar regra", exact: true }).nth(1).waitFor()
    check(
      p.agenda.length === 2 && p.agenda[0].horario === null && p.agenda[1].horario === "00:00:00",
      "Horario livre e meia-noite permanecem slots distintos",
    )
    await page.getByLabel("Início da prévia", { exact: true }).fill("2026-12-21")
    await page.getByLabel("Dias da prévia", { exact: true }).fill("7")
    const before = escritos.length
    await page.getByRole("button", { name: "Atualizar prévia do calendário", exact: true }).click()
    const calendar = page.getByRole("region", { name: "Prévia do calendário", exact: true })
    await calendar.getByText(/2026-12-21.*Horário livre/).waitFor()
    await calendar.getByText(/2026-12-21.*00:00:00/).waitFor()
    check(
      escritos.length === before &&
        ![...escritos.map((x) => x.rota), ...leituras].some((x) =>
          /sessoes|materializar|conclusao/.test(x),
        ),
      "Abrir calendario nao envia escrita nem solicita materializacao de sessao",
    )
    check(
      (await page.getByText(/atividades concluídas/).count()) === 0 &&
        (await page.getByRole("button", { name: /Concluir sessão|Iniciar prática/ }).count()) === 0,
      "Editor define atividades sem implementar progresso da etapa 6",
    )
    await page.screenshot({ path: path.join(out, "planos-fixture.png"), fullPage: true })
    await page.setViewportSize({ width: 390, height: 844 })
    check(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      "Editor e calendario cabem no viewport movel",
    )
    await page.screenshot({ path: path.join(out, "planos-mobile-fixture.png"), fullPage: true })
    check(erros.length === 0, "Fluxo sem erros JavaScript")
    result.aprovado = true
  } catch (e) {
    result.erro = String(e).slice(0, 1800)
  } finally {
    await browser?.close()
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

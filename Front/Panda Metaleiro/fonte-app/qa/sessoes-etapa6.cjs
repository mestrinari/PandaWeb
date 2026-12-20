/* Chrome e componentes reais; somente o transporte HTTP usa fixtures sinteticas. */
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
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "Maestro-Sessoes-Browser-"))
  const build = path.join(tmp, "build")
  const out = path.join(root, "evidencias/sessoes-etapa6")
  await fs.mkdir(out, { recursive: true })
  const result = {
    aprovado: false,
    verificacoes: [],
    servicosRemotos: "Fixtures HTTP sinteticas; Firebase e SQL validados separadamente",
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
      "qa/vite-sessoes.config.ts",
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
      const mime = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html" }
      res.writeHead(200, { "Content-Type": mime[path.extname(file)] || "application/octet-stream" })
      res.end(data)
    } catch {
      res.writeHead(404).end()
    }
  })
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  const pid = "15b830a4-cec5-49cb-9888-0f812154d51b"
  const sessoes = new Map()
  const operacoes = new Map()
  const escritos = []
  const leituras = []
  let numero = 1
  let browser
  const stamp = "2026-12-18T14:00:00Z"
  const version = () => {
    const b = Buffer.alloc(8)
    b.writeBigUInt64BE(BigInt(++numero))
    return b.toString("base64")
  }
  function atualizar(d) {
    const s = d.sessao
    const feitas = d.atividades.filter((a) => a.concluidoEm).length
    s.finalizadoEm = feitas === d.atividades.length ? stamp : null
    s.estado = s.finalizadoEm ? "CONCLUIDA" : s.iniciadoEm ? "EM_ANDAMENTO" : "PENDENTE"
    const medidas = d.atividades.filter((a) => a.duracaoRealSegundos !== null)
    s.progresso = {
      total: 2,
      concluidas: feitas,
      pendentes: 2 - feitas,
      percentual: feitas * 50,
      duracaoPlanejadaConhecidaSegundos: 300,
      itensSemDuracaoPlanejada: 1,
      duracaoRealConhecidaSegundos: medidas.length
        ? medidas.reduce((sum, a) => sum + a.duracaoRealSegundos, 0)
        : null,
      itensSemMedicao: 2 - medidas.length,
      duracaoRelogioSegundos: s.finalizadoEm ? 0 : null,
      inconsistente: false,
    }
  }
  try {
    browser = await chromium.launch({
      executablePath:
        process.env.PANDA_CHROME || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
      headless: true,
    })
    const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } })
    await context.route("http://127.0.0.1:45996/**", async (route) => {
      const req = route.request()
      const url = new URL(req.url())
      const headers = {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "*",
        "Access-Control-Allow-Methods": "GET,POST,PATCH,PUT,OPTIONS",
      }
      const reply = (status, data) =>
        route.fulfill({
          status,
          headers,
          contentType: "application/json",
          body: JSON.stringify(data),
        })
      if (req.method() === "OPTIONS") return reply(200, {})
      if (req.headers().authorization !== "Bearer token-fixture-sessoes") return reply(401, {})
      const parts = url.pathname.split("/").filter(Boolean)
      const id = parts[3]
      if (req.method() === "GET") {
        leituras.push(url.pathname)
        if (url.pathname.endsWith("/calendario"))
          return reply(200, {
            dataInicio: url.searchParams.get("dataInicio"),
            dataFim: url.searchParams.get("dataFim"),
            itens: [...sessoes.values()].map((d) => ({
              planoPublicId: pid,
              tituloAtualPlano: "Rotina fixa",
              agendaPublicId: null,
              dataReferencia: d.sessao.dataReferencia,
              horarioPrevisto: null,
              fusoHorario: "America/Sao_Paulo",
              sessaoPublicId: d.sessao.publicId,
              estado: d.sessao.estado,
              previsao: false,
            })),
          })
        if (parts[2] === "planos-estudo")
          return reply(200, {
            plano: { publicId: pid, versao: "AAAAAAAAAAE=", fusoHorario: "America/Sao_Paulo" },
          })
        if (!id)
          return reply(200, {
            itens: [...sessoes.values()].map((d) => d.sessao),
            total: sessoes.size,
            pagina: 1,
            tamanho: 20,
          })
        return sessoes.has(id) ? reply(200, sessoes.get(id)) : reply(404, {})
      }
      const key = req.headers()["idempotency-key"]
      if (operacoes.has(key)) return reply(operacoes.get(key).status, operacoes.get(key).body)
      const body = req.postData() ? req.postDataJSON() : {}
      let d
      let status = 200
      if (parts[2] === "planos-estudo") {
        assert.equal(body.versaoPlanoEsperada, "AAAAAAAAAAE=")
        status = 201
        d = {
          sessao: {
            publicId: body.publicId,
            planoPublicId: pid,
            tituloAtualPlano: "Rotina fixa",
            dataReferencia: body.dataReferencia,
            horarioPrevisto: null,
            fusoHorario: "America/Sao_Paulo",
            iniciadoEm: null,
            finalizadoEm: null,
            versao: version(),
            estado: "PENDENTE",
          },
          criadoEm: stamp,
          atividades: [0, 1].map((i) => ({
            publicId: crypto.randomUUID(),
            planoAtividadePublicId: crypto.randomUUID(),
            exercicioPublicId: null,
            exercicioDisponivel: false,
            titulo: "Snapshot " + (i + 1),
            descricao: "Instrucoes preservadas",
            ordem: i + 1,
            duracaoPlanejadaSegundos: i ? null : 300,
            duracaoRealSegundos: null,
            bpmPlanejado: i ? null : 60,
            bpmRealizado: null,
            concluidoEm: null,
            observacao: null,
          })),
        }
        sessoes.set(body.publicId, d)
      } else {
        d = sessoes.get(id)
        if (!d) return reply(404, {})
        if (req.headers()["if-match"] !== '"' + d.sessao.versao + '"') return reply(412, {})
        if (parts[4] === "inicio") d.sessao.iniciadoEm ||= stamp
        else {
          const a = d.atividades.find((x) => x.publicId === parts[5])
          assert.ok(a, "Mutacao usa ID do snapshot")
          if (parts[6] === "medicao") Object.assign(a, body)
          else {
            a.concluidoEm = body.concluido ? stamp : null
            if (body.concluido) d.sessao.iniciadoEm ||= stamp
          }
        }
        d.sessao.versao = version()
      }
      atualizar(d)
      escritos.push({ metodo: req.method(), rota: url.pathname, body, key })
      const resposta = {
        operacaoId: key,
        recursoPublicId: d.sessao.publicId,
        status: status === 201 ? "CRIADO" : "OK",
      }
      operacoes.set(key, { status, body: resposta })
      return reply(status, resposta)
    })
    const page = await context.newPage()
    const erros = []
    page.on("pageerror", (e) => erros.push(e.message))
    await page.goto(`http://127.0.0.1:${server.address().port}/qa/sessoes.html`)
    await page.getByRole("region", { name: "Histórico de execuções", exact: true }).waitFor()
    await page.waitForFunction(() => document.readyState === "complete")
    check(escritos.length === 0, "Abrir calendario e historico nao cria sessoes")
    await page
      .getByRole("button", { name: "Materializar ou recuperar checklist", exact: true })
      .click()
    const checklist = page.getByRole("region", { name: "Checklist da execução", exact: true })
    await checklist.waitFor()
    let first = [...sessoes.values()][0]
    check(
      sessoes.size === 1 && first.atividades.every((a) => a.concluidoEm === null),
      "Acao explicita cria checklist pendente independente da definicao",
    )
    check(
      (await checklist.getByText(/Duração real conhecida: Não informada/).count()) === 1 &&
        first.atividades.every((a) => a.duracaoRealSegundos === null && a.bpmRealizado === null),
      "Metas nao viram medidas reais nem zero ficticio",
    )
    await page
      .getByRole("button", { name: "Registrar medidas desta atividade", exact: true })
      .first()
      .click()
    await page.getByLabel("Duração real em segundos", { exact: true }).fill("120")
    await page.getByLabel("BPM realizado", { exact: true }).fill("80")
    await page.getByLabel("Observação da prática", { exact: true }).fill("Pratica no navegador")
    await page.getByRole("button", { name: "Salvar medidas reais", exact: true }).click()
    await checklist.getByText(/Realizado: 120 s.*80 BPM/).waitFor()
    check(
      first.atividades[0].duracaoPlanejadaSegundos === 300 &&
        first.atividades[0].bpmPlanejado === 60 &&
        first.atividades[0].concluidoEm === null,
      "Salvar medidas preserva metas e nao conclui atividade",
    )
    await page
      .getByRole("button", { name: "Concluir atividade da execução", exact: true })
      .first()
      .click()
    await checklist.getByText("1 de 2 concluídas · 50%", { exact: true }).waitFor()
    check(
      escritos.at(-1).rota.includes(first.atividades[0].publicId) &&
        !escritos.at(-1).rota.includes(first.atividades[0].planoAtividadePublicId),
      "Conclusao endereca ID do snapshot e nao da definicao",
    )
    await page.getByRole("button", { name: "Concluir atividade da execução", exact: true }).click()
    await checklist.getByText("2 de 2 concluídas · 100%", { exact: true }).waitFor()
    check(first.sessao.finalizadoEm !== null, "Ultima atividade finaliza execucao e progresso")
    await page
      .getByRole("button", { name: "Reabrir atividade da execução", exact: true })
      .first()
      .click()
    await checklist.getByText("1 de 2 concluídas · 50%", { exact: true }).waitFor()
    check(
      first.sessao.finalizadoEm === null &&
        first.sessao.iniciadoEm !== null &&
        first.atividades[0].duracaoRealSegundos === 120,
      "Reabrir remove finalizacao e preserva inicio e medidas",
    )
    const before = escritos.length
    await page
      .getByRole("button", { name: "Abrir execução existente", exact: true })
      .first()
      .click()
    await checklist.getByText(/Realizado: 120 s.*80 BPM/).waitFor()
    check(
      escritos.length === before,
      "Abrir historico pelo calendario apenas le snapshot existente",
    )
    await page
      .getByRole("button", { name: "Materializar ou recuperar checklist", exact: true })
      .click()
    await checklist.getByText("0 de 2 concluídas · 0%", { exact: true }).waitFor()
    check(
      sessoes.size === 2 &&
        [...sessoes.values()][1].atividades.every(
          (a) => !a.concluidoEm && a.duracaoRealSegundos === null,
        ) &&
        first.atividades[0].duracaoRealSegundos === 120,
      "Nova execucao fixa limpa checklist sem apagar historico",
    )
    await page.screenshot({ path: path.join(out, "sessoes-fixture.png"), fullPage: true })
    await page.setViewportSize({ width: 390, height: 844 })
    check(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      "Checklist e historico cabem no viewport movel",
    )
    await page.screenshot({ path: path.join(out, "sessoes-mobile-fixture.png"), fullPage: true })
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

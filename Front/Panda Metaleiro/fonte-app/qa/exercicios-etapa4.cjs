/* Chrome real e componentes reais; somente o transporte HTTP e uma fixture local isolada. */
const { chromium } = require("playwright-core")
const fs = require("node:fs/promises")
const path = require("node:path")
const os = require("node:os")
const http = require("node:http")
const assert = require("node:assert/strict")
const { spawnSync } = require("node:child_process")
const crypto = require("node:crypto")
async function main() {
  const root = path.resolve(__dirname, "..")
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "Maestro-Exercicios-Browser-"))
  const build = path.join(tmp, "build")
  const out = path.join(root, "evidencias/exercicios-etapa4")
  await fs.mkdir(out, { recursive: true })
  const result = {
    aprovado: false,
    verificacoes: [],
    servicosRemotos: "HTTP fixture; nenhum projeto Firebase ou banco real chamado neste teste",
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
      "qa/vite-exercicios.config.ts",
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
  await fs.writeFile(path.join(out, "build-qa.txt"), compiled.stdout + compiled.stderr)
  assert.equal(compiled.status, 0)
  const server = http.createServer(async (req, res) => {
    try {
      let url = new URL(req.url, "http://local").pathname
      if (url.endsWith("/")) url += "index.html"
      const file = path.resolve(build, "." + decodeURIComponent(url))
      if (!file.startsWith(build + path.sep)) {
        res.writeHead(403).end()
        return
      }
      const content = await fs.readFile(file)
      const mime = {
        ".html": "text/html",
        ".js": "text/javascript",
        ".css": "text/css",
        ".svg": "image/svg+xml",
        ".png": "image/png",
        ".woff2": "font/woff2",
      }
      res.writeHead(200, { "Content-Type": mime[path.extname(file)] || "application/octet-stream" })
      res.end(content)
    } catch {
      res.writeHead(404).end()
    }
  })
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  const origem = `http://127.0.0.1:${server.address().port}`
  const fichas = new Map()
  const op = new Map()
  let version = 0
  let mutacoes = 0
  const externos = []
  let browser
  const novaVersao = () => {
    const b = Buffer.alloc(8)
    b.writeBigUInt64BE(BigInt(++version))
    return b.toString("base64")
  }
  const oficial = crypto.randomUUID()
  const music =
    '<score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes><note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><type>whole</type></note></measure></part></score-partwise>'
  fichas.set(oficial, {
    publicId: oficial,
    origem: "OFICIAL",
    codigo: "FIXTURE-OFICIAL",
    categoriaId: 1,
    titulo: "Partitura oficial fixture",
    descricao: null,
    objetivo: "Ler uma nota",
    duracaoSegundos: null,
    bpm: null,
    ativo: true,
    versao: novaVersao(),
    blocos: [
      {
        publicId: crypto.randomUUID(),
        tipoConteudoId: 3,
        titulo: "Partitura",
        conteudo: music,
        ordem: 1,
      },
    ],
  })
  function resumo(f) {
    const { blocos, objetivo, ...r } = f
    return { ...r, atualizadoEm: "2026-12-18T10:00:00Z" }
  }
  try {
    browser = await chromium.launch({
      executablePath:
        process.env.PANDA_CHROME || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
      headless: true,
    })
    const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } })
    await context.route("https://**/*", (route) => {
      externos.push(route.request().url())
      return route.abort()
    })
    await context.route("http://127.0.0.1:45998/**", async (route) => {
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
      if (req.headers().authorization !== "Bearer token-fixture-exercicios") return reply(401, {})
      if (url.pathname.endsWith("/provisionar")) return reply(200, {})
      if (url.pathname.includes("/catalogos/")) {
        const tipos = ["Texto", "Markdown", "MusicXML", "XML"]
        return reply(
          200,
          [1, 2, 3, 4].map((id) => ({
            id,
            nome: url.pathname.endsWith("tipos-conteudo") ? tipos[id - 1] : "Referencia " + id,
            codigo: "R" + id,
            descricao: null,
            ativo: true,
          })),
        )
      }
      const parts = url.pathname.split("/").filter(Boolean)
      const id = parts[3]
      let f = fichas.get(id)
      if (req.method() === "GET") {
        if (!id) {
          const itens = [...fichas.values()].filter(
            (f) =>
              !f.excluido &&
              (url.searchParams.get("origem") !== "pessoal" || f.origem === "PESSOAL"),
          )
          return reply(200, {
            itens: itens.map(resumo),
            total: itens.length,
            pagina: 1,
            tamanho: 20,
          })
        }
        if (!f || f.excluido) return reply(404, {})
        if (parts[4] === "conteudos") return reply(200, f.blocos)
        return reply(200, {
          ficha: resumo(f),
          objetivo: f.objetivo,
          criadoEm: "2026-12-18T10:00:00Z",
          instrumentoIds: f.instrumentoIds || [],
          estiloMusicalIds: f.estiloMusicalIds || [],
          conteudos: f.blocos.map(({ conteudo, ...b }) => b),
        })
      }
      const key = req.headers()["idempotency-key"]
      if (op.has(key)) return reply(op.get(key).status, op.get(key).data)
      const body = req.postData() ? req.postDataJSON() : {}
      if (f && req.headers()["if-match"] !== '"' + f.versao + '"') return reply(412, {})
      let target = id
      let status = 200
      if (!id) {
        target = body.publicId
        f = {
          ...body,
          origem: "PESSOAL",
          codigo: null,
          ativo: true,
          versao: novaVersao(),
          blocos: [],
        }
        fichas.set(target, f)
        status = 201
      } else if (parts[4] === "copias") {
        target = body.publicId
        f = structuredClone(f)
        f.publicId = target
        f.origem = "PESSOAL"
        f.codigo = null
        f.blocos.forEach((b) => {
          b.publicId = crypto.randomUUID()
        })
        fichas.set(target, f)
        status = 201
      } else if (parts[4] === "conteudos") {
        if (req.method() === "POST") {
          f.blocos.push(body)
          status = 201
        } else if (parts[5] === "ordenacao") {
          for (const item of body.itens)
            f.blocos.find((b) => b.publicId === item.publicId).ordem = item.ordem
        } else if (req.method() === "DELETE")
          f.blocos = f.blocos.filter((b) => b.publicId !== parts[5])
        else
          Object.assign(
            f.blocos.find((b) => b.publicId === parts[5]),
            body,
          )
        f.blocos.sort((a, b) => a.ordem - b.ordem)
      } else if (req.method() === "DELETE") f.excluido = true
      else Object.assign(f, body)
      f.versao = novaVersao()
      mutacoes++
      const data = {
        operacaoId: key,
        recursoPublicId: target,
        status: status === 201 ? "CRIADO" : "OK",
      }
      op.set(key, { status, data })
      return reply(status, data)
    })
    const page = await context.newPage()
    const erros = []
    page.on("pageerror", (e) => erros.push(e.message))
    page.on("dialog", (d) => d.accept())
    await page.goto(origem + "/qa/exercicios.html")
    await page.getByRole("button", { name: "Nova ficha pessoal", exact: true }).click()
    await page.getByLabel("Título da ficha", { exact: true }).fill("Minha ficha no Chrome")
    await page.getByRole("button", { name: "Criar ficha", exact: true }).click()
    await page.getByRole("button", { name: "Salvar metadados", exact: true }).waitFor()
    let pessoal = [...fichas.values()].find((f) => f.origem === "PESSOAL")
    check(
      pessoal && pessoal.bpm === null && pessoal.codigo === null,
      "Criacao pessoal sem inventar BPM ou codigo oficial",
    )
    const texto = '<img src="https://evil.invalid/x" onerror="alert(1)">\nTexto seguro'
    await page.getByLabel("Título do material", { exact: true }).fill("Texto literal")
    await page.getByLabel("Conteúdo do material", { exact: true }).fill(texto)
    await page.getByRole("button", { name: "Adicionar material", exact: true }).click()
    await page.getByRole("heading", { name: "Texto literal", exact: true }).waitFor()
    check(
      (await page.locator("article img,article script,article iframe").count()) === 0,
      "Texto puro nao cria elementos HTML executaveis",
    )
    await page.getByLabel("Título do material", { exact: true }).fill("Markdown seguro")
    await page.getByLabel("Tipo de material", { exact: true }).selectOption("2")
    await page
      .getByLabel("Conteúdo do material", { exact: true })
      .fill(
        "**Destaque** [Seguro](https://example.org) [Ruim](javascript:alert) <script>alert(1)</script>",
      )
    await page.getByRole("button", { name: "Adicionar material", exact: true }).click()
    await page.getByRole("heading", { name: "Markdown seguro", exact: true }).waitFor()
    check(
      (await page.locator("article strong").innerText()) === "Destaque" &&
        (await page.locator("article a").count()) === 1 &&
        (await page.locator("article script").count()) === 0,
      "Markdown seguro com link permitido e sem javascript ou HTML executavel",
    )
    const idsAntes = pessoal.blocos.map((b) => b.publicId)
    const versionAntes = pessoal.versao
    await page.getByRole("button", { name: "Mover material acima", exact: true }).nth(1).click()
    await page.waitForFunction(
      () => document.querySelector("article h4")?.textContent === "Markdown seguro",
    )
    check(
      pessoal.versao !== versionAntes &&
        pessoal.blocos[0].publicId === idsAntes[1] &&
        pessoal.blocos[1].publicId === idsAntes[0],
      "Reordenacao preserva PublicIds e usa versao da raiz",
    )
    const antesPdf = mutacoes
    await page.evaluate(() => {
      window.print = () => {
        document.documentElement.dataset.pdf = "sim"
      }
    })
    await page.getByRole("button", { name: "Exportar ficha PDF", exact: true }).click()
    await page.locator('html[data-pdf="sim"]').waitFor()
    const impresso = (await page.locator(".anotacoes-impressao").innerText()).includes(
      "Minha ficha no Chrome",
    )
    await fs.writeFile(
      path.join(out, "ficha-fixture.pdf"),
      await page.pdf({ format: "A4", printBackground: true }),
    )
    check(mutacoes === antesPdf && impresso, "PDF contem ficha autorizada e nao realiza escrita")
    await page.evaluate(() => window.dispatchEvent(new Event("afterprint")))
    await page.getByRole("button", { name: /Partitura oficial fixture · Oficial/ }).click()
    await page.getByRole("button", { name: "Visualizar partitura", exact: true }).click()
    await page.locator("article svg").first().waitFor({ timeout: 30000 })
    check(true, "MusicXML valido renderizado em SVG pelo adaptador existente")
    await page.getByRole("button", { name: "Criar cópia pessoal", exact: true }).click()
    await page.getByRole("button", { name: "Salvar metadados", exact: true }).waitFor()
    const copiada = [...fichas.values()].find(
      (f) => f.origem === "PESSOAL" && f.titulo === "Partitura oficial fixture",
    )
    check(
      copiada &&
        copiada.publicId !== oficial &&
        copiada.codigo === null &&
        copiada.blocos[0].publicId !== fichas.get(oficial).blocos[0].publicId,
      "Copia oficial abre ficha pessoal com novas identidades",
    )
    await page.screenshot({ path: path.join(out, "exercicios-fixture.png"), fullPage: true })
    await page.setViewportSize({ width: 390, height: 844 })
    check(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      "Ficha e materiais sem transbordamento horizontal no celular",
    )
    await page.screenshot({ path: path.join(out, "exercicios-mobile-fixture.png"), fullPage: true })
    check(externos.length === 0, "Materiais e renderer nao buscaram recursos externos")
    check(erros.length === 0, "Fluxo de interface sem erros JavaScript")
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

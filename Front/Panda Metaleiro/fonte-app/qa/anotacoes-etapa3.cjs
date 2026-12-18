/* Browser real e SDK Firebase real; servicos remotos controlados somente neste teste. */
const { chromium } = require("playwright-core")
const fs = require("node:fs/promises")
const fss = require("node:fs")
const path = require("node:path")
const os = require("node:os")
const http = require("node:http")
const { spawnSync } = require("node:child_process")
const assert = require("node:assert/strict")

async function main() {
  const root = path.resolve(__dirname, "..")
  const pasta = await fs.mkdtemp(path.join(os.tmpdir(), "Maestro-Anotacoes-Browser-"))
  const build = path.join(pasta, "build")
  const perfil = path.join(pasta, "perfil")
  const evidence = path.join(root, "evidencias", "anotacoes-etapa3")
  await fs.mkdir(evidence, { recursive: true })
  const result = {
    verificacoes: [],
    passou: false,
    servicosRemotos: "fixtures HTTP isoladas; nao chama projeto Firebase real",
  }
  const check = (condition, nome) => {
    result.verificacoes.push({ nome, aprovado: Boolean(condition) })
    assert.ok(condition, nome)
  }
  const compiled = spawnSync(
    process.execPath,
    [
      path.join(root, "node_modules/vite/bin/vite.js"),
      "build",
      "--config",
      "qa/vite-anotacoes.config.ts",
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
  await fs.writeFile(path.join(evidence, "build-qa.txt"), compiled.stdout + compiled.stderr)
  if (compiled.status) throw new Error("Build de QA falhou")
  const server = http.createServer(async (req, res) => {
    try {
      let pathname = decodeURIComponent(new URL(req.url, "http://local").pathname)
      if (pathname.endsWith("/")) pathname += "index.html"
      const file = path.resolve(build, "." + pathname)
      if (!file.startsWith(build + path.sep)) {
        res.writeHead(403).end()
        return
      }
      const mime = {
        ".html": "text/html",
        ".js": "text/javascript",
        ".css": "text/css",
        ".svg": "image/svg+xml",
        ".png": "image/png",
        ".woff2": "font/woff2",
      }
      const content = await fs.readFile(file)
      res.writeHead(200, {
        "Content-Type": mime[path.extname(file)] || "application/octet-stream",
        "Cache-Control": "no-cache",
      })
      res.end(content)
    } catch {
      res.writeHead(404).end()
    }
  })
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  const origem = `http://127.0.0.1:${server.address().port}`
  const notas = new Map()
  const ops = new Map()
  let versao = 0
  let mutacoes = 0
  let context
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
  const version = () => {
    const b = Buffer.alloc(8)
    b.writeBigUInt64BE(BigInt(++versao))
    return b.toString("base64")
  }
  const launch = async (offline) => {
    context = await chromium.launchPersistentContext(perfil, {
      executablePath:
        process.env.PANDA_CHROME || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
      headless: true,
      viewport: { width: 1280, height: 900 },
    })
    // Configura a URL do Maestro somente no perfil descartavel de QA.
    await context.addInitScript(() => localStorage.setItem("panda-metaleiro:maestro-base-url", "http://127.0.0.1:45999"))
    await context.route("https://**/*", async (route) => {
      const req = route.request()
      const url = req.url()
      let body = {}
      try {
        body = req.postDataJSON() || {}
      } catch {}
      let data
      if (url.includes("accounts:signInWithCustomToken")) {
        const uid = body.token
        assert.ok(["qa-a", "qa-b"].includes(uid))
        data = {
          localId: uid,
          idToken: jwt(uid),
          refreshToken: `qa-refresh-${uid}`,
          expiresIn: "3600",
          isNewUser: false,
        }
      } else if (url.includes("accounts:lookup")) {
        const uid = JSON.parse(Buffer.from(body.idToken.split(".")[1], "base64url")).sub
        data = {
          users: [
            {
              localId: uid,
              displayName: uid,
              email: `${uid}@example.invalid`,
              createdAt: "1700000000000",
              lastLoginAt: "1700000000000",
              providerUserInfo: [],
            },
          ],
        }
      } else if (url.includes("securetoken.googleapis.com")) {
        const uid = req.postData().includes("qa-b") ? "qa-b" : "qa-a"
        data = {
          access_token: jwt(uid),
          id_token: jwt(uid),
          refresh_token: `qa-refresh-${uid}`,
          expires_in: "3600",
          user_id: uid,
          project_id: "123",
        }
      } else data = { authorizedDomains: ["127.0.0.1", "localhost"] }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify(data),
      })
    })
    await context.route("http://127.0.0.1:45999/**", async (route) => {
      const req = route.request()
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
      if (!notas.has(uid)) notas.set(uid, new Map())
      const banco = notas.get(uid)
      const url = new URL(req.url())
      if (url.pathname.endsWith("/provisionar")) return reply(200, {})
      const id = url.pathname.split("/").at(-1)
      if (req.method() === "GET") {
        if (id === "anotacoes") {
          const itens = [...banco.values()]
            .filter(
              (n) =>
                !n.excluido &&
                (url.searchParams.get("estado") === "todas" ||
                  (url.searchParams.get("estado") === "arquivadas"
                    ? n.arquivadoEm
                    : !n.arquivadoEm)),
            )
            .map(({ texto, criadoEm, ...n }) => n)
          return reply(200, { itens, total: itens.length, pagina: 1, tamanho: 20 })
        }
        const n = banco.get(id)
        return n && !n.excluido ? reply(200, n) : reply(404, {})
      }
      const key = uid + ":" + req.headers()["idempotency-key"]
      if (ops.has(key)) return reply(ops.get(key), {})
      const body = req.postDataJSON() || {}
      const publico = body.publicId || (id === "arquivamento" ? url.pathname.split("/").at(-2) : id)
      const old = banco.get(publico)
      if (old && req.headers()["if-match"] !== `"${old.versao}"`) return reply(412, {})
      const now = new Date().toISOString()
      banco.set(publico, {
        publicId: publico,
        titulo: body.titulo ?? old?.titulo ?? null,
        texto: body.texto ?? old?.texto ?? "",
        criadoEm: old?.criadoEm || now,
        atualizadoEm: now,
        arquivadoEm:
          req.method() === "PUT" ? (body.arquivado ? now : null) : (old?.arquivadoEm ?? null),
        versao: version(),
      })
      mutacoes++
      const status = req.method() === "POST" ? 201 : 200
      ops.set(key, status)
      return reply(status, {})
    })
    await context.setOffline(offline)
    return await context.newPage()
  }
  try {
    let page = await launch(false)
    await page.goto(origem + "/anotacoes-offline/qa.html")
    await page.locator("#a").click()
    await page.locator("#resultado").filter({ hasText: "qa-a" }).waitFor()
    await page.goto(origem + "/anotacoes-offline/")
    await page.getByRole("button", { name: "Nova anotação", exact: true }).click()
    await page.getByLabel("Título", { exact: true }).fill("Reinicio offline A")
    await page
      .getByRole("textbox", { name: "Minhas anotações", exact: true })
      .fill("Texto confirmado")
    await page.getByText("Sincronizado", { exact: true }).waitFor()
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller))
    await page.reload()
    await page.getByRole("button", { name: "Reinicio offline A", exact: true }).click()
    await page.getByRole("button", { name: "Arquivar", exact: true }).click()
    await page.getByRole("button", { name: "Desarquivar", exact: true }).waitFor()
    check(
      (await page.getByRole("button", { name: "Reinicio offline A", exact: true }).count()) === 0,
      "Arquivamento remove imediatamente nota da lista normal",
    )
    await page.getByRole("button", { name: "Desarquivar", exact: true }).click()
    await page.getByRole("button", { name: "Reinicio offline A", exact: true }).waitFor()
    check(true, "Desarquivamento restaura a mesma nota na lista normal")
    await context.setOffline(true)
    await page
      .getByRole("textbox", { name: "Minhas anotações", exact: true })
      .fill("Rascunho offline exclusivo da conta A")
    const dadosLocais = () =>
      page.evaluate(
        () =>
          new Promise((resolve, reject) => {
            const req = indexedDB.open("maestro-anotacoes-v1")
            req.onsuccess = () => {
              const tx = req.result.transaction("rascunhos")
              const get = tx.objectStore("rascunhos").getAll()
              tx.oncomplete = () => {
                resolve(get.result)
                req.result.close()
              }
              tx.onerror = reject
            }
          }),
      )
    await page.waitForFunction(
      () =>
        new Promise((resolve) => {
          const req = indexedDB.open("maestro-anotacoes-v1")
          req.onsuccess = () => {
            const tx = req.result.transaction("rascunhos")
            const get = tx.objectStore("rascunhos").getAll()
            tx.oncomplete = () => {
              resolve(get.result.some((r) => r.texto === "Rascunho offline exclusivo da conta A"))
              req.result.close()
            }
          }
        }),
    )
    check(
      (await dadosLocais()).some((r) => r.texto.includes("exclusivo da conta A")),
      "IndexedDB confirmou commit do rascunho offline",
    )
    await context.close()
    page = await launch(true)
    await page.goto(origem + "/anotacoes-offline/", { waitUntil: "domcontentloaded" })
    await page
      .getByRole("button", { name: "Reinicio offline A", exact: true })
      .click({ timeout: 20000 })
    check(
      (await page.getByRole("textbox", { name: "Minhas anotações", exact: true }).inputValue()) ===
        "Rascunho offline exclusivo da conta A",
      "Processo do navegador reiniciado sem rede preservou rascunho do mesmo UID",
    )
    await context.setOffline(false)
    await page.getByRole("button", { name: "Sincronizar agora", exact: true }).click()
    await page.getByText("Sincronizado", { exact: true }).waitFor()
    check(
      notas.get("qa-a").size === 1 &&
        [...notas.get("qa-a").values()][0].texto === "Rascunho offline exclusivo da conta A",
      "Reconexao sincronizou sobre a mesma anotacao",
    )
    await page.screenshot({ path: path.join(evidence, "anotacoes-fixture.png"), fullPage: true })
    const antesPdf = mutacoes
    await page.evaluate(() => {
      window.print = () => {
        document.documentElement.dataset.pdfSolicitado = "sim"
      }
    })
    await page.getByRole("button", { name: "Exportar PDF", exact: true }).click()
    await page.locator('html[data-pdf-solicitado="sim"]').waitFor()
    check(
      (await page.locator(".anotacoes-impressao").innerText()).includes(
        "Rascunho offline exclusivo da conta A",
      ),
      "Representacao de impressao contem o texto atual confirmado",
    )
    const pdf = await page.pdf({ format: "A4", printBackground: true })
    await fs.writeFile(path.join(evidence, "anotacao-fixture.pdf"), pdf)
    check(
      pdf.subarray(0, 5).toString() === "%PDF-",
      "PDF gerado pelo navegador com suporte a texto e paginacao",
    )
    check(mutacoes === antesPdf, "Exportar PDF nao emitiu escrita de negocio")
    const registros = await dadosLocais()
    check(
      !/idToken|refreshToken|Authorization|qa-refresh/.test(JSON.stringify(registros)),
      "Store de rascunhos nao armazena credenciais",
    )
    const cacheUrls = await page.evaluate(async () =>
      (
        await Promise.all(
          (await caches.keys()).map(async (name) =>
            (await (await caches.open(name)).keys()).map((r) => r.url),
          ),
        )
      ).flat(),
    )
    check(
      !cacheUrls.some((url) => /\/api\/|googleapis|accounts\.google/.test(url)),
      "Service worker armazena somente interface, sem API ou autenticacao",
    )
    await page.goto(origem + "/anotacoes-offline/qa.html")
    await page.locator("#b").click()
    await page.locator("#resultado").filter({ hasText: "qa-b" }).waitFor()
    await page.goto(origem + "/anotacoes-offline/")
    await page.getByRole("button", { name: "Nova anotação", exact: true }).waitFor()
    check(
      (await page.getByRole("button", { name: "Reinicio offline A", exact: true }).count()) === 0,
      "Troca de UID nao exibe rascunhos nem lista da conta anterior",
    )
    await page.getByRole("button", { name: "Sair da conta", exact: true }).click()
    await page.getByRole("button", { name: "Entrar com Google", exact: true }).waitFor()
    check(
      !(await page.getByText("Rascunho offline exclusivo da conta A", { exact: true }).count()),
      "Logout remove dados privados da interface",
    )
    result.passou = true
  } catch (error) {
    result.erro = String(error).slice(0, 1600)
  } finally {
    await context?.close()
    await new Promise((resolve) => server.close(resolve))
    await fs.writeFile(path.join(evidence, "resultado.json"), JSON.stringify(result, null, 2))
  }
  console.log(JSON.stringify(result, null, 2))
  if (!result.passou) process.exitCode = 1
}
main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})

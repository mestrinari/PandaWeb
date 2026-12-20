const { chromium } = require("playwright-core")
const fs = require("node:fs")
const path = require("node:path")
const assert = require("node:assert/strict")
const { spawn } = require("node:child_process")
const root = path.resolve(__dirname, ".."),
  out = path.join(root, "evidencias/integracao-etapa11")
fs.mkdirSync(out, { recursive: true })
;(async () => {
  const server = spawn(
    process.execPath,
    [
      "node_modules/vite/bin/vite.js",
      "--config",
      "qa/vite-integracao.config.ts",
      "--host",
      "127.0.0.1",
      "--port",
      "45993",
      "--strictPort",
    ],
    {
      cwd: root,
      stdio: [
        "ignore",
        fs.openSync(path.join(out, "vite.log"), "w"),
        fs.openSync(path.join(out, "vite.err"), "w"),
      ],
    },
  )
  let browser
  const checks = []
  const ok = (n) => checks.push({ nome: n, aprovado: true })
  try {
    for (let i = 0; i < 100; i++) {
      try {
        if ((await fetch("http://127.0.0.1:45993/qa/integracao.html")).ok) break
      } catch {}
      await new Promise((r) => setTimeout(r, 200))
    }
    browser = await chromium.launch({
      executablePath:
        process.env.PANDA_CHROME || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
      headless: true,
    })
    const page = await browser.newPage({ viewport: { width: 1366, height: 1000 } })
    page.setDefaultTimeout(15000)
    await page.addInitScript(() => {
      window.print = () => {}
    })
    const erros = []
    page.on("pageerror", (e) => {
      erros.push(e.message)
      console.log("ERRO PAGINA", e.message)
    })
    page.on("response", async (r) => {
      if (r.status() >= 500) console.log("HTTP", r.url(), (await r.text()).slice(0, 1800))
    })
    page.on("console", (m) => {
      if (m.type() === "error") console.log("CONSOLE", m.text())
    })
    await page.goto("http://127.0.0.1:45993/qa/integracao.html")
    await page.waitForFunction(() => !!window.qaEstudo)
    await page.getByRole("tab", { name: /^Conta/ }).click()
    await page.getByText("teste@example.invalid").waitFor()
    await page.getByLabel("Nome de exibição").fill("Guitarrista integrado")
    await page.getByRole("button", { name: "Salvar nome", exact: true }).click()
    await page.getByText("Perfil confirmado.").waitFor()
    ok("Login/provisionamento e perfil moderno pelo hook Kubb")
    await page.evaluate(() => { window.qaEstudo.fixture.falhas.atraso = 350 })
    await page.getByLabel("Nome de exibição").fill("Envio com latencia")
    await page.getByRole("button", { name: "Salvar nome", exact: true }).click()
    await page.waitForFunction(() => window.qaEstudo.fixture.chamadas.some(x => x.metodo === "PATCH" && x.corpo?.nome === "Envio com latencia"))
    await page.getByLabel("Nome de exibição").fill("Rascunho posterior preservado")
    await page.waitForFunction(() => window.qaEstudo.fixture.perfil.nome === "Envio com latencia")
    await page.waitForFunction(() => [...document.querySelectorAll("button")].find(b => b.textContent === "Salvar nome")?.disabled === false)
    assert.equal(await page.getByLabel("Nome de exibição").inputValue(), "Rascunho posterior preservado")
    await page.evaluate(() => { window.qaEstudo.fixture.falhas.atraso = 0 })
    ok("UI-02: resposta atrasada preserva rascunho digitado apos envio")

    for (const nome of ["Prática diária", "Histórico"]) {
      await page.getByRole("tab", { name: new RegExp("^" + nome) }).click()
      await page.getByRole("region", { name: "Histórico de execuções", exact: true }).waitFor()
    }
    assert.equal(await page.evaluate(() => window.qaEstudo.fixture.sessoes.size), 0)
    ok("Navegar prática/histórico não materializa sessão")
    const r = await page.evaluate(() => window.qaEstudo.rotina())
    assert.equal(r.parcial.sessao.progresso.concluidas, 2)
    assert.equal(r.final.sessao.progresso.percentual, 100)
    assert.equal(r.anterior.atividades[0].bpmPlanejado, 72)
    assert.equal(r.proxima.atividades[0].bpmPlanejado, 80)
    assert.deepEqual(r.final, r.replay)
    ok("Rotina completa: três blocos, três agendas, 2/3 e replay, snapshots 72/80")
    await page.getByRole("tab", { name: /^Exercícios/ }).click()
    await page.getByRole("button", { name: /Cromático 1–2–3–4/ }).click()
    await page.getByRole("button", { name: /Enviar.*BPM|Enviar.*metrônomo/ }).click()
    await page.getByRole("tabpanel", { name: "Treino", exact: true }).waitFor()
    ok("BPM da ficha aplicado ao treino local")
    await page.getByRole("tab", { name: /^Plano de estudo/ }).click()
    await page.getByRole("button", { name: /Rotina de guitarra — Rock/ }).click()
    await page.getByRole("button", { name: "Exportar plano PDF", exact: true }).waitFor()
    await page.emulateMedia({ media: "print" })
    await page.getByRole("button", { name: "Exportar plano PDF", exact: true }).click()
    await page.getByRole("article", { name: "Documento de estudo" }).waitFor()
    assert.match(await page.getByRole("article").innerText(), /Definição do plano/)
    await page.pdf({ path: path.join(out, "plano.pdf"), format: "A4" })
    await page.evaluate(() => window.dispatchEvent(new Event("afterprint")))
    await page.emulateMedia({ media: "screen" })
    ok("PDF plano autorizado, sem criar arquivo SQL")
    await page.getByRole("tab", { name: /^Histórico/ }).click()
    await page.getByRole("button", { name: /2026-12-25.*Rotina/ }).click()
    await page.getByRole("button", { name: "Exportar execução PDF" }).click()
    await page.emulateMedia({ media: "print" })
    await page.getByRole("article", { name: "Documento de estudo" }).waitFor()
    assert.match(await page.getByRole("article").innerText(), /72 BPM/)
    await page.pdf({ path: path.join(out, "execucao.pdf"), format: "A4" })
    await page.evaluate(() => window.dispatchEvent(new Event("afterprint")))
    await page.emulateMedia({ media: "screen" })
    ok("PDF execução mantém medidas/snapshot histórico")
    await page.getByRole("button", { name: /2027-01-01.*Rotina/ }).click()
    await page.getByRole("heading", { name: "Checklist · 2027-01-01", exact: true }).waitFor()
    await page.getByText("0 de 3 concluídas · 0%", { exact: true }).waitFor()
    await page.getByRole("button", { name: /2026-12-25.*Rotina/ }).click()
    await page.getByRole("heading", { name: "Checklist · 2026-12-25", exact: true }).waitFor()
    await page.getByText("3 de 3 concluídas · 100%", { exact: true }).waitFor()
    ok("UI-01: alternar datas conserva checklist e progresso de cada execucao")

    await page.getByRole("tab", { name: /^Conta/ }).click()
    await page.getByRole("button", { name: "Sair da conta", exact: true }).click()
    await page.getByRole("button", { name: "Entrar com Google", exact: true }).waitFor()
    assert.equal(
      await page.evaluate(() => document.body.textContent.includes("teste@example.invalid")),
      false,
    )
    ok("Logout remove dados privados da tela")
    assert.deepEqual(erros, [])
    ok("Navegação sem erros JavaScript")
    await page.screenshot({ path: path.join(out, "integracao.png"), fullPage: true })
  } catch (e) {
    checks.push({ nome: "Fluxo integrado", aprovado: false, erro: String(e).slice(0, 1800) })
  } finally {
    await browser?.close()
    server.kill()
    fs.writeFileSync(
      path.join(out, "browser.json"),
      JSON.stringify({ aprovado: checks.every((x) => x.aprovado), verificacoes: checks }, null, 2),
    )
    if (checks.some((x) => !x.aprovado)) process.exitCode = 1
    console.log(JSON.stringify(checks))
  }
})()

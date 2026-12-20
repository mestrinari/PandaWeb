const fs = require("node:fs")
const path = require("node:path")
const { chromium } = require("playwright-core")
;(async () => {
  const out = path.resolve("evidencias/youtube-nkR0YHIu-n4")
  const browser = await chromium.launch({ executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", headless: true })
  const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } })
  const errors = []
  page.on("pageerror", e => errors.push(e.message))
  try {
    await page.goto("http://127.0.0.1:8787")
    await page.locator("#abrir-tutor").click()
    await page.getByLabel("Fonte de entrada de áudio").selectOption("youtube")
    await page.getByLabel("Link do YouTube").fill("https://www.youtube.com/watch?v=nkR0YHIu-n4")
    const received = page.waitForEvent("download", { timeout: 120000 })
    await page.getByRole("button", { name: "Direto .WAV", exact: true }).click()
    const downloaded = await received
    const downloadedPath = await downloaded.path()
    const bytes = fs.statSync(downloadedPath).size
    if (bytes <= 32*1024*1024) throw Error("Arquivo nao supera o limite anterior")
    await page.getByText(downloaded.suggestedFilename(), { exact: true }).waitFor({ timeout: 60000 })
    await page.screenshot({ path: path.join(out, "navegador-youtube.png"), fullPage: true })
    console.log("YouTube pelo navegador: download real e take completo carregado, " + bytes + " bytes")
    await page.getByRole("tab", { name: /Stems \(Demucs\)/ }).click()
    const button = page.getByRole("button", { name: "Separar Instrumentos", exact: true })
    if (!(await button.isEnabled())) throw Error("Separacao indisponivel")
    const submitted = page.waitForResponse(r => r.url().endsWith("/api/musica/v1/jobs") && r.request().method() === "POST", { timeout: 120000 })
    await button.click()
    const response = await submitted
    if (response.status() !== 202) throw Error("Job nao foi aceito: " + response.status())
    const job = await response.json()
    console.log("Separacao real pela UI: " + job.id)
    await page.getByText(/6 arquivos prontos/).waitFor({ timeout: 300000 })
    await page.screenshot({ path: path.join(out, "navegador-stems-concluidos.png"), fullPage: true })
    const checked = await page.request.get("http://127.0.0.1:8787/api/musica/v1/jobs/" + job.id)
    const final = await checked.json()
    if (final.estado !== "concluido" || final.resultado.stems.itens.length !== 6) throw Error("Seis stems nao confirmados")
    if (errors.length) throw Error(errors.join("\n"))
    fs.writeFileSync(path.join(out, "navegador.json"), JSON.stringify({ aprovado: true, origem: "http://127.0.0.1:8787", downloadYoutubeReal: true, nomeDownload: downloaded.suggestedFilename(), bytes, takeCompletoCarregado: true, separacaoRealPelaInterface: true, job: final, errosJavaScript: errors }, null, 2))
    console.log("APROVADO: YouTube -> take -> seis stems pela interface real, sem mocks.")
  } catch (e) {
    await page.screenshot({ path: path.join(out, "navegador-erro.png"), fullPage: true })
    console.log((await page.locator("body").innerText()).slice(-1800))
    throw e
  } finally { await browser.close() }
})().catch(e => { console.error(e); process.exitCode = 1 })

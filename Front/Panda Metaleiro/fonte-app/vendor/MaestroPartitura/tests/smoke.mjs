import assert from "node:assert/strict"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { createServer } from "node:http"
import { createRequire } from "node:module"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { chromium } from "playwright-core"
import webpack from "webpack"

const require = createRequire(import.meta.url)
const React = require("react")
const { renderToString } = require("react-dom/server")
const { Partitura } = require("../dist/Partitura.js")
const root = fileURLToPath(new URL("../", import.meta.url))
const xml = await readFile(join(root, "example/escala-do.musicxml"), "utf8")
const mxl = await readFile(join(root, "example/escala-do.mxl"))
const checks = []
const pass = (label) => {
  checks.push(label)
  console.log("OK:", label)
}

// Importar e executar SSR não deve exigir window, document ou o motor.
const markup = renderToString(React.createElement(Partitura, { source: xml }))
assert.ok(markup.includes("data-partitura-renderer"))
pass("SSR sem DOM do navegador")

const temp = await mkdtemp(join(tmpdir(), "maestro-partitura-"))
let browser
let server
try {
  await new Promise((resolvePromise, reject) => {
    webpack(
      {
        mode: "development",
        devtool: false,
        entry: join(root, "tests/harness.cjs"),
        output: { path: temp, filename: "harness.js" },
        performance: { hints: false },
      },
      (error, stats) => {
        if (error || stats?.hasErrors())
          reject(error || new Error(stats.toString({ errors: true })))
        else resolvePromise()
      },
    )
  })
  const bundle = await readFile(join(temp, "harness.js"))
  server = createServer((req, res) => {
    if (req.url === "/harness.js") {
      res.setHeader("Content-Type", "application/javascript")
      res.end(bundle)
    } else if (req.url === "/test.musicxml" || req.url === "/slow.musicxml") {
      res.setHeader("Content-Type", "application/xml")
      if (req.url === "/slow.musicxml") {
        setTimeout(() => res.end(xml.replace("Escala de Dó maior", "Resposta antiga")), 750)
      } else res.end(xml)
    } else if (req.url === "/test.mxl") {
      res.setHeader("Content-Type", "application/vnd.recordare.musicxml")
      res.end(mxl)
    } else {
      res.setHeader("Content-Type", "text/html; charset=utf-8")
      res.end(
        '<!doctype html><html><head><meta charset="utf-8"></head><body><div id="root"></div><script src="/harness.js"></script></body></html>',
      )
    }
  })
  await new Promise((r) => server.listen(0, "127.0.0.1", r))
  const executablePath = process.env.CHROMIUM_PATH || undefined
  browser = await chromium.launch({
    headless: true,
    executablePath,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  })
  console.log("Chromium:", browser.version())
  const page = await browser.newPage({ viewport: { width: 1000, height: 900 } })
  const pageErrors = []
  page.on("pageerror", (error) => pageErrors.push(error.message))
  page.on("console", (message) => {
    if (message.type() === "error") console.error("Browser:", message.text())
  })
  await page.goto("http://127.0.0.1:" + server.address().port)
  await page.waitForFunction(() => typeof window.mount === "function")

  const mount = (props, layout) =>
    page.evaluate(({ props, layout }) => window.mount(props, layout), { props, layout })
  const host = page.locator("[data-partitura-renderer]")
  const waitSvg = () =>
    page.waitForFunction(() => {
      const el = document.querySelector("[data-partitura-renderer] svg")
      return el && el.querySelectorAll(".vf-stavenote").length >= 8
    })

  await mount({ source: xml })
  await waitSvg()
  assert.equal(await page.evaluate(() => window.readyCount), 1)
  assert.ok((await host.innerText()).includes("Escala de Dó maior"))
  pass("MusicXML bruto → SVG, oito notas e título, React StrictMode")

  const count = await page.evaluate(() => window.renderCount)
  await mount({ source: xml, zoom: 1.4 })
  await page.waitForFunction((n) => window.renderCount > n, count)
  await waitSvg()
  assert.equal(await page.evaluate(() => window.readyCount), 1)
  pass("Zoom recalcula layout sem nova carga")

  const resizeCount = await page.evaluate(() => window.renderCount)
  await mount({ source: xml, zoom: 1.4 }, { width: "480px" })
  await page.waitForFunction((n) => window.renderCount > n, resizeCount)
  await waitSvg()
  assert.equal(
    await host
      .locator("svg")
      .first()
      .evaluate((e) => Math.round(e.getBoundingClientRect().width)),
    480,
  )
  pass("Redimensionamento real do contêiner")

  await mount({ source: xml.replace("Escala de Dó maior", "Partitura oculta") }, { hidden: true })
  await page.waitForTimeout(300)
  assert.equal(await host.locator("svg").count(), 0)
  await mount({ source: xml.replace("Escala de Dó maior", "Partitura oculta") })
  await waitSvg()
  assert.ok((await host.innerText()).includes("Partitura oculta"))
  pass("Carga em aba oculta e render ao aparecer")

  await mount({ source: "/test.musicxml" })
  await page.waitForFunction(() =>
    document.querySelector("[data-partitura-renderer]")?.textContent.includes("Escala de Dó maior"),
  )
  await waitSvg()
  pass("MusicXML por URL HTTP")

  await mount({ source: "/test.mxl" })
  await page.waitForFunction(() => document.querySelector("[data-partitura-renderer] svg"))
  await waitSvg()
  pass("MusicXML comprimido (.mxl) por URL")

  await page.evaluate(
    (text) =>
      window.mount({
        source: new Blob([text.replace("Escala de Dó maior", "Partitura de Blob")], {
          type: "application/xml",
        }),
      }),
    xml,
  )
  await page.waitForFunction(() =>
    document.querySelector("[data-partitura-renderer]")?.textContent.includes("Partitura de Blob"),
  )
  await waitSvg()
  pass("MusicXML como Blob")

  await page.evaluate(
    (text) =>
      window.mount({
        source: new DOMParser().parseFromString(
          text.replace("Escala de Dó maior", "Partitura DOM"),
          "application/xml",
        ),
      }),
    xml,
  )
  await page.waitForFunction(() =>
    document.querySelector("[data-partitura-renderer]")?.textContent.includes("Partitura DOM"),
  )
  await waitSvg()
  pass("MusicXML como Document")

  const oldRequest = page.waitForRequest((req) => req.url().endsWith("/slow.musicxml"))
  await mount({ source: "/slow.musicxml" })
  await oldRequest
  await mount({ source: xml.replace("Escala de Dó maior", "Partitura atual") })
  await waitSvg()
  await page.waitForTimeout(950)
  assert.ok((await host.innerText()).includes("Partitura atual"))
  assert.ok(!(await host.innerText()).includes("Resposta antiga"))
  assert.equal(await page.evaluate(() => window.errors.length), 0)
  pass("Troca rápida de fonte: carga obsoleta cancelada")

  await mount({ source: "<score-partwise><broken>" })
  await page.locator("[role=alert]").waitFor()
  assert.equal(await host.locator("svg").count(), 0)
  assert.equal(await page.evaluate(() => window.errors.length), 1)
  pass("XML inválido: estado de erro e limpeza")

  await mount({ source: xml, backend: "canvas" })
  await host.locator("canvas").first().waitFor()
  const pixels = await host
    .locator("canvas")
    .first()
    .evaluate((canvas) => {
      const buffer = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data
      for (let i = 0; i < buffer.length; i += 4)
        if (buffer[i + 3] > 0 && buffer[i] < 128) return true
      return false
    })
  assert.ok(pixels)
  pass("Canvas com pixels de notação desenhados")

  await mount({ source: xml }, { multiple: true })
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll("[data-partitura-renderer]")].filter((el) =>
        el.querySelector("svg"),
      ).length === 2,
  )
  pass("Duas instâncias independentes")

  await mount({ source: null })
  await page.waitForFunction(
    () =>
      document.querySelectorAll("[data-partitura-renderer]").length === 1 &&
      !document.querySelector("[data-partitura-renderer] svg"),
  )
  await page.evaluate(() => window.unmountScores())
  await page.waitForFunction(() => !document.querySelector("[data-partitura-renderer]"))
  assert.equal(pageErrors.length, 0, pageErrors.join("\n"))
  pass("Limpeza ao definir null e desmontar sem erros JS")
  console.log("TOTAL:", checks.length, "testes aprovados")
} finally {
  await browser?.close()
  if (server) {
    server.closeAllConnections()
    await new Promise((resolve) => server.close(resolve))
  }
  await rm(temp, { recursive: true, force: true })
}

const { Builder, By } = require("selenium-webdriver")
const firefox = require("selenium-webdriver/firefox")
const assert = require("node:assert/strict")
const fs = require("node:fs/promises")
const path = require("node:path")

const dev = process.env.PANDA_DEV_URL || "http://127.0.0.1:45360/"
const preview = process.env.PANDA_PREVIEW_URL || "http://127.0.0.1:45361/"
const perfil = process.env.PANDA_PROFILE_URL || "http://127.0.0.1:45362/"
const fresh = () =>
  new Builder()
    .forBrowser("firefox")
    .setFirefoxOptions(
      new firefox.Options()
        .setBinary(path.resolve(process.env.PANDA_FIREFOX))
        .addArguments("-headless"),
    )
    .usingServer(process.env.PANDA_GECKO_URL || "http://127.0.0.1:45402")
    .build()
const app = "src/modulos/pet/CampoVivo.tsx"
const css = "src/modulos/pet/pet.css"
const short = (e) => String(e).slice(0, 700)
const field = ".field-workspace article textarea"

async function click(driver, selector) {
  await (await driver.findElement(By.css(selector))).click()
}
async function wait(driver, script, ms = 7000) {
  return driver.wait(() => driver.executeScript(script), ms, script)
}
async function viewport(driver) {
  let width = 1440,
    height = 900
  for (let i = 0; i < 4; i++) {
    await driver.manage().window().setRect({ width, height })
    const [w, h, dpr] = await driver.executeScript(
      "return [innerWidth,innerHeight,devicePixelRatio]",
    )
    if (w === 1440 && h === 900) return { w, h, dpr }
    width += 1440 - w
    height += 900 - h
  }
  throw new Error("Viewport 1440 × 900 indisponível")
}

async function testeHmr() {
  const originalApp = await fs.readFile(app, "utf8")
  const originalCss = await fs.readFile(css, "utf8")
  const d = await fresh()
  const hmr = { navegador: (await d.getCapabilities()).getBrowserVersion(), checks: {} }
  try {
    await d.get(dev)
    await wait(d, "return !!document.querySelector('.voice-module')")
    await click(d, ".voice-module")
    await wait(d, "return !!document.querySelector('.workspace-tabs button:nth-of-type(3)')")
    await click(d, ".workspace-tabs button:nth-of-type(3)")
    await wait(d, "return !!document.querySelector('.field-workspace article textarea')")
    await d.executeScript(
      `const e=document.querySelector(arguments[0]);
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(e,'Rascunho HMR');
      e.dispatchEvent(new Event('input',{bubbles:true}));`,
      field,
    )
    await wait(
      d,
      "return document.querySelector('.consolidated-content')?.textContent.includes('Rascunho HMR')",
    )
    await d.executeScript("window.tokenHmrPanda='documento original'")
    const marker = "<h1>Campo Vivo</h1>"
    assert.equal(originalApp.split(marker).length, 2)
    await fs.writeFile(app, originalApp.replace(marker, "<h1>Campo Vivo — prova HMR</h1>"))
    hmr.checks.tsx = await wait(
      d,
      `return document.querySelector('h1')?.textContent==='Campo Vivo — prova HMR'`,
    )
    hmr.checks.documentoPreservado = await d.executeScript(
      "return window.tokenHmrPanda==='documento original'",
    )
    hmr.checks.rascunhoPreservado =
      (await d.executeScript("return document.querySelector(arguments[0]).value", field)) ===
      "Rascunho HMR"
    await fs.writeFile(css, originalCss + "\n:root { --panda-hmr-prova: 37; }\n")
    hmr.checks.css = await wait(
      d,
      `return getComputedStyle(document.documentElement).getPropertyValue('--panda-hmr-prova').trim()==='37'`,
    )
    await fs.writeFile(app, originalApp + "\nconst SintaxeInvalidaHmr = (\n")
    hmr.checks.overlay = await wait(d, `return !!document.querySelector('vite-error-overlay')`)
    await fs.writeFile(app, originalApp)
    await fs.writeFile(css, originalCss)
    hmr.checks.recuperacao = await wait(
      d,
      `return !document.querySelector('vite-error-overlay') && document.querySelector('h1')?.textContent==='Campo Vivo'`,
    )
    hmr.checks.semRecargaAposCSS = await d.executeScript(
      "return window.tokenHmrPanda==='documento original'",
    )
    hmr.checks.rascunhoAposRecuperacao =
      (await d.executeScript("return document.querySelector(arguments[0]).value", field)) ===
      "Rascunho HMR"
  } catch (e) {
    hmr.erro = short(e)
  } finally {
    await fs.writeFile(app, originalApp)
    await fs.writeFile(css, originalCss)
    await d.quit()
  }
  return hmr
}

async function memoria(pid) {
  if (!pid) return { erro: "PID do Firefox indisponível" }
  const pss = []
  const processIds = (await fs.readdir("/proc")).filter((x) => /^\d+$/.test(x))
  const children = new Map()
  await Promise.all(
    processIds.map(async (current) => {
      try {
        const status = await fs.readFile("/proc/" + current + "/stat", "utf8")
        const parent = Number(status.slice(status.lastIndexOf(")") + 2).split(" ")[1])
        if (!children.has(parent)) children.set(parent, [])
        children.get(parent).push(Number(current))
      } catch {}
    }),
  )
  const visit = async (current) => {
    try {
      const status = await fs.readFile("/proc/" + current + "/smaps_rollup", "utf8")
      const k = Number(status.match(/^Pss:\s+(\d+)/m)?.[1])
      if (Number.isFinite(k)) pss.push(k)
    } catch {}
    for (const child of children.get(current) || []) await visit(child)
  }
  await visit(pid)
  return pss.length
    ? { pssKiB: pss.reduce((a, b) => a + b, 0), processos: pss.length }
    : { erro: "PSS indisponível" }
}

async function rede(d) {
  return d.executeAsyncScript(`
    const done=arguments[arguments.length-1];
    const entries=performance.getEntriesByType('resource').filter(e=>/panda-.*\\.png$/.test(new URL(e.name).pathname));
    const images=[...document.images].map(i=>({nome:new URL(i.currentSrc||i.src).pathname.split('/').pop(),width:i.naturalWidth,height:i.naturalHeight}));
    const list=entries.map(e=>({nome:new URL(e.name).pathname.split('/').pop(),transferBytes:e.transferSize,bodyBytes:e.encodedBodySize,duracaoMs:e.duration}));
    const lcp=[];
    const supported=PerformanceObserver.supportedEntryTypes.includes('largest-contentful-paint');
    if(supported) new PerformanceObserver(x=>lcp.push(...x.getEntries())).observe({type:'largest-contentful-paint',buffered:true});
    setTimeout(()=>{const p=lcp.at(-1);done({pngs:list,imagens:images,lcpSuportado:supported,lcp:p?{ms:p.startTime,tag:p.element?.tagName,url:p.url}:null})},100)
  `)
}

async function rodada(i) {
  const d = await fresh()
  const caps = await d.getCapabilities()
  const pid = caps.get("moz:processID")
  try {
    const dimensions = await viewport(d)
    const r = {
      i,
      navegador: caps.getBrowserVersion(),
      dimensions,
      memoria: {},
      rede: {},
      commits: {},
    }
    await d.get("about:blank")
    await new Promise((r) => setTimeout(r, 500))
    r.memoria.vazio = await memoria(pid)
    await d.get(preview)
    await wait(d, "return document.querySelector('.home-panda img')?.naturalWidth>0")
    await new Promise((r) => setTimeout(r, 750))
    r.memoria.home = await memoria(pid)
    r.rede.home = await rede(d)
    await click(d, ".voice-module")
    await wait(d, "return !!document.querySelector('.app-window')")
    await click(d, '.window-controls [aria-label="Fechar"]')
    await click(d, ".guitar-module")
    await wait(d, "return document.querySelector('.nav-panda img')?.naturalWidth>0")
    await new Promise((r) => setTimeout(r, 500))
    r.memoria.tutor = await memoria(pid)
    r.rede.tutor = await rede(d)
    await click(d, '[aria-label="Fechar Tutor"]')
    await wait(d, "return !!document.querySelector('.home-stage')")
    await new Promise((r) => setTimeout(r, 750))
    r.memoria.retorno = await memoria(pid)
    await d.get(perfil)
    await wait(d, "return window.amostrasReact?.length")
    const snap = () => d.executeScript("return window.amostrasReact")
    let last = 0
    async function snapshot(key) {
      await new Promise((resolve) => setTimeout(resolve, 200))
      const all = await snap()
      r.commits[key] = all.slice(last)
      last = all.length
    }
    await snapshot("montagemHome")
    await click(d, ".voice-module")
    await wait(d, "return !!document.querySelector('.app-window')")
    await snapshot("abrirPet")
    await click(d, ".workspace-tabs button:nth-of-type(2)")
    await wait(d, "return !!document.querySelector('.voice-layout')")
    await snapshot("abaVoz")
    await click(d, ".voice-layout .panel-footer-action button:last-child")
    await wait(d, "return !!document.querySelector('dialog[open]')")
    await snapshot("abrirConfiguracoes")
    await click(d, '.modal-window header button[aria-label="Fechar"]')
    await wait(d, "return !document.querySelector('dialog[open]')")
    await snapshot("fecharConfiguracoes")
    await click(d, '.window-controls [aria-label="Fechar"]')
    await wait(d, "return !!document.querySelector('.home-stage')")
    await snapshot("voltarHomePet")
    await click(d, ".guitar-module")
    await wait(d, "return !!document.querySelector('.tuner-grid')")
    await snapshot("abrirTutor")
    await click(d, ".tutor-nav button:nth-of-type(3)")
    await wait(d, "return !!document.querySelector('.rhythm-layout')")
    await snapshot("abaRitmo")
    await click(d, '[aria-label="Fechar Tutor"]')
    await wait(d, "return !!document.querySelector('.home-stage')")
    await snapshot("voltarHomeTutor")
    return r
  } finally {
    await d.quit()
  }
}

async function main() {
  await fs.mkdir("evidencias", { recursive: true })
  if (process.argv.includes("--hmr")) {
    const hmr = await testeHmr()
    await fs.writeFile("evidencias/hmr.json", JSON.stringify(hmr, null, 2))
    if (hmr.erro || Object.values(hmr.checks).some((check) => !check)) process.exitCode = 1
    return
  }
  let rodadas = []
  for (let n = 1; n <= 3; n++) {
    try {
      const a = await rodada(n)
      rodadas.push(a)
      console.log(
        "Métricas rodada",
        n,
        JSON.stringify({
          memoria: a.memoria,
          rede: a.rede,
          commits: Object.fromEntries(Object.entries(a.commits).map(([k, v]) => [k, v.length])),
        }),
      )
    } catch (e) {
      rodadas.push({ n, erro: short(e) })
      console.log("Rodada falhou:", n, short(e))
    }
    await fs.writeFile("evidencias/medicoes.json", JSON.stringify(rodadas, null, 2))
  }
}
if (require.main === module)
  main().catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
module.exports = { memoria }

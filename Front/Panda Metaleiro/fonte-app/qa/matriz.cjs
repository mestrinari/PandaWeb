const { chromium } = require("playwright-core")
const { Builder, By, Key } = require("selenium-webdriver")
const firefox = require("selenium-webdriver/firefox")
const assert = require("node:assert/strict")
const fs = require("node:fs/promises")
const path = require("node:path")

const base = process.env.PANDA_PREVIEW_URL || "http://127.0.0.1:45361"
const bin = {
  Chrome: process.env.PANDA_CHROME,
  Edge: process.env.PANDA_EDGE,
  Firefox: process.env.PANDA_FIREFOX,
}
const cenarios = [
  { id: "768", w: 768, h: 768, dpr: 1 },
  { id: "1440", w: 1440, h: 900, dpr: 1 },
  { id: "4k150", w: 2560, h: 1440, dpr: 1.5 },
]
const evidence = "evidencias"
const targets = {
  pet: ".voice-module",
  tutor: ".guitar-module",
  campo: ".workspace-tabs button:nth-of-type(3)",
  voz: ".workspace-tabs button:nth-of-type(2)",
  config: ".voice-layout .panel-footer-action button:last-child",
  petClose: '.window-controls [aria-label="Fechar"]',
  tutorClose: '[aria-label="Fechar Tutor"]',
  stem: ".tutor-nav button:nth-of-type(9)",
  mixer: ".tutor-workspace .rhythm-toolbar button:nth-of-type(8)",
  ritmo: ".tutor-nav button:nth-of-type(3)",
  take: ".rhythm-layout canvas, .rhythm-layout .forest-wave",
}

function leituraLayout() {
  const viewport = { width: innerWidth, height: innerHeight, dpr: devicePixelRatio }
  const rect = (element) => {
    if (!element) return null
    const b = element.getBoundingClientRect()
    return {
      x: Math.round(b.x),
      y: Math.round(b.y),
      right: Math.round(b.right),
      bottom: Math.round(b.bottom),
      width: Math.round(b.width),
      height: Math.round(b.height),
      clipped: b.x < 0 || b.y < 0 || b.right > innerWidth || b.bottom > innerHeight,
    }
  }
  return {
    viewport,
    rootWidth: document.documentElement.scrollWidth,
    rootHeight: document.documentElement.scrollHeight,
    bodyOverflow: getComputedStyle(document.body).overflow,
    moduleEntrances: [...document.querySelectorAll(".module-card:not([disabled])")].map(rect),
    tutor: rect(document.querySelector(".tutor-window")),
    pet: rect(document.querySelector(".app-window")),
    wave: rect(document.querySelector(".rhythm-layout .forest-wave")),
    capture: rect(document.querySelector(".capture-block, .record-button")),
    transport: rect(document.querySelector(".rhythm-layout .transport, .audio-timeline")),
    scrollAreas: [
      ...document.querySelectorAll(".workspace,.tutor-workspace,.settings-content,.modal-window"),
    ].map((e) => ({
      className: e.className,
      fitsX: e.scrollWidth <= e.clientWidth + 1,
      fitsY: e.scrollHeight <= e.clientHeight + 1,
      scrollHeight: e.scrollHeight,
      clientHeight: e.clientHeight,
      overflowY: getComputedStyle(e).overflowY,
    })),
  }
}

async function sessao(browser, nome, cenario, microfoneFalso = false) {
  if (nome !== "Firefox") {
    const ctx = await browser.newContext({
      viewport: { width: cenario.w, height: cenario.h },
      screen: { width: cenario.w, height: cenario.h },
      deviceScaleFactor: cenario.dpr,
      reducedMotion: "reduce",
    })
    const p = await ctx.newPage()
    p.setDefaultTimeout(5000)
    let atual = p
    let outra
    return {
      name: browser.version(),
      goto: (url) => atual.goto(url),
      wait: (sel) => atual.locator(sel).first().waitFor({ state: "visible", timeout: 5000 }),
      click: (sel) => atual.locator(sel).first().click(),
      focus: (sel) => atual.locator(sel).first().focus(),
      key: (k) => atual.keyboard.press(k),
      js: (body, ...args) =>
        atual.evaluate(({ body, args }) => Function(body)(...args), { body, args }),
      arquivo: (sel, file) => atual.locator(sel).first().setInputFiles(file),
      screenshot: (file) => atual.screenshot({ path: file }),
      close: () => ctx.close(),
      resize: async (w, h) => atual.setViewportSize({ width: w, height: h }),
      alternar: async (segunda) => {
        if (segunda) {
          outra ??= await ctx.newPage()
          atual = outra
        } else atual = p
      },
    }
  }
  const opts = new firefox.Options().setBinary(path.resolve(bin.Firefox)).addArguments("-headless")
  opts.setPreference("layout.css.devPixelsPerPx", String(cenario.dpr))
  opts.setPreference("ui.prefersReducedMotion", 1)
  if (microfoneFalso) {
    opts.setPreference("media.navigator.permission.disabled", true)
    opts.setPreference("media.navigator.streams.fake", process.env.PANDA_FIREFOX_MONITOR !== "1")
  }
  const d = await new Builder()
    .forBrowser("firefox")
    .setFirefoxOptions(opts)
    .usingServer(process.env.PANDA_GECKO_URL || "http://127.0.0.1:45401")
    .build()
  async function resize(w, h) {
    let outerW = w,
      outerH = h
    for (let step = 0; step < 4; step++) {
      await d.manage().window().setRect({ width: outerW, height: outerH })
      const actual = await d.executeScript("return [innerWidth,innerHeight]")
      if (actual[0] === w && actual[1] === h) return
      outerW += w - actual[0]
      outerH += h - actual[1]
    }
    return
  }
  await resize(cenario.w, cenario.h)
  const caps = await d.getCapabilities()
  const principal = await d.getWindowHandle()
  let outra
  const keys = {
    Tab: Key.TAB,
    "Shift+Tab": Key.chord(Key.SHIFT, Key.TAB),
    Escape: Key.ESCAPE,
    ArrowDown: Key.ARROW_DOWN,
    ArrowRight: Key.ARROW_RIGHT,
    Enter: Key.ENTER,
  }
  return {
    name: caps.getBrowserVersion(),
    pid: caps.get("moz:processID"),
    goto: (url) => d.get(url),
    wait: (sel) =>
      d.wait(
        async () => {
          const all = await d.findElements(By.css(sel))
          return all.length && (await all[0].isDisplayed())
        },
        4000,
        "Esperando " + sel,
      ),
    click: async (sel) => (await d.findElement(By.css(sel))).click(),
    focus: (sel) => d.executeScript("document.querySelector(arguments[0]).focus()", sel),
    key: (k) =>
      d
        .actions()
        .sendKeys(keys[k] || k)
        .perform(),
    js: (src, ...args) => d.executeScript(src, ...args),
    arquivo: async (sel, file) => (await d.findElement(By.css(sel))).sendKeys(file),
    screenshot: async (file) => fs.writeFile(file, await d.takeScreenshot(), "base64"),
    close: () => d.quit(),
    resize,
    alternar: async (segunda) => {
      if (segunda && !outra) {
        await d.switchTo().newWindow("tab")
        outra = await d.getWindowHandle()
      } else await d.switchTo().window(segunda ? outra : principal)
    },
  }
}

async function checarMatriz(b, nome, c) {
  const p = await sessao(b, nome, c)
  const run = {
    navegador: nome,
    versao: p.name,
    cenario: c.id,
    desejado: c,
    verificacoes: {},
    estados: {},
  }
  const check = (name, data) => {
    run.verificacoes[name] = data
  }
  const js = (body, ...args) => p.js(body, ...args)
  const layout = () => js("return (" + leituraLayout.toString() + ")()")
  async function abrir(sel, alvo) {
    try {
      await p.click(sel)
      await p.wait(alvo)
    } catch (e) {
      ;(run.acoesProgramaticas ??= []).push({ sel, alvo, motivo: String(e).slice(0, 200) })
      await js("document.querySelector(arguments[0]).click()", sel)
      await p.wait(alvo)
    }
  }
  async function viaTeclado(sel) {
    await p.focus(sel)
    await p.key("Enter")
  }
  try {
    await p.goto(base)
    await p.wait(".home-stage")
    run.estados.home = await layout()
    check(
      "viewport",
      run.estados.home.viewport.width === c.w &&
        run.estados.home.viewport.height === c.h &&
        run.estados.home.viewport.dpr === c.dpr,
    )
    check(
      "movimentoReduzido",
      await js("return matchMedia('(prefers-reduced-motion: reduce)').matches"),
    )
    check(
      "recursosHome",
      await js("return performance.getEntriesByType('resource').map(x=>new URL(x.name).pathname)"),
    )
    check(
      "homeSemCorte",
      run.estados.home.moduleEntrances.every((x) => x.x >= 0 && x.right <= c.w) &&
        run.estados.home.rootWidth <= c.w + 1,
    )
    await p.key("Tab")
    check(
      "primeiroFocoHome",
      await js(
        "const e=document.activeElement; return {classe:e.className,visivel:e.matches(':focus-visible'),outline:getComputedStyle(e).outlineStyle}",
      ),
    )
    await viaTeclado(targets.pet)
    await p.wait(".app-window")
    run.estados.pet = await layout()
    check(
      "petSemCorte",
      run.estados.pet.rootWidth <= c.w + 1 &&
        [run.estados.pet.pet, run.estados.pet.capture, run.estados.pet.transport].every(
          (x) => x.x >= 0 && x.right <= c.w,
        ),
    )
    await viaTeclado(targets.campo)
    const campo = ".field-workspace article textarea"
    await p.wait(campo)
    check("campoAbre", true)
    await js(
      "const e=document.querySelector(arguments[0]); e.focus(); e.setSelectionRange(0,0);",
      campo,
    )
    await p.key("x")
    const rascunho = await js("return document.querySelector(arguments[0]).value", campo)
    await viaTeclado(targets.voz)
    await p.wait(".voice-layout")
    await viaTeclado(targets.config)
    await p.wait("dialog[open]")
    const selector = "dialog[open]"
    const firstFocus = await js(
      "return document.querySelector(arguments[0]).contains(document.activeElement)",
      selector,
    )
    await p.key("Tab")
    const tabFocus = await js(
      "return document.querySelector(arguments[0]).contains(document.activeElement)",
      selector,
    )
    const last = ".modal-window .modal-footer button:last-child"
    await p.focus(last)
    await p.key("Tab")
    const trap = await js(
      "return document.querySelector(arguments[0]).contains(document.activeElement)",
      selector,
    )
    await p.key("Escape")
    const escape = await js("return !document.querySelector(arguments[0])", selector)
    if (!escape) {
      const closeSelector = '.modal-window header button[aria-label="Fechar"]'
      try {
        await p.click(closeSelector)
      } catch {
        await js("document.querySelector(arguments[0]).click()", closeSelector)
      }
    }
    check("dialogoPet", {
      primeiroFoco: firstFocus,
      tabDentro: tabFocus,
      trap,
      escape,
      retornaFoco: await js(
        "return document.activeElement===document.querySelector(arguments[0])",
        targets.config,
      ),
    })
    await abrir(targets.campo, campo)
    check(
      "rascunhoAposTroca",
      rascunho.startsWith("x") &&
        (await js("return document.querySelector(arguments[0]).value", campo)) === rascunho,
    )
    if (process.env.PANDA_ETAPA === "2") {
      const editar = (valor) =>
        js(
          `const e=document.querySelector(arguments[0]);
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(e,arguments[1]);
        e.dispatchEvent(new Event('input',{bubbles:true}));`,
          campo,
          valor,
        )
      const valor = () => js("return document.querySelector(arguments[0]).value", campo)
      const acionar = (rotulo) =>
        js(
          `const b=[...document.querySelectorAll('button')].find(e=>e.textContent.trim()===arguments[0] && e.getClientRects().length);
        if (!b) throw new Error('Controle ausente: '+arguments[0]); b.click();`,
          rotulo,
        )
      const aguardar = async (condicao) => {
        for (let i = 0; i < 50; i++) {
          if (await condicao()) return
          await new Promise((resolve) => setTimeout(resolve, 100))
        }
        throw new Error("Condição de persistência não atingida")
      }
      const abrirCampo = async () => {
        await p.wait(".home-stage")
        await abrir(targets.pet, ".app-window")
        await abrir(targets.campo, campo)
      }
      const salvo = () =>
        js(
          "return document.querySelector('.estado-local [role=status]')?.textContent.includes('Tarefa salvo')",
        )
      await p.goto(base)
      await abrirCampo()
      check("restaurouAposRecarga", (await valor()) === rascunho)
      await p.alternar(true)
      await p.goto(base)
      await abrirCampo()
      check("mesmaOrigemDuasAbas", (await valor()) === rascunho)
      await p.alternar(false)
      await editar("Primeira aba — edição confirmada")
      await acionar("Salvar rascunho")
      await aguardar(salvo)
      await p.alternar(true)
      await editar("Segunda aba — edição concorrente")
      await acionar("Salvar rascunho")
      await aguardar(() =>
        js(
          "return document.querySelector('.estado-local [role=status]')?.textContent.includes('Outra aba')",
        ),
      )
      check("conflitoPreservouEdicao", (await valor()) === "Segunda aba — edição concorrente")
      await acionar("Salvar cópia")
      await aguardar(() =>
        js("return document.querySelector('.estado-local select')?.value.startsWith('copia-')"),
      )
      check("copiaPreservada", (await valor()) === "Segunda aba — edição concorrente")
      await p.alternar(false)
      await p.goto(base)
      await abrirCampo()
      check("originalPreservado", (await valor()) === "Primeira aba — edição confirmada")
    }
    await abrir(targets.petClose, ".home-stage")
    await abrir(targets.tutor, ".tuner-grid")
    run.estados.tutor = await layout()
    await p.focus(".tutor-nav button:first-of-type")
    await p.key(c.w <= 900 ? "ArrowRight" : "ArrowDown")
    check(
      "abaTutorPorSeta",
      await js(
        "return document.activeElement===document.querySelector('.tutor-nav button:nth-of-type(2)')",
      ),
    )
    await abrir(targets.ritmo, targets.take)
    run.estados.ritmo = await layout()
    check(
      "tutorSemCorte",
      run.estados.ritmo.rootWidth <= c.w + 1 &&
        [
          run.estados.ritmo.tutor,
          run.estados.ritmo.capture,
          run.estados.ritmo.transport,
          run.estados.ritmo.wave,
        ].every((x) => x.x >= 0 && x.right <= c.w),
    )
    const scroll =
      await js(`const e=document.querySelector('.tutor-workspace');const initial=e.scrollTop;
      e.scrollTop=e.scrollHeight; const final=e.scrollTop; e.scrollTop=initial;
      return {necessaria:e.scrollHeight>e.clientHeight+1,viaContainer:final>initial,janela:document.documentElement.scrollHeight>innerHeight};`)
    check("rolagemTutor", scroll)
    if (c.id === "768" || c.id === "4k150")
      await p.screenshot(path.join(evidence, nome + "-" + c.id + "-ritmo.png"))
    const newW = c.w - 160
    await p.resize(newW, c.h)
    await js(
      "document.querySelector('.rhythm-layout .forest-wave').scrollIntoView({block:'center'})",
    )
    run.estados.resize = await layout()
    check("resize", {
      larguraAtingida: run.estados.resize.viewport.width === newW,
      ondaPresente: run.estados.resize.wave?.width > 0 && run.estados.resize.wave?.height > 0,
      ondaSemCorte: !run.estados.resize.wave?.clipped,
      alturaAntes: run.estados.ritmo.wave?.height,
      alturaDepois: run.estados.resize.wave?.height,
    })
    await p.resize(c.w, c.h)
    await abrir(targets.stem, ".tutor-workspace .stem-list")
    const mixerButton = await js(
      "const b=[...document.querySelectorAll('.tutor-workspace .rhythm-toolbar button')].findIndex(e=>/Mesa de stems/i.test(e.innerText)); return b<0?null:'.tutor-workspace .rhythm-toolbar button:nth-of-type('+(b+1)+')'",
    )
    if (mixerButton) await abrir(mixerButton, ".mixer")
    const mesa = await js("return !!document.querySelector('.mixer')")
    check("mesaStems", mesa)
    if (mesa) {
      await js(
        "const b=[...document.querySelectorAll('.t-modal footer button')].find(e=>e.innerText==='Fechar'); if(b) b.focus(); return !!b",
      )
      await js('document.querySelector(".t-modal header button").click()')
    }
    await abrir(targets.tutorClose, ".home-stage")
    check("retornaHome", true)
    check(
      "focoRestauradoHome",
      await js("return document.activeElement===document.querySelector('#abrir-tutor')"),
    )
  } catch (e) {
    run.erro = String(e.stack || e).slice(0, 1800)
    await p.screenshot(path.join(evidence, nome + "-" + c.id + "-diagnostico.png")).catch(() => {})
  } finally {
    await p.close()
  }
  console.log(nome, c.id, JSON.stringify(run.verificacoes), run.erro || "")
  return run
}

async function main() {
  const selected = process.argv.slice(2)
  const results = []
  await fs.mkdir(evidence, { recursive: true })
  for (const name of selected.length ? selected : Object.keys(bin)) {
    let b
    try {
      if (!bin[name]) throw new Error("Configure o caminho de " + name + " antes de iniciar.")
      b =
        name === "Firefox"
          ? null
          : await chromium.launch({
              headless: true,
              executablePath: path.resolve(bin[name]),
              args: ["--no-proxy-server"],
            })
      for (const c of cenarios) results.push(await checarMatriz(b, name, c))
    } catch (e) {
      results.push({
        navegador: name,
        erro: String(e)
          .split("\n")
          .filter((l) => l.includes("FATAL") || l.includes("Error:") || l.includes("ERROR"))
          .slice(0, 8)
          .join("\n")
          .slice(0, 3000),
      })
    } finally {
      if (b) await b.close()
    }
    await fs.writeFile(
      path.join(evidence, "matriz-" + name + ".json"),
      JSON.stringify(
        results.filter((r) => r.navegador === name),
        null,
        2,
      ),
    )
  }
}
if (require.main === module)
  main().catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
module.exports = { sessao, cenarios, bin, base }

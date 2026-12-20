const { chromium } = require("playwright-core")
const fs = require("node:fs/promises")
const path = require("node:path")
const assert = require("node:assert/strict")
const { memoria } = require("./perfil.cjs")
const { bin, sessao, cenarios, base } = require("./matriz.cjs")
const cel = "input[type=file][aria-label='Arquivo de áudio local']"
const arquivo = path.resolve(process.env.PANDA_FIXTURES_AUDIO || "qa/fixtures-audio", "estereo.wav")
const espera = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function fluxo(browser, nome, c) {
  const tab = await sessao(browser, nome, c)
  const r = { navegador: nome, versao: tab.name, cenario: c, verificacoes: {} }
  const js = (...a) => tab.js(...a)
  const aguardar = async (operacao, desc, ms = 7000) => {
    const fim = Date.now() + ms
    while (Date.now() < fim) {
      const x = await operacao()
      if (x) return x
      await espera(75)
    }
    throw new Error("Tempo excedido em " + desc)
  }
  const texto = (seletor) =>
    js("return document.querySelector(arguments[0])?.textContent || ''", seletor)
  const clicar = async (nome) => {
    await aguardar(
      () =>
        js(
          `const b=[...document.querySelectorAll('button')].find(x=>!x.disabled&&x.getClientRects().length&&x.textContent.trim()===arguments[0]);
      document.querySelector('[data-panda-qa]')?.removeAttribute('data-panda-qa');
      if(b)b.setAttribute('data-panda-qa',''); return !!b;`,
          nome,
        ),
      nome,
    )
    await tab.click("button[data-panda-qa]")
  }
  const preencher = (seletor, valor) =>
    js(
      `const e=document.querySelector(arguments[0]); 
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,arguments[1]);
    e.dispatchEvent(new Event('input',{bubbles:true}));`,
      seletor,
      valor,
    )
  const abrir = async () => {
    await tab.wait(".home-stage")
    await tab.click(".guitar-module")
    await tab.wait(".tuner-grid")
    await tab.click(".tutor-nav button:nth-of-type(3)")
    await tab.wait(".rhythm-layout")
    if (nome === "Firefox") {
      const b64 = (await fs.readFile(arquivo)).toString("base64")
      await js(
        `const e=document.querySelector(arguments[0]);const dt=new DataTransfer();
        dt.items.add(new File([Uint8Array.from(atob(arguments[1]),x=>x.charCodeAt(0))],"estereo.wav",{type:"audio/wav"}));
        e.files=dt.files;e.dispatchEvent(new Event('change',{bubbles:true}));`,
        cel,
        b64,
      )
    } else await tab.arquivo(cel, arquivo)
    await tab.wait(".painel-estudo")
    await aguardar(
      () => js("return !!document.querySelector('.onda-estudo div')?.shadowRoot"),
      "onda",
    )
  }
  const campos = {
    inicio: ".painel-estudo input[name='regiao.inicio']",
    fim: ".painel-estudo input[name='regiao.fim']",
    modo: ".painel-estudo select[name='modo']",
    velocidade: ".painel-estudo input[name='velocidade']",
    zoom: ".painel-estudo input[aria-label='Zoom da forma de onda']",
  }
  try {
    await tab.goto(base)
    await tab.wait(".home-stage")
    await js(`const criador=window.Worker, workers=new Set();
      window.Worker=new Proxy(criador,{construct(tipo,parametros,novo){
        const w=Reflect.construct(tipo,parametros,novo);
        if(String(parametros[0]).includes('esticador')){
          workers.add(w);
          const terminar=w.terminate.bind(w), enviar=w.postMessage.bind(w);
          let atraso=0;
          w.postMessage=(...args)=>{
            if(window.qaEstudo?.atrasar) atraso=setTimeout(()=>enviar(...args),1300);
            else enviar(...args);
          };
          w.terminate=()=>{clearTimeout(atraso);workers.delete(w);terminar();};
        }
        return w;
      }});
      const iniciar=AudioBufferSourceNode.prototype.start, fontes=new Set();
      const contextos=new Set();
      const contextoOriginal=window.AudioContext;
      window.AudioContext=new Proxy(contextoOriginal,{construct(tipo,args,novo){
        const ctx=Reflect.construct(tipo,args,novo); contextos.add(ctx); return ctx;
      }});
      AudioBufferSourceNode.prototype.start=function(...args){
        iniciar.apply(this,args);
        if(this.loop && this.loopEnd > this.loopStart){fontes.add(this);this.addEventListener('ended',()=>fontes.delete(this),{once:true});}
      };
      window.qaEstudo={workers,fontes,contextos,atrasar:false};`)
    await abrir()
    if (c.id === "1440" && tab.pid) r.pss = { antes: await memoria(tab.pid) }
    const taxa = await js(
      "return Number(document.querySelector(\".painel-estudo input[name='regiao.fim']\").value)/2",
    )
    const inicial = Math.round(0.15 * taxa),
      final = Math.round(1.15 * taxa)
    await preencher(campos.inicio, inicial)
    await preencher(campos.fim, final)
    await clicar("Aplicar ajuste ao take")
    r.verificacoes.regiao = await texto(".estudo-regiao")
    assert.match(r.verificacoes.regiao, /0\.150 a 1\.150/)

    await clicar("Tocar estudo")
    const t0 = await texto(".estudo-tempo")
    await aguardar(async () => (await texto(".estudo-tempo")) !== t0, "relógio em reprodução")
    await tab.click(".tutor-nav button:nth-of-type(4)")
    await aguardar(
      async () => (await texto(".workspace-greeting h1")) === "Estrutura",
      "aba Estrutura",
    )
    assert.equal(await texto(".estudo-regiao"), r.verificacoes.regiao)
    r.verificacoes.regiaoCompartilhada = true
    await js(`const zoom=document.querySelectorAll('.painel-estudo input[type=range]')[1];
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(zoom,'240');
      zoom.dispatchEvent(new Event('input',{bubbles:true}));`)
    assert.equal(await texto(".estudo-regiao"), r.verificacoes.regiao)
    r.verificacoes.zoomPreservaRegiao = true
    const t1 = await texto(".estudo-tempo")
    await aguardar(async () => (await texto(".estudo-tempo")) !== t1, "zoom sem parar")

    await js(
      `const select=document.querySelector(arguments[0]); select.value='pitch-lock'; select.dispatchEvent(new Event('change',{bubbles:true}));`,
      campos.modo,
    )
    await preencher(campos.velocidade, 75)
    await clicar("Aplicar ajuste ao take")
    await aguardar(async () => !(await texto(".painel-estudo [role=status]")), "final do Worker")
    const t2 = await texto(".estudo-tempo")
    await aguardar(async () => (await texto(".estudo-tempo")) !== t2, "reprodução após pitch lock")
    assert.match(await texto(".estudo-regiao"), /75% · pitch lock/)
    r.verificacoes.pitchLockEmWorker = true
    r.verificacoes.workerLiberado = await js("return window.qaEstudo.workers.size===0")
    assert.ok(r.verificacoes.workerLiberado)
    if (r.pss) r.pss.pitchLock = await memoria(tab.pid)
    await clicar("Pausar estudo")
    const t3 = await texto(".estudo-tempo")
    await espera(240)
    assert.equal(await texto(".estudo-tempo"), t3)
    r.verificacoes.pausa = true
    await tab.click(".tutor-nav button:nth-of-type(3)")
    await clicar("Salvar")
    await aguardar(
      async () => (await texto(".side-stack [role=status]")).includes("Ajuste salvo"),
      "salvar preset v2",
    )
    await clicar("Parar estudo")
    r.verificacoes.semFontesAposParar = !!(await aguardar(
      () => js("return window.qaEstudo.fontes.size===0"),
      "liberação das fontes",
    ))
    if (r.pss) r.pss.parado = await memoria(tab.pid)
    if (c.id === "1440") {
      await js("window.qaEstudo.atrasar=true")
      await clicar("Tocar estudo")
      await aguardar(
        () => js("return [...window.qaEstudo.contextos].some(ctx=>ctx.state==='running')"),
        "contexto ativo",
      )
      await preencher(campos.velocidade, 80)
      await clicar("Aplicar ajuste ao take")
      await aguardar(() => js("return window.qaEstudo.workers.size>0"), "Worker em preparação")
      await clicar("Descartar take")
      await aguardar(
        () =>
          js(
            "return window.qaEstudo.workers.size===0 && !document.querySelector('.painel-estudo')",
          ),
        "cancelar Worker na troca do take",
      )
      r.verificacoes.cancelouWorkerAoDescartar = true
    }
    await tab.goto(base)
    await abrir()
    await clicar("Selecionar para o take")
    await clicar("Aplicar preset a este take")
    assert.match(await texto(".estudo-regiao"), /0\.150 a 1\.150.*75% · pitch lock/)
    r.verificacoes.presetV2Restaurado = true
    if (c.id === "1440") {
      r.verificacoes.ciclos = 0
      for (let i = 0; i < 20; i++) {
        await clicar("Tocar estudo")
        await clicar("Parar estudo")
        r.verificacoes.ciclos++
      }
    }
    const tamanho = await js(
      "return {viewport:innerWidth, largura:document.documentElement.scrollWidth, dpr:devicePixelRatio};",
    )
    assert.ok(tamanho.largura <= tamanho.viewport + 1)
    r.verificacoes.layout = tamanho
    await tab.click('[aria-label="Fechar Tutor"]')
    await tab.wait(".home-stage")
    assert.equal(await js("return !!document.querySelector('.painel-estudo')"), false)
    r.verificacoes.fechou = true
    r.passou = true
  } catch (e) {
    r.erro = String(e.stack || e).slice(0, 850)
    r.estado = await texto(".painel-estudo").catch(() => null)
  } finally {
    await tab.close()
  }
  return r
}

async function main() {
  const nomes = process.argv.slice(2)
  await fs.mkdir("evidencias", { recursive: true })
  for (const nome of nomes.length ? nomes : ["Chrome", "Firefox", "Edge"]) {
    let browser
    const dados = []
    try {
      if (nome !== "Firefox")
        browser = await chromium.launch({ executablePath: bin[nome], headless: true })
      for (const c of cenarios) {
        const r = await fluxo(browser, nome, c)
        dados.push(r)
        console.log(nome, c.id, r.passou || false, r.erro?.split("\n")[0] || "")
      }
    } catch (erro) {
      dados.push({ navegador: nome, bloqueado: String(erro).slice(0, 1250) })
    } finally {
      await browser?.close()
    }
    await fs.writeFile(`evidencias/estudo-interface-${nome}.json`, JSON.stringify(dados, null, 2))
  }
}
main().catch((erro) => {
  console.error(erro)
  process.exitCode = 1
})

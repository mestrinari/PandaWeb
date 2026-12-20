const { chromium } = require("playwright-core")
const fs = require("node:fs/promises")
const path = require("node:path")
const { sessao, cenarios, bin, base } = require("./matriz.cjs")
const { memoria } = require("./perfil.cjs")

const fixtures = path.resolve(process.env.PANDA_FIXTURES_AUDIO || "qa/fixtures-audio")
const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function observarAudio() {
  const getUserMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
  const red = []
  const faixas = []
  const nos = new Set()
  const contextos = new Set()
  const encerramentos = []
  const raf = new Set()
  const originalRAF = window.requestAnimationFrame.bind(window)
  const originalCancelarRAF = window.cancelAnimationFrame.bind(window)
  window.requestAnimationFrame = (callback) => {
    const id = originalRAF((agora) => {
      raf.delete(id)
      callback(agora)
    })
    raf.add(id)
    return id
  }
  window.cancelAnimationFrame = (id) => {
    raf.delete(id)
    originalCancelarRAF(id)
  }
  const fetchOriginal = window.fetch.bind(window)
  window.fetch = (entrada, config) => {
    red.push({ url: String(entrada), metodo: config?.method || entrada?.method || "GET" })
    return fetchOriginal(entrada, config)
  }
  const prot = AudioContext.prototype
  const fechar = prot.close
  prot.close = function () {
    const fechamento = { inicio: performance.now(), final: null, erro: null }
    encerramentos.push(fechamento)
    return fechar.call(this).then(
      (valor) => {
        fechamento.final = performance.now()
        return valor
      },
      (erro) => {
        fechamento.erro = String(erro)
        throw erro
      },
    )
  }
  const construtor = window.AudioContext
  window.AudioContext = new Proxy(construtor, {
    construct(alvo, argumentos, novo) {
      const contexto = Reflect.construct(alvo, argumentos, novo)
      contextos.add(contexto)
      return contexto
    },
  })
  for (const nome of ["createBufferSource", "createMediaStreamSource", "createAnalyser"]) {
    const metodo = prot[nome]
    prot[nome] = function (...argumentos) {
      contextos.add(this)
      return metodo.apply(this, argumentos)
    }
  }
  const connect = AudioNode.prototype.connect
  const disconnect = AudioNode.prototype.disconnect
  AudioNode.prototype.connect = function (...args) {
    nos.add(this)
    return connect.apply(this, args)
  }
  AudioNode.prototype.disconnect = function (...args) {
    nos.delete(this)
    return disconnect.apply(this, args)
  }
  window.pandaQA = {
    red,
    faixas,
    nos,
    contextos,
    encerramentos,
    raf,
    erroPermissao: false,
    momento: 0,
    entradaDisponivel: 0,
    notaVisivel: 0,
  }
  navigator.mediaDevices.getUserMedia = async (...args) => {
    if (window.pandaQA.erroPermissao)
      throw new DOMException("Condição exercitada pelo teste", "NotAllowedError")
    const stream = await getUserMedia(...args)
    faixas.push(...stream.getTracks())
    window.pandaQA.entradaDisponivel = performance.now()
    return stream
  }
}

async function teste(browser, nome, c) {
  const driver = await sessao(browser, nome, c, true)
  const r = {
    navegador: nome,
    versao: driver.name,
    cenario: c,
    codecs: [],
    verificacoes: {},
    erros: [],
  }
  async function pss(etapa) {
    if (!driver.pid || c.id !== "1440") return
    ;(r.pssSessao ??= {})[etapa] = await memoria(driver.pid)
  }
  const js = (texto, ...args) => driver.js(texto, ...args)
  const esperarAte = async (fn, ms = 6800) => {
    const fim = Date.now() + ms
    while (Date.now() < fim) {
      const atual = await fn()
      if (atual) return atual
      await esperar(75)
    }
    return null
  }
  const estado = (sel) => js("return document.querySelector(arguments[0])?.textContent || ''", sel)
  const acionar = async (rotulo, programatico = false) => {
    const sel = await js(
      `const b = [...document.querySelectorAll('button')].find(x=>!x.disabled && x.getClientRects().length && x.textContent.trim()===arguments[0]);
      if (!b) return null;
      document.querySelector('[data-qa-focus]')?.removeAttribute('data-qa-focus'); b.setAttribute('data-qa-focus',''); return 'button[data-qa-focus]';`,
      rotulo,
    )
    if (!sel) throw new Error("Controle ausente: " + rotulo)
    if (programatico) await js("document.querySelector(arguments[0]).click()", sel)
    else await driver.click(sel)
  }
  const marca = async () => js("window.pandaQA.momento=performance.now()")

  const recursos = () =>
    js(`const qa=window.pandaQA; return {
    faixasAtivas:qa.faixas.filter(x=>x.readyState==='live').length,
    faixasTotal:qa.faixas.length, nos:qa.nos.size,
    contextosAbertos:[...qa.contextos].filter(x=>x.state!=='closed').length,
    raf:qa.raf.size, ondas:document.querySelectorAll('.audio-onda').length };`)
  const seletorArquivo = 'input[type=file][aria-label="Arquivo de áudio local"]'
  const arquivo = async (nome) => {
    const local = path.join(fixtures, nome)
    if (r.navegador !== "Firefox") return driver.arquivo(seletorArquivo, local)
    // Transferência é do fixture sintético do runner para o File lido pelo app.
    const base64 = (await fs.readFile(local)).toString("base64")
    return js(
      `const [sel, nome, base64] = arguments;
      const input=document.querySelector(sel);
      const bytes=Uint8Array.from(atob(base64), c=>c.charCodeAt(0));
      const arquivo = new File([bytes], nome);
      const dados=new DataTransfer();
      dados.items.add(arquivo);
      input.files=dados.files;
      input.dispatchEvent(new Event('change',{bubbles:true}));`,
      seletorArquivo,
      nome,
      base64,
    )
  }
  try {
    await driver.goto(base)
    await driver.wait(".home-stage")
    await js("(" + observarAudio.toString() + ")()")
    r.verificacoes.homeRecursos = await js(
      "return performance.getEntriesByType('resource').map(x=>new URL(x.name).pathname)",
    )
    await driver.click(".voice-module")
    await driver.wait(".transcribe-layout")
    await pss("antes")
    const itens = [
      ["WAV PCM estéreo", "estereo.wav"],
      ["MP3", "amostra.mp3"],
      ["OGG Opus", "amostra.opus.ogg"],
      ["OGG Vorbis", "amostra.vorbis.ogg"],
      ["WebM Opus", "amostra.opus.webm"],
      ["WebM Vorbis", "amostra.vorbis.webm"],
    ]
    for (const [formato, nomeArquivo] of itens) {
      await arquivo(nomeArquivo)
      const resultado = await esperarAte(async () => {
        const atual = await estado(".audio-transporte-cabecalho strong")
        if (atual === nomeArquivo)
          return { aceito: true, info: await estado(".audio-transporte-cabecalho small") }
        const erro = await estado(".audio-captura-controles [role=alert]")
        return erro ? { aceito: false, erro } : null
      })
      r.codecs.push({
        formato,
        ...(resultado || {
          aceito: false,
          erro: "Tempo de espera excedido",
          fase: await estado(".audio-captura-controles .audio-mensagem"),
        }),
      })
    }
    await arquivo("estereo.wav")
    await esperarAte(
      async () => (await estado(".audio-transporte-cabecalho strong")) === "estereo.wav",
    )
    await driver.wait(".audio-onda")
    const onda = await esperarAte(() =>
      js(
        `const x=document.querySelector('.audio-onda div'); return !!x?.querySelector('div')?.shadowRoot;`,
      ),
    )
    r.verificacoes.ondaRenderizada = !!onda
    const medida = () =>
      js(`const x=document.querySelector('.audio-onda');const b=x.getBoundingClientRect();
      return {largura:b.width, altura:b.height, semCorte:b.x>=0&&b.right<=innerWidth+1, janela:innerWidth, dpr:devicePixelRatio};`)
    const antes = await medida()
    await driver.resize(c.w - 112, c.h)
    await esperar(160)
    const depois = await medida()
    r.verificacoes.resize = {
      antes,
      depois,
      passou:
        antes.altura === depois.altura &&
        antes.semCorte &&
        depois.semCorte &&
        depois.janela === c.w - 112,
    }
    await driver.resize(c.w, c.h)
    await js(`const d=document.querySelector('.audio-onda > div > div'); const raiz=d.shadowRoot; const alvo=raiz.querySelector('.wrapper') || raiz.querySelector('.scroll');
       const b=alvo.getBoundingClientRect(); alvo.dispatchEvent(new MouseEvent('click',{bubbles:true,composed:true,clientX:b.x+b.width*.60,clientY:b.y+5}));`)
    r.verificacoes.seekNaOnda = await js(
      'return document.querySelector(".audio-posicao input").valueAsNumber > .8',
    )
    await acionar("Reproduzir")
    const iniciou = await esperarAte(
      () =>
        js(
          `return [...document.querySelectorAll('.audio-transporte button')].some(x=>x.textContent.trim()==='Pausar');`,
        ),
      3800,
    )
    if (iniciou) {
      await esperar(130)
      await acionar("Pausar")
      const parada = await js('return document.querySelector(".audio-posicao input").valueAsNumber')
      await esperar(175)
      r.verificacoes.pausa =
        parada > 0 &&
        (await js('return document.querySelector(".audio-posicao input").valueAsNumber')) === parada
    } else {
      r.verificacoes.pausa = false
      r.verificacoes.reproducao = await estado(".audio-captura-controles .audio-mensagem")
      r.verificacoes.contextosEmReproducao = await js(
        `return [...window.pandaQA.contextos].map(x=>({estado:x.state,tempo:x.currentTime}));`,
      )
    }
    await arquivo("corrompido.wav")
    r.verificacoes.corrompidoMantemTake = !!(await esperarAte(
      async () =>
        (await estado(".audio-captura-controles [role=alert]")) &&
        (await estado(".audio-transporte-cabecalho strong")) === "estereo.wav",
    ))

    await js("window.pandaQA.erroPermissao=true")
    await acionar("Gravar áudio")
    r.verificacoes.permissaoNegadaInjetada = !!(await esperarAte(async () =>
      (await estado(".audio-captura-controles [role=alert]")).includes("permissão"),
    ))
    await js("window.pandaQA.erroPermissao=false")
    await acionar("Gravar áudio")
    const capturou = await esperarAte(async () => (await recursos()).faixasAtivas > 0)
    if (capturou) {
      await esperar(700)
      await pss("gravando")
      r.verificacoes.medidorCanvas = await js(
        `const c=document.querySelector('.audio-medidor canvas'); return c && !c.hidden && c.width>0 && c.height>0;`,
      )
      await acionar("Parar gravação")
      r.verificacoes.gravacaoReal = !!(await esperarAte(
        async () =>
          (await estado(".audio-transporte-cabecalho strong")) === "Gravação do microfone",
      ))
      r.verificacoes.formatoGravacao = await estado(".audio-transporte-cabecalho small")
      r.verificacoes.faixasAposGravar = await recursos()
    } else
      r.erros.push(
        "A entrada sintética não foi aberta: " +
          (await estado(".audio-captura-controles [role=alert]")),
      )
    await driver.click('.window-controls [aria-label="Fechar"]')
    await driver.wait(".home-stage")
    await pss("fechouPet")
    await driver.click(".guitar-module")
    await driver.wait(".tuner-grid")
    if (process.env.PANDA_FIREFOX_MONITOR === "1" && nome === "Firefox") {
      const dispositivo = await js(`const s = document.querySelector('.audio-dispositivo select');
        return [...s.options].find(o=>o.textContent.toLowerCase().includes('panda_mi'))?.value || '';`)
      if (dispositivo)
        await js(
          `const s=document.querySelector('.audio-dispositivo select');
        s.value=arguments[0]; s.dispatchEvent(new Event('change',{bubbles:true}));`,
          dispositivo,
        )
      r.verificacoes.entradaVirtualIdentificada = !!dispositivo
    }
    await marca()
    await js(`const leitura=document.querySelector('.pitch-reading strong');
      const observador=new MutationObserver(()=>{
        if(leitura.textContent.includes('82.') && !window.pandaQA.notaVisivel) {
          window.pandaQA.notaVisivel=performance.now();
          observador.disconnect();
        }
      });
      observador.observe(leitura,{subtree:true,childList:true,characterData:true});
      window.pandaQA.desconectarAmostra=()=>observador.disconnect();`)
    await acionar("Iniciar afinador ao vivo")
    const afinador = await esperarAte(
      async () => (await estado(".pitch-reading strong")).includes("82."),
      3200,
    )
    const erroAfinador = await estado(".tuner-stage [role=alert]")
    r.verificacoes.afinador = {
      sinalAtivo: (await recursos()).faixasAtivas > 0,
      detectouMiGrave: !!afinador,
      ...(afinador
        ? await js(`const qa=window.pandaQA; return {
        desdeCliqueMs: Math.round(qa.notaVisivel-qa.momento), desdeEntradaMs: Math.round(qa.notaVisivel-qa.entradaDisponivel) };`)
        : {}),
      leitura: await estado(".pitch-reading"),
      nivel: await estado(".tuner-grid .audio-medidor span"),
      ...(erroAfinador ? { mensagem: erroAfinador } : {}),
    }
    await js("window.pandaQA.desconectarAmostra?.()")
    if ((await recursos()).faixasAtivas > 0) await acionar("Parar afinador")
    await driver.click('[aria-label="Fechar Tutor"]')
    await driver.wait(".home-stage")

    if (c.id === "1440" && capturou) {
      r.verificacoes.ciclos = []
      for (let i = 0; i < 20; i++) {
        await driver.click(".voice-module")
        await driver.wait(".transcribe-layout")
        await acionar("Gravar áudio")
        if (!(await esperarAte(async () => (await recursos()).faixasAtivas > 0, 2500)))
          throw new Error("Entrada não iniciou no ciclo " + (i + 1))
        await driver.click('.window-controls [aria-label="Fechar"]')
        await driver.wait(".home-stage")
        await esperarAte(async () => (await recursos()).contextosAbertos === 0)
        const atual = await recursos()
        r.verificacoes.ciclos.push(atual)
      }
    }
    const final = await esperarAte(async () => {
      const atual = await recursos()
      return !atual.faixasAtivas &&
        !atual.nos &&
        !atual.contextosAbertos &&
        !atual.ondas &&
        !atual.raf
        ? atual
        : null
    }, 4000)
    r.verificacoes.encerramentos = await js("return window.pandaQA.encerramentos")
    r.verificacoes.recursosFinais = final || (await recursos())
    r.verificacoes.recursosLiberados = !!final
    r.verificacoes.rede = await js(
      `return { chamadas:window.pandaQA.red, recursos:performance.getEntriesByType('resource').map(x=>({tipo:x.initiatorType, origem:new URL(x.name).origin})) };`,
    )
    r.verificacoes.semEnvioDeMidia =
      await js(`return !window.pandaQA.red.some(x=> x.metodo!=='GET' || ![location.origin,'null'].includes(new URL(x.url, location.href).origin)) &&
      performance.getEntriesByType('resource').every(x => [location.origin,'null'].includes(new URL(x.name).origin));`)
  } catch (erro) {
    r.erros.push(String(erro.stack || erro).slice(0, 1100))
  } finally {
    await driver.close()
  }
  return r
}

async function main() {
  const desejados = process.argv.slice(2)
  const resultados = []
  const escala = process.env.PANDA_CENARIO_AUDIO
  await fs.mkdir("evidencias", { recursive: true })
  for (const nome of desejados.length ? desejados : Object.keys(bin)) {
    let browser
    try {
      if (nome !== "Firefox")
        browser = await chromium.launch({
          headless: true,
          executablePath: path.resolve(bin[nome]),
          args: [
            "--no-proxy-server",
            "--use-fake-ui-for-media-stream",
            "--use-fake-device-for-media-stream",
            "--use-file-for-fake-audio-capture=" + path.join(fixtures, "mi-grave.wav"),
          ],
        })
      for (const c of cenarios.filter((c) => !escala || c.id === escala)) {
        const resultado = await teste(browser, nome, c)
        resultados.push(resultado)
        console.log(
          nome,
          c.id,
          resultado.codecs.map((x) => [x.formato, x.aceito, x.erro || x.fase]),
          resultado.erros,
        )
      }
    } catch (e) {
      const erro = String(e)
        .split("\n")
        .filter((l) => /FATAL|Error:|ERROR/.test(l))
        .slice(0, 4)
        .join("\n")
      resultados.push({ navegador: nome, bloqueado: erro.slice(0, 1000) })
      console.log(nome, erro)
    } finally {
      await browser?.close()
    }
    await fs.writeFile(
      `evidencias/audio-${nome}.json`,
      JSON.stringify(
        resultados.filter((x) => x.navegador === nome),
        null,
        2,
      ),
    )
  }
}
main().catch((erro) => {
  console.error(erro)
  process.exitCode = 1
})

const { chromium } = require("playwright-core")
const fs = require("node:fs/promises")
const assert = require("node:assert/strict")
const { bin, sessao, cenarios, base } = require("./matriz.cjs")

const pausa = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const seletorArquivo = "input[type=file][aria-label='Arquivo de áudio local']"
const fixture = process.env.PANDA_FIXTURE_TRANSCRICAO
if (!fixture) throw new Error("Informe PANDA_FIXTURE_TRANSCRICAO.")

async function fluxo(browser, nome, cenario) {
  const tab = await sessao(browser, nome, cenario)
  const r = { navegador: nome, versao: tab.name, cenario, passou: false }
  async function esperar(fn, descricao, limite = 10000) {
    for (let fim = Date.now() + limite; Date.now() < fim;) {
      const valor = await fn()
      if (valor) return valor
      await pausa(100)
    }
    throw new Error("Tempo excedido: " + descricao)
  }
  async function clicar(label) {
    await esperar(
      () =>
        tab.js(
          `
      const botao = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === arguments[0] && !b.disabled);
      document.querySelector('[data-qa-transcricao]')?.removeAttribute('data-qa-transcricao');
      botao?.setAttribute('data-qa-transcricao', '');
      return Boolean(botao);`,
          label,
        ),
      label,
    )
    await tab.click("[data-qa-transcricao]")
  }
  const verificacoes = {}
  try {
    await tab.goto(base)
    await tab.wait(".home-stage")
    await tab.js(`
      const fetchOriginal = window.fetch;
      window.registrosTranscricao = [];
      window.fetch = async (...args) => {
        const [alvo, opcoes] = args;
        const url = new URL(alvo, location.href);
        if (!url.pathname.startsWith('/api/transcricao/')) return fetchOriginal(...args);
        const registro = { path: url.pathname.split('/').slice(0, 5).join('/'), metodo: opcoes?.method || 'GET', bytes: opcoes?.body?.size || 0 };
        window.registrosTranscricao.push(registro);
        const inicio = performance.now();
        const resposta = await fetchOriginal(...args);
        registro.status = resposta.status;
        registro.ms = Math.round(performance.now() - inicio);
        if (resposta.ok && url.pathname.includes('/jobs/')) {
          const corpo = await resposta.clone().json();
          registro.estado = corpo.estado;
          registro.filaMs = corpo.filaMs;
          registro.processamentoMs = corpo.processamentoMs;
        }
        return resposta;
      };`)
    await tab.click(".voice-module")
    await tab.wait(".app-window")
    if (nome === "Firefox") {
      const dados = (await fs.readFile(fixture)).toString("base64")
      await tab.js(
        `
        const entrada = document.querySelector(arguments[0]);
        const arquivo = new File([Uint8Array.from(atob(arguments[1]), ch => ch.charCodeAt(0))], 'fala.wav', { type: 'audio/wav' });
        const lista = new DataTransfer();
        lista.items.add(arquivo);
        entrada.files = lista.files;
        entrada.dispatchEvent(new Event('change', { bubbles: true }));`,
        seletorArquivo,
        dados,
      )
    } else await tab.arquivo(seletorArquivo, fixture)
    await clicar("Verificar conexão")
    await clicar("Preparar envio")
    verificacoes.semEnvioAteConfirmar = await tab.js(
      "return !window.registrosTranscricao.some(x=>x.metodo==='POST')",
    )
    assert.equal(verificacoes.semEnvioAteConfirmar, true)
    await clicar("Voltar sem enviar")
    assert.equal(
      await tab.js("return window.registrosTranscricao.filter(x=>x.metodo==='POST').length"),
      0,
    )
    await clicar("Preparar envio")
    const inicio = Date.now()
    await clicar("Confirmar e enviar áudio")
    await esperar(
      () =>
        tab.js(
          "return [...document.querySelectorAll('[role=status]')].some(x=>x.textContent==='Transcrição concluída')",
        ),
      "resultado real",
      25000,
    )
    verificacoes.tempoAteResultadoMs = Date.now() - inicio
    const antes = await tab.js("return document.querySelector('textarea').value")
    await clicar("Usar resultado no editor")
    assert.equal(await tab.js("return document.querySelector('textarea').value"), antes)
    await clicar("Confirmar substituição do texto")
    const texto = await tab.js("return document.querySelector('textarea').value")
    assert.match(texto, /panda/i)
    assert.match(texto, /português|transcri/i)
    verificacoes.resultadoRealAplicado = true
    verificacoes.fluxoDeRede = await tab.js("return window.registrosTranscricao")
    assert.equal(
      verificacoes.fluxoDeRede.filter(
        (x) => x.metodo === "POST" && x.status === 202 && x.bytes > 44,
      ).length,
      1,
    )
    assert.ok(verificacoes.fluxoDeRede.some((x) => x.estado === "concluido"))
    verificacoes.viewport = await tab.js(
      "return { w: innerWidth, h: innerHeight, dpr: devicePixelRatio, largura: document.documentElement.scrollWidth }",
    )
    assert.equal(verificacoes.viewport.w, cenario.w)
    assert.equal(verificacoes.viewport.h, cenario.h)
    assert.equal(verificacoes.viewport.dpr, cenario.dpr)
    assert.equal(verificacoes.viewport.largura, cenario.w)
    r.passou = true
  } catch (erro) {
    r.erro = String(erro).slice(0, 1250)
    r.diagnostico = await tab
      .js(
        "return { status: document.querySelector('[role=alert]')?.textContent, fluxos: window.registrosTranscricao }",
      )
      .catch(() => null)
  } finally {
    r.verificacoes = verificacoes
    await tab.close()
  }
  return r
}

async function main() {
  await fs.mkdir("evidencias", { recursive: true })
  let falhou = false
  for (const nome of ["Chrome", "Firefox", "Edge"]) {
    if (!bin[nome]) continue
    const linhas = []
    let browser
    try {
      if (nome !== "Firefox") {
        browser = await chromium.launch({ executablePath: bin[nome], headless: true })
      }
      for (const cenario of cenarios) {
        const resultado = await fluxo(browser, nome, cenario)
        linhas.push(resultado)
        if (!resultado.passou) falhou = true
        console.log(nome, cenario.id, resultado.passou ? "passou" : resultado.erro)
      }
    } catch (erro) {
      if (nome !== "Edge") falhou = true
      linhas.push({
        navegador: nome,
        bloqueado:
          String(erro)
            .split("\n")
            .filter((l) => /socket\(\)|Operation not permitted|browserType.launch/.test(l))
            .slice(0, 6)
            .join("\n") || String(erro).slice(0, 500),
      })
    } finally {
      await browser?.close()
    }
    await fs.writeFile("evidencias/transcricao-" + nome + ".json", JSON.stringify(linhas, null, 2))
  }
  process.exitCode = falhou ? 1 : 0
}

main().catch((erro) => {
  console.error(erro)
  process.exitCode = 1
})

const { chromium } = require("playwright-core")
const fs = require("node:fs/promises")
const { bin, sessao, cenarios } = require("./matriz.cjs")
async function main() {
  await fs.mkdir("evidencias", { recursive: true })
  const url = process.env.PANDA_ESTUDO_QA_URL || "http://127.0.0.1:45376/qa/estudo-offline.html"
  let falhou = false
  for (const nome of process.argv.slice(2).length
    ? process.argv.slice(2)
    : ["Chrome", "Firefox", "Edge"]) {
    let browser, teste, resultado
    try {
      if (nome !== "Firefox")
        browser = await chromium.launch({ executablePath: bin[nome], headless: true })
      teste = await sessao(browser, nome, cenarios[1])
      await teste.goto(url)
      await teste.wait('#resultado[data-pronto="true"]')
      resultado = JSON.parse(
        await teste.js('return document.querySelector("#resultado").textContent'),
      )
      resultado.passou =
        !resultado.erro &&
        [...resultado.loops, ...resultado.pulsos, ...resultado.taxas, ...resultado.tons].every(
          (x) => x.passou,
        )
      if (!resultado.passou) falhou = true
    } catch (e) {
      resultado = { bloqueado: String(e).split("\n").slice(0, 6).join("\n").slice(0, 1600) }
    } finally {
      await teste?.close()
      await browser?.close()
    }
    await fs.writeFile(`evidencias/estudo-offline-${nome}.json`, JSON.stringify(resultado, null, 2))
    console.log(
      nome,
      JSON.stringify({
        passou: resultado.passou,
        bloqueado: resultado.bloqueado,
        erro: resultado.erro,
      }),
    )
  }
  if (falhou) process.exitCode = 1
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})

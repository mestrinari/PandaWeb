const fs = require("node:fs/promises")
const { sessao, cenarios, base } = require("./matriz.cjs")

async function main() {
  const navegador = await sessao(null, "Firefox", cenarios[1], true)
  let resultado
  try {
    await navegador.goto(base)
    await navegador.wait(".home-stage")
    await navegador.click(".guitar-module")
    await navegador.wait(".tuner-grid")
    await navegador.js(`
      navigator.mediaDevices.getUserMedia = async () => {
        const ctx=new AudioContext(), destino=ctx.createMediaStreamDestination();
        const tom=ctx.createOscillator(), ganho=ctx.createGain();
        tom.frequency.value=82.406889; ganho.gain.value=0.32;
        tom.connect(ganho).connect(destino); tom.start();
        const track=destino.stream.getAudioTracks()[0], parar=track.stop.bind(track);
        track.stop=()=>{
          parar(); tom.stop(); tom.disconnect(); ganho.disconnect(); destino.disconnect(); void ctx.close();
          window.pandaTom.encerrada=true;
        };
        await ctx.resume();
        window.pandaTom={inicio:performance.now(),encerrada:false};
        return destino.stream;
      };
    `)
    await navegador.click(".tuner-grid .live-actions button")
    const limite = Date.now() + 9000
    let amostra
    while (Date.now() < limite) {
      amostra = await navegador.js(`return {
        texto:document.querySelector('.pitch-reading')?.textContent,
        nivel:document.querySelector('.tuner-grid .audio-medidor span')?.textContent,
        tempo:window.pandaTom ? Math.round(performance.now()-window.pandaTom.inicio) : null,
        aviso:document.querySelector('.tuner-stage [role=alert]')?.textContent,
      };`)
      if (amostra.texto?.includes("82.") || amostra.aviso) break
      await new Promise((resolve) => setTimeout(resolve, 45))
    }
    await navegador.click('[aria-label="Fechar Tutor"]')
    await navegador.wait(".home-stage")
    await new Promise((resolve) => setTimeout(resolve, 100))
    resultado = {
      navegador: "Firefox",
      versao: navegador.name,
      entrada: "Oscilador Web Audio de 82,406889 Hz em MediaStreamDestination",
      amostra,
      encerrada: await navegador.js("return window.pandaTom?.encerrada ?? null"),
    }
  } finally {
    await navegador.close()
  }
  await fs.mkdir("evidencias", { recursive: true })
  await fs.writeFile("evidencias/afinador-sintetico.json", JSON.stringify(resultado, null, 2))
  console.log(JSON.stringify(resultado))
}
main().catch((erro) => {
  console.error(erro)
  process.exitCode = 1
})

import { cordas, criarEstimador, medirAfinacao } from "../src/audio/afinador/pitch.ts"

const resultados = [44100, 48000, 96000].map((taxa) => {
  const medir = criarEstimador(taxa, 4096)
  return {
    taxa,
    cordas: cordas.map((midi, i) => {
      const hz = 440 * 2 ** ((midi - 69) / 12)
      const pcm = Float32Array.from({ length: 4096 }, (_, j) => {
        const x = (2 * Math.PI * hz * (j + i * taxa * 0.048)) / taxa
        return 0.22 * Math.sin(x) + 0.15 * Math.sin(2 * x) + 0.06 * Math.sin(3 * x)
      })
      const leitura = medirAfinacao(medir(pcm), 440, null)
      return {
        nota: leitura.nota,
        referenciaHz: hz,
        medidoHz: leitura.hz,
        cents: leitura.cents,
        confianca: leitura.confianca,
      }
    }),
  }
})
process.stdout.write(JSON.stringify(resultados, null, 2) + "\n")

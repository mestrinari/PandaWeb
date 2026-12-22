export const NOTAS = [
  "Do",
  "Do♯",
  "Re",
  "Re♯",
  "Mi",
  "Fa",
  "Fa♯",
  "Sol",
  "Sol♯",
  "La",
  "La♯",
  "Si",
] as const

export const NOTAS_PARA_CIFRA: Record<string, string> = {
  Do: "C",
  "Do♯": "C#",
  Re: "D",
  "Re♯": "D#",
  Mi: "E",
  Fa: "F",
  "Fa♯": "F#",
  Sol: "G",
  "Sol♯": "G#",
  La: "A",
  "La♯": "A#",
  Si: "B",
}

export const ENARMONICOS: Record<string, number> = {
  Dó: 0,
  Ré: 2,
  Mi: 4,
  Fá: 5,
  Sol: 7,
  Lá: 9,
  Si: 11,
}

export const ESCALAS = {
  Maior: [0, 2, 4, 5, 7, 9, 11],
  "Menor natural": [0, 2, 3, 5, 7, 8, 10],
  "Pentatônica maior": [0, 2, 4, 7, 9],
  "Pentatônica menor": [0, 3, 5, 7, 10],
  "Menor harmônica": [0, 2, 3, 5, 7, 8, 11],
} as const

export const ACORDES = {
  Maior: [0, 4, 7],
  Menor: [0, 3, 7],
  "Dominante (7)": [0, 4, 7, 10],
  "Maior com sétima (maj7)": [0, 4, 7, 11],
  Diminuto: [0, 3, 6],
} as const

export const INTERVALOS = [
  "Uníssono",
  "Segunda menor",
  "Segunda maior",
  "Terça menor",
  "Terça maior",
  "Quarta justa",
  "Trítono",
  "Quinta justa",
  "Sexta menor",
  "Sexta maior",
  "Sétima menor",
  "Sétima maior",
  "Oitava justa",
] as const

export type NomeEscala = keyof typeof ESCALAS
export type NomeAcorde = keyof typeof ACORDES

const DIATONICAS = Object.keys(ENARMONICOS)

const GRAUS_ESCALA: Record<NomeEscala, readonly number[]> = {
  Maior: [0, 1, 2, 3, 4, 5, 6],
  "Menor natural": [0, 1, 2, 3, 4, 5, 6],
  "Pentatônica maior": [0, 1, 2, 4, 5],
  "Pentatônica menor": [0, 2, 3, 4, 6],
  "Menor harmônica": [0, 1, 2, 3, 4, 5, 6],
}

const GRAUS_INTERVALO = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6, 7] as const

const BASES_NOTA: Record<string, string> = { Do: "Dó", Re: "Ré", Mi: "Mi", Fa: "Fá", Sol: "Sol", La: "Lá", Si: "Si" }
function decomporNota(nota: string): { base: string; acidente: number } {
  const limpa = nota.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  const partes = /^(Do|Re|Mi|Fa|Sol|La|Si)([♯♭#b]*)$/.exec(limpa)
  if (!partes) throw new Error("Nota musical inválida.")
  const acidente = [...partes[2]].reduce((s, c) => s + (c === "♯" || c === "#" ? 1 : -1), 0)
  return { base: BASES_NOTA[partes[1]], acidente }
}
export function spell(root: string, offset: number, degree: number): string {
  const raiz = decomporNota(root)
  const note = DIATONICAS[((DIATONICAS.indexOf(raiz.base) + degree) % 7 + 7) % 7]
  const alvo = ENARMONICOS[raiz.base] + raiz.acidente + offset
  const delta = ((alvo - ENARMONICOS[note] + 18) % 12 + 12) % 12 - 6
  return note + (delta > 0 ? "♯".repeat(delta) : "♭".repeat(-delta))
}

export function construirEscala(root: string, scale: NomeEscala): string[] {
  const graus = GRAUS_ESCALA[scale]
  return ESCALAS[scale].map((n, j) => spell(root, n, graus[j]))
}

export function construirAcorde(root: string, chord: NomeAcorde): string[] {
  return ACORDES[chord].map((n, j) => spell(root, n, j * 2))
}

export function construirIntervalo(
  root: string,
  interval: string,
): { notas: string[]; semitons: number } {
  const i = Math.max(0, (INTERVALOS as readonly string[]).indexOf(interval))
  return {
    notas: [root, spell(root, i, GRAUS_INTERVALO[i])],
    semitons: i,
  }
}

export function notaParaSemitom(nota: string): number {
  const { base, acidente } = decomporNota(nota)
  return ((ENARMONICOS[base] + acidente) % 12 + 12) % 12
}

export function frequenciaPorMidi(midi: number, referenciaLa = 440): number {
  return Number((referenciaLa * 2 ** ((midi - 69) / 12)).toFixed(2))
}

export function sequenciaParaFrequencias(notas: string[], oitavaBase = 4): number[] {
  let midiAnterior = -1
  return notas.map((nota) => {
    const semitom = notaParaSemitom(nota)
    let midi = (oitavaBase + 1) * 12 + semitom
    while (midi <= midiAnterior) midi += 12
    midiAnterior = midi
    return frequenciaPorMidi(midi)
  })
}

export async function tocarSequenciaWebAudio(
  notas: string[],
  modo: "sequencial" | "simultaneo",
): Promise<void> {
  if (typeof window === "undefined" || typeof window.AudioContext === "undefined") {
    return
  }
  const freqs = sequenciaParaFrequencias(notas, 4)
  if (freqs.length === 0) return

  const ctx = new window.AudioContext()
  try {
    await ctx.resume()
    const inicio = ctx.currentTime + 0.02
    const duracaoNota = modo === "sequencial" ? 0.34 : 0.85
    const passo = modo === "sequencial" ? 0.28 : 0
    const ganhoBase = modo === "sequencial" ? 0.16 : 0.11

    freqs.forEach((freq, idx) => {
      const t0 = inicio + idx * passo
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = "triangle"
      osc.frequency.setValueAtTime(freq, t0)
      gain.gain.setValueAtTime(0.0001, t0)
      gain.gain.exponentialRampToValueAtTime(ganhoBase, t0 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duracaoNota)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t0)
      osc.stop(t0 + duracaoNota + 0.02)
      osc.onended = () => {
        osc.disconnect()
        gain.disconnect()
      }
    })

    const duracaoTotalMs = (freqs.length * passo + duracaoNota + 0.15) * 1000
    await new Promise<void>((resolve) => {
      window.setTimeout(() => {
        void ctx.close().finally(resolve)
      }, duracaoTotalMs)
    })
  } catch {
    await ctx.close().catch(() => undefined)
  }
}

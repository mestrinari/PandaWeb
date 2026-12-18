import { PitchDetector } from "pitchy"

export class Tracker {
  detector: PitchDetector<Float32Array>
  history: number[] = []
  misses = 0
  constructor(size: number) {
    this.detector = PitchDetector.forFloat32Array(size)
  }
  read(input: Float32Array, rate: number) {
    let sum = 0
    for (const x of input) sum += x * x
    const db = 10 * Math.log10(sum / input.length + 1e-12)
    const [hz, clarity] =
      db > -58 ? this.detector.findPitch(input, rate) : [0, 0]
    if (!(hz >= 30 && hz <= 2000 && clarity >= 0.9)) {
      if (++this.misses >= 3) this.history = []
      return { db, hz: 0, clarity }
    }
    this.misses = 0
    const prev = this.history.at(-1)
    if (prev && Math.abs(1200 * Math.log2(hz / prev)) > 80) this.history = []
    this.history.push(hz)
    if (this.history.length > 5) this.history.shift()
    const values = this.history.slice().sort((a, b) => a - b)
    return { db, hz: values[Math.floor(values.length / 2)], clarity }
  }
}
export function note(hz: number, a: number) {
  const midi = 69 + 12 * Math.log2(hz / a),
    n = Math.round(midi)
  return {
    name:
      [
        "Dó",
        "Dó♯",
        "Ré",
        "Ré♯",
        "Mi",
        "Fá",
        "Fá♯",
        "Sol",
        "Sol♯",
        "Lá",
        "Lá♯",
        "Si",
      ][n % 12] +
      (Math.floor(n / 12) - 1),
    cents: 100 * (midi - n),
  }
}

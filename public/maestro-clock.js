// A fase é medida em células. O resto fracionário passa para a próxima célula.
class MaestroClock extends AudioWorkletProcessor {
  constructor() {
    super()
    this.phase = 1
    this.index = 0
    this.running = true
    this.age = new Int32Array(4).fill(-1)
    this.bank = [0, 1, 2, 3].map((i) => {
      const duration = [0.026, 0.052, 0.033, 0.049][i]
      const samples = new Float32Array(Math.ceil(duration * sampleRate))
      for (let j = 0; j < samples.length; j++) {
        const t = j / sampleRate,
          a = 2 * Math.PI * t
        const wave = [
          Math.sin(a * 1860),
          Math.sin(a * 260 + 5 * (1 - Math.exp(-300 * t))),
          0.7 * Math.sin(a * 820) + 0.3 * Math.sin(a * 1380),
          0.55 * Math.sin(a * 540) + 0.45 * Math.sin(a * 800),
        ][i]
        samples[j] = wave * Math.exp((-7 * t) / duration)
      }
      return samples
    })
    this.port.onmessage = ({ data }) => {
      if (data === null) this.running = false
      else this.config = data
    }
  }
  process(_, outputs) {
    const out = outputs[0][0],
      c = this.config
    if (!this.running) return false
    if (!c) return true
    const step = (c.bpm * c.divisions) / (60 * sampleRate)
    for (let k = 0; k < out.length; k++) {
      if (this.phase >= 1 - step / 2 - 1e-10) {
        this.phase -= 1
        const mask = c.cells[this.index]
        for (let s = 0; s < 4; s++) if (mask & (1 << s)) this.age[s] = 0
        this.port.postMessage({
          index: this.index,
          time: (currentFrame + k) / sampleRate,
        })
        this.index = (this.index + 1) % c.cells.length
      }
      let value = 0
      for (let s = 0; s < 4; s++) {
        const n = this.age[s]
        if (n < 0) continue
        value += this.bank[s][n] * c.levels[s]
        this.age[s] = n + 1 === this.bank[s].length ? -1 : n + 1
      }
      out[k] = Math.tanh(value * 0.54)
      this.phase += step
    }
    return true
  }
}
registerProcessor("maestro-clock", MaestroClock)

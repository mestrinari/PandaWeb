export function wavPCM({ segundos = 0.5, canais = 1, taxa = 48000, hz = 82.4069 } = {}) {
  const frames = Math.round(segundos * taxa)
  const bytes = new ArrayBuffer(44 + frames * canais * 2)
  const data = new DataView(bytes)
  const palavras = { 0: "RIFF", 8: "WAVE", 12: "fmt ", 36: "data" }
  for (const [pos, texto] of Object.entries(palavras)) {
    ;[...texto].forEach((c, i) => data.setUint8(Number(pos) + i, c.charCodeAt(0)))
  }
  data.setUint32(4, bytes.byteLength - 8, true)
  data.setUint32(16, 16, true)
  data.setUint16(20, 1, true)
  data.setUint16(22, canais, true)
  data.setUint32(24, taxa, true)
  data.setUint32(28, taxa * canais * 2, true)
  data.setUint16(32, canais * 2, true)
  data.setUint16(34, 16, true)
  data.setUint32(40, frames * canais * 2, true)
  for (let i = 0; i < frames * canais; i++) {
    data.setInt16(
      44 + i * 2,
      Math.round(7000 * Math.sin((2 * Math.PI * hz * Math.floor(i / canais)) / taxa)),
      true,
    )
  }
  return bytes
}

const nomes = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"]
export const cordas = [40, 45, 50, 55, 59, 64] as const
export type Pitch = { hz: number; confianca: number }
export type Afinacao = Pitch & { midi: number; nota: string; cents: number }

export function nomeNota(midi: number) {
  return nomes[midi % 12] + (Math.floor(midi / 12) - 1)
}

export function medirAfinacao(pitch: Pitch, a4: number, corda: number | null): Afinacao {
  const midiFracionario = 69 + 12 * Math.log2(pitch.hz / a4)
  const alvo =
    corda ??
    cordas.reduce((a, b) =>
      Math.abs(a - midiFracionario) <= Math.abs(b - midiFracionario) ? a : b,
    )
  return { ...pitch, midi: alvo, nota: nomeNota(alvo), cents: (midiFracionario - alvo) * 100 }
}

export function criarEstimador(taxaOrigem: number, janela: number) {
  const fator = Math.max(1, Math.floor(taxaOrigem / 12000))
  const taxa = taxaOrigem / fator
  const amostras = new Float32Array(Math.floor(janela / fator))
  const minimo = Math.floor(taxa / 400)
  const maximo = Math.min(Math.ceil(taxa / 65), Math.floor(amostras.length / 2) - 1)
  const tempos = new Float32Array(maximo + 2)
  const comparacoes = amostras.length - maximo - 1
  return (pcm: Float32Array): Pitch | null => {
    let energia = 0,
      media = 0
    for (let i = 0; i < amostras.length; i++) {
      let total = 0
      for (let j = 0; j < fator; j++) total += pcm[i * fator + j]
      const valor = total / fator
      amostras[i] = valor
      media += valor
      energia += valor * valor
    }
    media /= amostras.length
    if (energia / amostras.length - media * media < 0.00004 || maximo <= minimo) return null

    let acumulada = 0
    tempos[0] = 1
    for (let atraso = 1; atraso <= maximo + 1; atraso++) {
      let erro = 0
      for (let i = 0; i < comparacoes; i++) {
        const d = amostras[i] - amostras[i + atraso]
        erro += d * d
      }
      acumulada += erro
      tempos[atraso] = acumulada > 0 ? (erro * atraso) / acumulada : 1
    }
    let periodo = 2
    while (periodo <= maximo && tempos[periodo] >= 0.16) periodo++
    if (periodo > maximo) return null
    while (periodo < maximo && tempos[periodo + 1] < tempos[periodo]) periodo++
    if (periodo < minimo) return null
    const a = tempos[periodo - 1],
      b = tempos[periodo],
      c = tempos[periodo + 1]
    const denominador = 2 * (a + c - 2 * b)
    const fracao =
      Math.abs(denominador) > 1e-8 ? Math.max(-0.5, Math.min(0.5, (a - c) / denominador)) : 0
    return { hz: taxa / (periodo + fracao), confianca: 1 - b }
  }
}

export function filtroEstavel() {
  let ultima: Pitch | null = null
  let repeticoes = 0
  return (pitch: Pitch | null): Pitch | null => {
    if (!pitch) {
      ultima = null
      repeticoes = 0
      return null
    }
    const proxima = ultima && Math.abs(1200 * Math.log2(pitch.hz / ultima.hz)) <= 18
    repeticoes = proxima ? repeticoes + 1 : 1
    ultima = pitch
    return repeticoes >= 3 ? pitch : null
  }
}

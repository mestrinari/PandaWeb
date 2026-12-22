const MAX_SEG = 30
const MAX_BYTES = 64 * 1024 * 1024

export function tamanhoPreparacao(
  frames: number,
  canais: number,
  taxa: number,
  velocidade: number,
) {
  const saida = Math.round(frames / velocidade)
  if (
    velocidade < 0.75 ||
    velocidade > 1.25 ||
    !Number.isFinite(velocidade) ||
    frames < taxa * 0.08 ||
    frames > taxa * MAX_SEG ||
    (frames + saida * 2) * canais * 4 > MAX_BYTES
  ) {
    throw new Error("Pitch lock requer trecho de 80 ms a 30 s dentro do orçamento de 64 MiB.")
  }
  return saida
}

/** WSOLA. A escolha do deslocamento usa todos os canais e é aplicada a cada canal. */
export function esticar(
  canais: Float32Array[],
  taxa: number,
  velocidade: number,
): Float32Array<ArrayBuffer>[] {
  const comprimento = canais[0].length
  const n = tamanhoPreparacao(comprimento, canais.length, taxa, velocidade)
  const passo = Math.round(taxa * 0.015)
  const janela = passo * 2
  const busca = Math.round(taxa * 0.012)
  const saida = canais.map(() => new Float32Array(n))
  for (let c = 0; c < canais.length; c++) saida[c].set(canais[c].subarray(0, Math.min(n, janela)))

  for (let destino = passo; destino < n; destino += passo) {
    const esperado = Math.min(comprimento - janela, Math.round(destino * velocidade))
    const de = Math.max(0, esperado - busca)
    const ate = Math.min(comprimento - janela, esperado + busca)
    const limites = Math.min(passo, n - destino)
    const pontuar = (origem: number) => {
      let produto = 0,
        energiaA = 0,
        energiaB = 0
      for (let c = 0; c < canais.length; c++) {
        for (let i = 0; i < limites; i += 4) {
          const a = saida[c][destino + i],
            b = canais[c][origem + i]
          produto += a * b
          energiaA += a * a
          energiaB += b * b
        }
      }
      return (
        produto / Math.sqrt(energiaA * energiaB + 1e-16) -
        (0.01 * Math.abs(origem - esperado)) / busca
      )
    }
    let origem = esperado,
      nota = pontuar(esperado)
    for (let i = de; i <= ate; i += 4) {
      const valor = pontuar(i)
      if (valor > nota) {
        origem = i
        nota = valor
      }
    }
    const melhor = origem
    for (let i = Math.max(de, melhor - 3); i <= Math.min(ate, melhor + 3); i++) {
      const valor = pontuar(i)
      if (valor > nota) {
        origem = i
        nota = valor
      }
    }
    for (let c = 0; c < canais.length; c++) {
      for (let i = 0; i < Math.min(janela, n - destino); i++) {
        if (i < passo) {
          const alpha = i / passo
          saida[c][destino + i] =
            saida[c][destino + i] * (1 - alpha) + canais[c][origem + i] * alpha
        } else saida[c][destino + i] = canais[c][origem + i]
      }
    }
  }
  return saida
}

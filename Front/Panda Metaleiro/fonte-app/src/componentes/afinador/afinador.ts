export type TipoVelocidadeLeitura = 20 | 50 | 100 | 200
export type EstadoAfinacao = "silencio" | "baixo" | "alto" | "afinando" | "afinado" | "instavel"

export interface ResultadoFrequencia {
  frequencia: number
  confianca: number
  rms: number
  pico: number
  decibeis: number
  decibeisPico: number
}

export interface ResultadoNota {
  nome: string
  classe: string
  oitava: number
  cents: number
  midi: number
  frequenciaAlvo: number
}

export interface ResultadoAcorde {
  nome: string
  notas: string[]
  confianca: number
  detectado: boolean
}

export interface ResultadoEstavel extends ResultadoFrequencia, ResultadoNota {
  estado: EstadoAfinacao
  desvioMedio: number
  estabilidade: number
}

export interface PicoEspectral {
  frequencia: number
  magnitude: number
  classeMidi: number
}

export const NOMES_NOTAS = [
  "DO",
  "DO#",
  "RE",
  "RE#",
  "MI",
  "FA",
  "FA#",
  "SOL",
  "SOL#",
  "LA",
  "LA#",
  "SI",
] as const

export const NOMES_NOTAS_PT: Record<string, string> = {
  DO: "Dó",
  "DO#": "Dó#",
  RE: "Ré",
  "RE#": "Ré#",
  MI: "Mi",
  FA: "Fá",
  "FA#": "Fá#",
  SOL: "Sol",
  "SOL#": "Sol#",
  LA: "Lá",
  "LA#": "Lá#",
  SI: "Si",
}

export function calcularRms(amostras: Float32Array): number {
  let soma = 0
  for (let indice = 0; indice < amostras.length; indice += 1) soma += amostras[indice] ** 2
  return Math.sqrt(soma / amostras.length)
}

export function calcularPico(amostras: Float32Array): number {
  let pico = 0
  for (let indice = 0; indice < amostras.length; indice += 1)
    pico = Math.max(pico, Math.abs(amostras[indice]))
  return pico
}

export function amplitudeParaDecibeis(amplitude: number): number {
  return amplitude <= 0.00001 ? -100 : 20 * Math.log10(amplitude)
}

export function decibeisParaAmplitude(decibeis: number): number {
  return 10 ** (decibeis / 20)
}

export function normalizarFrequencia(
  frequencia: number,
  frequenciaMinima = 35,
  frequenciaMaxima = 1800,
): number {
  if (
    !Number.isFinite(frequencia) ||
    frequencia < frequenciaMinima ||
    frequencia > frequenciaMaxima
  )
    return 0
  return frequencia
}

export function detectarFrequenciaAutocorrelacao(
  amostras: Float32Array,
  taxaAmostragem: number,
  frequenciaMinima = 35,
  frequenciaMaxima = 1800,
  limiarRms = 0.008,
): ResultadoFrequencia | null {
  const rms = calcularRms(amostras)
  const pico = calcularPico(amostras)
  const decibeis = amplitudeParaDecibeis(rms)
  const decibeisPico = amplitudeParaDecibeis(pico)
  if (rms < limiarRms) return null

  const atrasoMinimo = Math.max(2, Math.floor(taxaAmostragem / frequenciaMaxima))
  const atrasoMaximo = Math.min(amostras.length - 2, Math.ceil(taxaAmostragem / frequenciaMinima))
  const energia = amostras.length * rms * rms
  let melhorAtraso = -1
  let melhorCorrelacao = 0
  let correlacaoAnterior = 0
  let correlacaoAtual = 0

  for (let atraso = atrasoMinimo; atraso <= atrasoMaximo; atraso += 1) {
    let produto = 0
    let energiaDeslocada = 0
    const limite = amostras.length - atraso
    for (let indice = 0; indice < limite; indice += 1) {
      produto += amostras[indice] * amostras[indice + atraso]
      energiaDeslocada += amostras[indice + atraso] ** 2
    }
    correlacaoAtual = produto / Math.sqrt(Math.max(energia * energiaDeslocada, 0.00000001))
    if (correlacaoAtual > melhorCorrelacao && correlacaoAtual > correlacaoAnterior) {
      melhorCorrelacao = correlacaoAtual
      melhorAtraso = atraso
    }
    correlacaoAnterior = correlacaoAtual
  }

  if (melhorAtraso < 0 || melhorCorrelacao < 0.35) return null
  const atrasoAnterior = Math.max(atrasoMinimo, melhorAtraso - 1)
  const atrasoSeguinte = Math.min(atrasoMaximo, melhorAtraso + 1)
  const esquerda = calcularCorrelacaoNormalizada(amostras, atrasoAnterior, energia)
  const centro = calcularCorrelacaoNormalizada(amostras, melhorAtraso, energia)
  const direita = calcularCorrelacaoNormalizada(amostras, atrasoSeguinte, energia)
  const denominador = 2 * (esquerda - 2 * centro + direita)
  const correcao = Math.abs(denominador) > 0.000001 ? (esquerda - direita) / denominador : 0
  const periodo = melhorAtraso + correcao
  const frequencia = normalizarFrequencia(
    taxaAmostragem / periodo,
    frequenciaMinima,
    frequenciaMaxima,
  )
  if (!frequencia) return null

  return {
    frequencia,
    confianca: Math.min(1, Math.max(0, melhorCorrelacao)),
    rms,
    pico,
    decibeis,
    decibeisPico,
  }
}

function calcularCorrelacaoNormalizada(
  amostras: Float32Array,
  atraso: number,
  energiaBase: number,
): number {
  let produto = 0
  let energiaDeslocada = 0
  for (let indice = 0; indice < amostras.length - atraso; indice += 1) {
    produto += amostras[indice] * amostras[indice + atraso]
    energiaDeslocada += amostras[indice + atraso] ** 2
  }
  return produto / Math.sqrt(Math.max(energiaBase * energiaDeslocada, 0.00000001))
}

export function frequenciaParaNota(frequencia: number, referenciaLa = 440): ResultadoNota {
  const midiReal = 69 + 12 * Math.log2(frequencia / referenciaLa)
  const midi = Math.round(midiReal)
  const cents = Math.round((midiReal - midi) * 100)
  const classe = NOMES_NOTAS[((midi % 12) + 12) % 12]
  return {
    nome: `${classe}${Math.floor(midi / 12) - 1}`,
    classe,
    oitava: Math.floor(midi / 12) - 1,
    cents,
    midi,
    frequenciaAlvo: referenciaLa * 2 ** ((midi - 69) / 12),
  }
}

export function calcularEstadoAfinacao(
  cents: number,
  confianca: number,
  decibeis: number,
  corteInferior: number,
  corteSuperior: number,
): EstadoAfinacao {
  if (decibeis < corteInferior) return "baixo"
  if (decibeis > corteSuperior) return "alto"
  if (confianca < 0.48) return "instavel"
  if (Math.abs(cents) <= 5) return "afinado"
  return "afinando"
}

export function extrairPicosEspectrais(
  espectro: Float32Array,
  taxaAmostragem: number,
  fftSize: number,
  decibeisMinimos: number,
  frequenciaMinima = 55,
  frequenciaMaxima = 1600,
): PicoEspectral[] {
  const picos: PicoEspectral[] = []
  const larguraBin = taxaAmostragem / fftSize
  const indiceInicial = Math.max(2, Math.floor(frequenciaMinima / larguraBin))
  const indiceFinal = Math.min(espectro.length - 2, Math.ceil(frequenciaMaxima / larguraBin))
  for (let indice = indiceInicial; indice <= indiceFinal; indice += 1) {
    const atual = espectro[indice]
    if (atual < decibeisMinimos || atual < espectro[indice - 1] || atual < espectro[indice + 1])
      continue
    const esquerda = espectro[indice - 1]
    const direita = espectro[indice + 1]
    const denominador = esquerda - 2 * atual + direita
    const deslocamento =
      Math.abs(denominador) > 0.001 ? (0.5 * (esquerda - direita)) / denominador : 0
    const frequencia = Math.max(1, (indice + deslocamento) * larguraBin)
    const midi = Math.round(69 + 12 * Math.log2(frequencia / 440))
    picos.push({ frequencia, magnitude: atual, classeMidi: ((midi % 12) + 12) % 12 })
  }
  return picos.sort((a, b) => b.magnitude - a.magnitude).slice(0, 18)
}

export function detectarAcorde(picos: PicoEspectral[], notaPrincipal?: string): ResultadoAcorde {
  if (picos.length < 2)
    return { nome: "Nenhum acorde claro", notas: [], confianca: 0, detectado: false }
  const energiaPorClasse = new Array(12).fill(0) as number[]
  const picoMaisForte = picos[0].magnitude
  picos.forEach((pico) => {
    const peso = Math.max(0, 1 - (picoMaisForte - pico.magnitude) / 35)
    energiaPorClasse[pico.classeMidi] += peso
  })
  const classes = energiaPorClasse
    .map((energia, classe) => ({ energia, classe }))
    .sort((a, b) => b.energia - a.energia)
  const selecionadas = classes
    .filter((item) => item.energia > classes[0].energia * 0.28)
    .slice(0, 4)
    .map((item) => item.classe)
  if (selecionadas.length < 2)
    return {
      nome: "Nota única",
      notas: selecionadas.map((classe) => NOMES_NOTAS[classe]),
      confianca: 0.35,
      detectado: false,
    }

  const notas = selecionadas.map((classe) => NOMES_NOTAS[classe])
  const modelos: Array<{ sufixo: string; intervalos: number[] }> = [
    { sufixo: "", intervalos: [0, 4, 7] },
    { sufixo: "m", intervalos: [0, 3, 7] },
    { sufixo: "dim", intervalos: [0, 3, 6] },
    { sufixo: "sus4", intervalos: [0, 5, 7] },
    { sufixo: "7", intervalos: [0, 4, 7, 10] },
    { sufixo: "maj7", intervalos: [0, 4, 7, 11] },
  ]
  let melhor = { nome: "Acorde não identificado", pontuacao: 0 }
  selecionadas.forEach((raiz) => {
    modelos.forEach((modelo) => {
      const esperado = new Set(modelo.intervalos.map((intervalo) => (raiz + intervalo) % 12))
      const presentes = selecionadas.filter((classe) =>
        esperado.has((classe - raiz + 12) % 12),
      ).length
      const pontuacao =
        presentes / modelo.intervalos.length -
        Math.max(0, selecionadas.length - modelo.intervalos.length) * 0.1
      if (pontuacao > melhor.pontuacao)
        melhor = { nome: `${NOMES_NOTAS[raiz]}${modelo.sufixo}`, pontuacao }
    })
  })
  const confianca = Math.min(0.98, Math.max(0.2, melhor.pontuacao))
  return {
    nome: melhor.pontuacao >= 0.55 ? melhor.nome : "Acorde provável",
    notas,
    confianca,
    detectado: melhor.pontuacao >= 0.55,
  }
}

export function aplicarMediaExponencial(
  valorAnterior: number,
  valorNovo: number,
  suavizacao: number,
): number {
  const fator = Math.min(0.95, Math.max(0.05, 1 - suavizacao / 100))
  return valorAnterior + (valorNovo - valorAnterior) * fator
}

export function formatarDecibeis(valor: number): string {
  return Number.isFinite(valor) ? `${valor.toFixed(1)} dB` : "-- dB"
}

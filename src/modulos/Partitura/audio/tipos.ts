export type FontePartitura = string | Blob | Document | null

export type TimbrePartitura = "piano" | "violao" | "senoide"

export type EstadoReproducao = "parado" | "tocando" | "pausado"

export interface ParteTimeline {
  id: string
  nome: string
  instrumento?: string
}

export interface CompassoTimeline {
  numero: number
  inicioBatidas: number
  duracaoBatidas: number
  numerador: number
  denominador: number
  bpm: number
}

export interface EventoNotaTimeline {
  id: string
  parteId: string
  voz: string
  compasso: number
  inicioBatidas: number
  duracaoBatidas: number
  midi: number
  cifra: string
  oitava: number
  velocity: number
  ehAcorde: boolean
}

export interface TimelinePartitura {
  titulo: string
  bpmPadrao: number
  totalBatidas: number
  partes: ParteTimeline[]
  compassos: CompassoTimeline[]
  eventos: EventoNotaTimeline[]
}

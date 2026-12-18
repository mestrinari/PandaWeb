import * as Tone from "tone";

export type TipoReferenciaAudio = "clique" | "grave" | "madeira" | "cowbell";
export type TipoSubdivisao = "1/4" | "1/8" | "tercinas" | "1/16";
export type TipoCompasso = 2 | 3 | 4 | 6;

export interface ConfiguracaoSubdivisao {
  nome: TipoSubdivisao;
  quantidadePorTempo: number;
  unidadeTone: Tone.Unit.Time;
}

export interface ReferenciaAudio {
  tipo: TipoReferenciaAudio;
  nome: string;
  atalho: string;
  cor: string;
}

export interface CelulaCompasso {
  tempo: number;
  subtempo: number;
  referencias: TipoReferenciaAudio[];
}

export interface InstrumentosMetrônomo {
  clique: Tone.Synth;
  grave: Tone.MembraneSynth;
  madeira: Tone.MetalSynth;
  cowbell: Tone.MetalSynth;
}

export const CONFIGURACOES_SUBDIVISAO: Record<TipoSubdivisao, ConfiguracaoSubdivisao> = {
  "1/4": { nome: "1/4", quantidadePorTempo: 1, unidadeTone: "4n" },
  "1/8": { nome: "1/8", quantidadePorTempo: 2, unidadeTone: "8n" },
  tercinas: { nome: "tercinas", quantidadePorTempo: 3, unidadeTone: "8t" },
  "1/16": { nome: "1/16", quantidadePorTempo: 4, unidadeTone: "16n" },
};

export const REFERENCIAS_AUDIO: ReferenciaAudio[] = [
  { tipo: "clique", nome: "Clique", atalho: "CL", cor: "#60a5fa" },
  { tipo: "grave", nome: "Grave", atalho: "GR", cor: "#f59e0b" },
  { tipo: "madeira", nome: "Madeira", atalho: "MD", cor: "#a78bfa" },
  { tipo: "cowbell", nome: "Cowbell", atalho: "CB", cor: "#34d399" },
];

export function criarInstrumentos(): InstrumentosMetrônomo {
  const clique = new Tone.Synth({
    oscillator: { type: "square" },
    envelope: { attack: 0.001, decay: 0.035, sustain: 0, release: 0.04 },
    volume: -10,
  }).toDestination();

  const grave = new Tone.MembraneSynth({
    pitchDecay: 0.02,
    octaves: 5,
    envelope: { attack: 0.001, decay: 0.22, sustain: 0.01, release: 0.2 },
    volume: -5,
  }).toDestination();

  const madeira = new Tone.MetalSynth({
    harmonicity: 5.1,
    modulationIndex: 16,
    resonance: 3500,
    octaves: 1.5,
    envelope: { attack: 0.001, decay: 0.08, release: 0.04 },
    volume: -15,
  }).toDestination();
  madeira.frequency.value = 900;

  const cowbell = new Tone.MetalSynth({
    harmonicity: 1.8,
    modulationIndex: 28,
    resonance: 2200,
    octaves: 1.2,
    envelope: { attack: 0.001, decay: 0.18, release: 0.08 },
    volume: -13,
  }).toDestination();
  cowbell.frequency.value = 560;

  return { clique, grave, madeira, cowbell };
}

export function criarGradeInicial(
  temposPorCompasso: number,
  subdivisao: TipoSubdivisao,
): CelulaCompasso[] {
  const quantidadePorTempo = CONFIGURACOES_SUBDIVISAO[subdivisao].quantidadePorTempo;
  return Array.from({ length: temposPorCompasso * quantidadePorTempo }, (_, indice) => ({
    tempo: Math.floor(indice / quantidadePorTempo),
    subtempo: indice % quantidadePorTempo,
    referencias: indice % quantidadePorTempo === 0 ? [indice === 0 ? "grave" : "clique"] : [],
  }));
}

export function chaveDaCelula(tempo: number, subtempo: number): string {
  return `${tempo}-${subtempo}`;
}

export function limitarBpm(valor: number): number {
  return Math.min(260, Math.max(30, Math.round(valor) || 120));
}

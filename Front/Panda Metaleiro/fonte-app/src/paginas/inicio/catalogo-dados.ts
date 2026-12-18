import type { Aba } from "../../compartilhado/ui";

export const abasPet = [
  { nome: "Transcrever", icon: "wave", meta: "Áudio e texto" },
  { nome: "Voz & Pet", icon: "spark", meta: "Ollama e síntese" },
  { nome: "Campo Vivo", icon: "layers", meta: "Estruturar e exportar" },
] satisfies Aba[];

export const abasTutor = [
  { nome: "Afinador", icon: "tuner", meta: "SwiftF0 + PESTO" },
  { nome: "Acordes & Harmonia", icon: "chord", meta: "Chordino + BTC" },
  { nome: "Ritmo", icon: "rhythm", meta: "Loops e estudo" },
  { nome: "Estrutura", icon: "structure", meta: "Seções da música" },
  { nome: "Transcrição", icon: "notes", meta: "Notas e partitura" },
  { nome: "MusicXML", icon: "xml", meta: "Editor de código" },
  { nome: "Tutor Panda", icon: "panda", meta: "Ollama + Piper" },
  { nome: "Laboratório IA & Fusão", icon: "lab", meta: "Runs e fusão" },
  { nome: "Stems (Demucs)", icon: "stems", meta: "Demucs e mixagem" },
  { nome: "Utilidades", icon: "settings", meta: "Take, metrônomo e afinador" },
  { nome: "Maestro v2", icon: "activity", meta: "Metrônomo e afinador v2" },
] satisfies Aba[];

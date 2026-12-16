import { create } from "zustand";
import type { Modo } from "../modulos/pet/campo-vivo/esquemas";

type Sessao = {
  modo: Modo;
  rascunhos: Record<Modo, string>;
  preset: string;
  revisaoAutomatica: boolean;
  mudarModo: (modo: Modo) => void;
  selecionarRascunho: (modo: Modo, id: string) => void;
  selecionarPreset: (id: string) => void;
  mudarRevisao: (ativa: boolean) => void;
};

export const useSessao = create<Sessao>(set => ({
  modo: "Tarefa",
  rascunhos: { Chamado: "principal", Tarefa: "principal", Texto: "principal" },
  preset: "refrao",
  revisaoAutomatica: true,
  mudarModo: modo => set({ modo }),
  selecionarRascunho: (modo, id) => set(s => ({ rascunhos: { ...s.rascunhos, [modo]: id } })),
  selecionarPreset: preset => set({ preset }),
  mudarRevisao: revisaoAutomatica => set({ revisaoAutomatica }),
}));

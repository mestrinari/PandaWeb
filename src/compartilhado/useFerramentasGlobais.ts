import { create } from "zustand"

import type { VarianteMetronomo } from "../componentes/Metronomo.tsx"
import type { VarianteAfinador } from "../componentes/afinador/Afinador.tsx"
import type { TipoCompasso } from "../componentes/metronomo.ts"
import type { FontePartitura } from "../modulos/Partitura/audio/useAudioPartitura"

interface EstadoMetronomoGlobal {
  aberto: boolean
  variante: VarianteMetronomo
  bpmInicial?: number
  compassoInicial?: TipoCompasso
}

interface EstadoAfinadorGlobal {
  aberto: boolean
  variante: VarianteAfinador
}

interface EstadoPartituraGlobal {
  aberto: boolean
  source?: FontePartitura
  url?: string
  titulo?: string
}

interface FerramentasGlobaisStore {
  metronomo: EstadoMetronomoGlobal
  afinador: EstadoAfinadorGlobal
  partitura: EstadoPartituraGlobal
  abrirMetronomo: (opcoes?: Partial<Omit<EstadoMetronomoGlobal, "aberto">>) => void
  fecharMetronomo: () => void
  alternarMetronomo: (opcoes?: Partial<Omit<EstadoMetronomoGlobal, "aberto">>) => void
  definirVarianteMetronomo: (variante: VarianteMetronomo) => void
  abrirAfinador: (opcoes?: Partial<Omit<EstadoAfinadorGlobal, "aberto">>) => void
  fecharAfinador: () => void
  alternarAfinador: (opcoes?: Partial<Omit<EstadoAfinadorGlobal, "aberto">>) => void
  definirVarianteAfinador: (variante: VarianteAfinador) => void
  abrirPartitura: (opcoes?: Partial<Omit<EstadoPartituraGlobal, "aberto">>) => void
  fecharPartitura: () => void
  alternarPartitura: () => void
}

export const useFerramentasGlobais = create<FerramentasGlobaisStore>((set) => ({
  metronomo: { aberto: false, variante: "simples" },
  afinador: { aberto: false, variante: "simples" },
  partitura: { aberto: false },

  abrirMetronomo: (opcoes) =>
    set((s) => ({
      metronomo: {
        ...s.metronomo,
        ...opcoes,
        aberto: true,
      },
    })),

  fecharMetronomo: () =>
    set((s) => ({
      metronomo: { ...s.metronomo, aberto: false },
    })),

  alternarMetronomo: (opcoes) =>
    set((s) => ({
      metronomo: {
        ...s.metronomo,
        ...opcoes,
        aberto: !s.metronomo.aberto,
      },
    })),

  definirVarianteMetronomo: (variante) =>
    set((s) => ({
      metronomo: { ...s.metronomo, variante },
    })),

  abrirAfinador: (opcoes) =>
    set((s) => ({
      afinador: {
        ...s.afinador,
        ...opcoes,
        aberto: true,
      },
    })),

  fecharAfinador: () =>
    set((s) => ({
      afinador: { ...s.afinador, aberto: false },
    })),

  alternarAfinador: (opcoes) =>
    set((s) => ({
      afinador: {
        ...s.afinador,
        ...opcoes,
        aberto: !s.afinador.aberto,
      },
    })),

  definirVarianteAfinador: (variante) =>
    set((s) => ({
      afinador: { ...s.afinador, variante },
    })),

  abrirPartitura: (opcoes) =>
    set((s) => ({
      partitura: {
        ...s.partitura,
        ...opcoes,
        aberto: true,
      },
    })),

  fecharPartitura: () =>
    set((s) => ({
      partitura: { ...s.partitura, aberto: false },
    })),

  alternarPartitura: () =>
    set((s) => ({
      partitura: { ...s.partitura, aberto: !s.partitura.aberto },
    })),
}))

import { useState } from "react"
import type { PresetTreinoMochila } from "./abas/MetronomoMochila"
import type { ExercicioMochila } from "./dados/exercicios"
import { PLANO_ESTUDO_INICIAL, esquemaPlanoEstudoMochila } from "./persistencia/esquemas"
import { usePersistenciaMochila } from "./persistencia/usePersistenciaMochila"

export function useAcoesMochila(abrir: (id: string) => boolean, disponivel: (id: string) => boolean) {
  const [preset, setPreset] = useState<PresetTreinoMochila | null>(null)
  const [aviso, avisar] = useState("")
  const { valor: plano, atualizar: atualizarPlano, statusTexto } = usePersistenciaMochila(
    "mochila/plano", esquemaPlanoEstudoMochila, PLANO_ESTUDO_INICIAL
  )

  function treinar(dados: Omit<PresetTreinoMochila, "seq">) {
    if (!abrir("treino")) {
      avisar("Ative a ferramenta de treino para enviar o BPM.")
      return
    }
    setPreset({ ...dados, seq: Date.now() })
    avisar(`Metrônomo ajustado para ${dados.bpm} BPM (${dados.origem}).`)
  }

  function onAdicionarAoPlano(ex: ExercicioMochila) {
    if (!disponivel("plano")) {
      avisar("Ative o plano de estudo para adicionar exercícios.")
      return
    }
    const name = `${ex.title} · ${ex.time} (${ex.bpmSugerido} BPM)`
    const agora = Date.now()
    atualizarPlano(old => {
      const id = old.itens.reduce((n, item) => Math.max(n, item.id + 1), agora)
      return { ...old, itens: [...old.itens, { id, name, done: false }] }
    })
    avisar(`"${ex.title}" adicionado ao plano de estudo.`)
  }

  return {
    abrir, disponivel, aviso, avisar, preset,
    planoProps: { plano, atualizarPlano, statusTexto },
    exerciciosProps: {
      onAdicionarAoPlano,
      onEnviarBpm: (bpm: number, origem: string) => treinar({ bpm, origem }),
      onEnviarParaTreino: (ex: ExercicioMochila) =>
        treinar({ bpm: ex.bpmSugerido, compasso: ex.compassoSugerido, origem: ex.title }),
    },
  }
}

export type ContextoMochila = ReturnType<typeof useAcoesMochila>

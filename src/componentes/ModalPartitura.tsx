import { useState } from "react"

import { JanelaFlutuante } from "../compartilhado/JanelaFlutuante"
import "../componentes/modalFerramenta.css"
import { ScoreView } from "../modulos/Partitura/ScoreView.tsx"
import type { FontePartitura } from "../modulos/Partitura/audio/useAudioPartitura"

export interface ModalPartituraProps {
  aberto: boolean
  onClose: () => void
  source?: FontePartitura
  url?: string
  titulo?: string
}

function ModalPartituraConteudo({
  onClose,
  source,
  url,
  titulo,
}: Omit<ModalPartituraProps, "aberto">) {
  const [posicaoInicial] = useState(() => {
    const w = typeof window !== "undefined" ? window.innerWidth : 1280
    return { x: Math.max(16, Math.round((w - 720) / 2)), y: 68 }
  })

  return (
    <JanelaFlutuante
      icon="notes"
      className="modal-ferramenta modal-ferramenta--partitura"
      title={titulo ?? "Partitura"}
      larguraPadrao={720}
      larguraMinima={320}
      alturaMinima={240}
      posicaoInicial={posicaoInicial}
      onClose={onClose}
    >
      <div style={{ padding: "12px 14px" }}>
        <ScoreView
          source={source}
          url={url}
          tituloDownload={titulo ?? "partitura"}
        />
      </div>
    </JanelaFlutuante>
  )
}

export function ModalPartitura(props: ModalPartituraProps) {
  if (!props.aberto) return null
  return <ModalPartituraConteudo {...props} />
}

export default ModalPartitura

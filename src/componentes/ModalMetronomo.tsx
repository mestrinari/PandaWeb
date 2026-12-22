import { useRef, useState } from "react"

import { Play, Square } from "lucide-react"

import { JanelaFlutuante } from "../compartilhado/JanelaFlutuante"
import Metronomo, { type ControleMetronomo, type VarianteMetronomo } from "./Metronomo.tsx"
import type { TipoCompasso } from "./metronomo.ts"
import "./modalFerramenta.css"

const TAMANHO_METRONOMO: Record<VarianteMetronomo, { largura: number; minima: number }> = {
  estudio: { largura: 680, minima: 320 },
  simples: { largura: 330, minima: 250 },
  micro: { largura: 240, minima: 205 },
}

export interface ModalMetronomoProps {
  aberto: boolean
  onClose: () => void
  variante?: VarianteMetronomo
  varianteInicial?: VarianteMetronomo
  onVarianteChange?: (variante: VarianteMetronomo) => void
  permitirAlternarVariante?: boolean
  bpmInicial?: number
  compassoInicial?: TipoCompasso
}

function ModalMetronomoConteudo({
  onClose,
  variante,
  varianteInicial = "estudio",
  onVarianteChange,
  permitirAlternarVariante = true,
  bpmInicial,
  compassoInicial,
}: Omit<ModalMetronomoProps, "aberto">) {
  const [varianteLocal, setVarianteLocal] = useState<VarianteMetronomo>(varianteInicial)
  const [executando, setExecutando] = useState(false)
  const controleRef = useRef<ControleMetronomo | null>(null)
  const varianteAtual = variante ?? varianteLocal
  const dimensao = TAMANHO_METRONOMO[varianteAtual]

  const [posicaoInicial] = useState(() => {
    const larguraInicial = TAMANHO_METRONOMO[variante ?? varianteInicial].largura
    const w = typeof window !== "undefined" ? window.innerWidth : 1280
    return { x: Math.max(16, w - larguraInicial - 24), y: 76 }
  })

  function selecionarVariante(nova: VarianteMetronomo) {
    if (variante === undefined) setVarianteLocal(nova)
    onVarianteChange?.(nova)
  }

  return (
    <JanelaFlutuante
      icon="rhythm"
      className={`modal-ferramenta modal-ferramenta--${varianteAtual}`}
      title="Metrônomo"
      larguraPadrao={dimensao.largura}
      larguraMinima={dimensao.minima}
      alturaMinima={130}
      chaveTamanho={varianteAtual}
      posicaoInicial={posicaoInicial}
      headerActions={
        <div className="modal-ferramenta-acoes">
          {permitirAlternarVariante && (
            <div
              className="modal-ferramenta-tabs"
              role="group"
              aria-label="Modelo do metrônomo"
            >
              <button
                type="button"
                className={varianteAtual === "estudio" ? "ativo" : ""}
                aria-pressed={varianteAtual === "estudio"}
                onClick={() => selecionarVariante("estudio")}
              >
                Estúdio
              </button>
              <button
                type="button"
                className={varianteAtual === "simples" ? "ativo" : ""}
                aria-pressed={varianteAtual === "simples"}
                onClick={() => selecionarVariante("simples")}
              >
                Simples
              </button>
              <button
                type="button"
                className={varianteAtual === "micro" ? "ativo" : ""}
                aria-pressed={varianteAtual === "micro"}
                onClick={() => selecionarVariante("micro")}
              >
                Micro
              </button>
            </div>
          )}
          <button
            type="button"
            className={`modal-ferramenta-cta ${executando ? "ativo" : ""}`}
            onClick={() => controleRef.current?.alternar()}
          >
            {executando ? (
              <>
                <Square size={13} /> Parar
              </>
            ) : (
              <>
                <Play size={13} /> Iniciar
              </>
            )}
          </button>
        </div>
      }
      onClose={onClose}
    >
      <Metronomo
        variante={varianteAtual}
        emModal
        bpmInicial={bpmInicial}
        compassoInicial={compassoInicial}
        controleRef={controleRef}
        onExecutandoChange={setExecutando}
      />
    </JanelaFlutuante>
  )
}

export function ModalMetronomo(props: ModalMetronomoProps) {
  if (!props.aberto) return null
  return <ModalMetronomoConteudo {...props} />
}

export default ModalMetronomo

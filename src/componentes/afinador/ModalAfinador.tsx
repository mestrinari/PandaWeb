import { useRef, useState } from "react"

import { Mic, MicOff } from "lucide-react"

import { JanelaFlutuante } from "../../compartilhado/JanelaFlutuante"
import "../modalFerramenta.css"
import Afinador, { type ControleAfinador, type VarianteAfinador } from "./Afinador.tsx"

const TAMANHO_AFINADOR: Record<VarianteAfinador, { largura: number; minima: number }> = {
  estudio: { largura: 540, minima: 300 },
  simples: { largura: 265, minima: 215 },
}

export interface ModalAfinadorProps {
  aberto: boolean
  onClose: () => void
  variante?: VarianteAfinador
  varianteInicial?: VarianteAfinador
  onVarianteChange?: (variante: VarianteAfinador) => void
  permitirAlternarVariante?: boolean
}

function ModalAfinadorConteudo({
  onClose,
  variante,
  varianteInicial = "estudio",
  onVarianteChange,
  permitirAlternarVariante = true,
}: Omit<ModalAfinadorProps, "aberto">) {
  const [varianteLocal, setVarianteLocal] = useState<VarianteAfinador>(varianteInicial)
  const [ouvindo, setOuvindo] = useState(false)
  const controleRef = useRef<ControleAfinador | null>(null)
  const varianteAtual = variante ?? varianteLocal
  const dimensao = TAMANHO_AFINADOR[varianteAtual]

  function selecionarVariante(nova: VarianteAfinador) {
    if (variante === undefined) setVarianteLocal(nova)
    onVarianteChange?.(nova)
  }

  return (
    <JanelaFlutuante
      icon="tuner"
      className={`modal-ferramenta modal-ferramenta--${varianteAtual}`}
      title="Afinador"
      larguraPadrao={dimensao.largura}
      larguraMinima={dimensao.minima}
      alturaMinima={130}
      chaveTamanho={varianteAtual}
      posicaoInicial={{ x: 24, y: 76 }}
      headerActions={
        <div className="modal-ferramenta-acoes">
          {permitirAlternarVariante && (
            <div
              className="modal-ferramenta-tabs"
              role="group"
              aria-label="Modelo do afinador"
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
            </div>
          )}
          <button
            type="button"
            className={`modal-ferramenta-cta ${ouvindo ? "ativo" : ""}`}
            onClick={() => controleRef.current?.alternar()}
          >
            {ouvindo ? (
              <>
                <MicOff size={13} /> Desativar
              </>
            ) : (
              <>
                <Mic size={13} /> Ativar
              </>
            )}
          </button>
        </div>
      }
      onClose={onClose}
    >
      <Afinador
        variante={varianteAtual}
        emModal
        controleRef={controleRef}
        onOuvindoChange={setOuvindo}
      />
    </JanelaFlutuante>
  )
}

export function ModalAfinador(props: ModalAfinadorProps) {
  if (!props.aberto) return null
  return <ModalAfinadorConteudo {...props} />
}

export default ModalAfinador

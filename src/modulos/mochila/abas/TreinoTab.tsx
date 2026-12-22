import { Suspense, lazy, useState } from "react"

import { Maximize2 } from "lucide-react"

import { useFerramentasGlobais } from "../../../compartilhado/useFerramentasGlobais"
import type { TipoCompasso } from "../../../componentes/metronomo.ts"
import PainelMochila from "../PainelMochila"
import AfinadorMochila from "./AfinadorMochila"
import MetronomoMochila, { type PresetTreinoMochila } from "./MetronomoMochila"

const AfinadorEstudio = lazy(() => import("../../../componentes/afinador/Afinador.tsx"))
const MetronomoEstudio = lazy(() => import("../../../componentes/Metronomo.tsx"))

const COMPASSOS_VALIDOS: TipoCompasso[] = [2, 3, 4, 6]

export default function TreinoTab({ preset }: { preset?: PresetTreinoMochila | null }) {
  const [modoAfinador, setModoAfinador] = useState<"estudio" | "simples" | "compacto">("estudio")
  const [modoMetronomo, setModoMetronomo] = useState<
    "estudio" | "simples" | "micro" | "compacto"
  >("estudio")

  const abrirAfinador = useFerramentasGlobais((s) => s.abrirAfinador)
  const abrirMetronomo = useFerramentasGlobais((s) => s.abrirMetronomo)

  const compassoPreset =
    preset?.compasso !== undefined && COMPASSOS_VALIDOS.includes(preset.compasso as TipoCompasso)
      ? (preset.compasso as TipoCompasso)
      : undefined

  return (
    <div className="mochila-grid-2">
      <PainelMochila
        title="Afinador"
        detail={
          modoAfinador === "estudio"
            ? "Cromático completo (Estúdio)"
            : modoAfinador === "simples"
              ? "Leitura direta (Estúdio simples)"
              : "Afinação padrão do violão · E A D G B E"
        }
        icon="tuner"
        className="mochila-treino-card"
        acoes={
          <button
            type="button"
            className="mochila-btn mochila-btn--compacto"
            aria-label="Abrir afinador em modal"
            onClick={() =>
              abrirAfinador({
                variante: modoAfinador === "simples" ? "simples" : "estudio",
              })
            }
          >
            <Maximize2 size={14} /> Modal
          </button>
        }
      >
        <div
          className="mochila-modo-bar"
          role="group"
          aria-label="Modo do afinador"
        >
          <button
            type="button"
            aria-pressed={modoAfinador === "estudio"}
            className={`mochila-chip-modo ${
              modoAfinador === "estudio" ? "mochila-chip-modo--ativo" : ""
            }`}
            onClick={() => setModoAfinador("estudio")}
          >
            Estúdio
          </button>
          <button
            type="button"
            aria-pressed={modoAfinador === "simples"}
            className={`mochila-chip-modo ${
              modoAfinador === "simples" ? "mochila-chip-modo--ativo" : ""
            }`}
            onClick={() => setModoAfinador("simples")}
          >
            Estúdio simples
          </button>
          <button
            type="button"
            aria-pressed={modoAfinador === "compacto"}
            className={`mochila-chip-modo ${
              modoAfinador === "compacto" ? "mochila-chip-modo--ativo" : ""
            }`}
            onClick={() => setModoAfinador("compacto")}
          >
            Compacto (violão)
          </button>
        </div>

        {modoAfinador === "compacto" ? (
          <AfinadorMochila semPainel />
        ) : (
          <Suspense fallback={<p className="mochila-sub">Carregando afinador do estúdio…</p>}>
            <AfinadorEstudio variante={modoAfinador === "simples" ? "simples" : "estudio"} />
          </Suspense>
        )}
      </PainelMochila>

      <PainelMochila
        title="Metrônomo"
        detail={
          modoMetronomo === "estudio"
            ? "Subdivisões (Estúdio)"
            : modoMetronomo === "simples"
              ? "Pulso direto (Estúdio simples)"
              : modoMetronomo === "micro"
                ? "Bolso (Micro)"
                : "Um clique de cada vez · Compacto"
        }
        icon="rhythm"
        className="mochila-treino-card"
        acoes={
          <button
            type="button"
            className="mochila-btn mochila-btn--compacto"
            aria-label="Abrir metrônomo em modal"
            onClick={() =>
              abrirMetronomo({
                variante:
                  modoMetronomo === "micro"
                    ? "micro"
                    : modoMetronomo === "simples"
                      ? "simples"
                      : "estudio",
                bpmInicial: preset?.bpm,
                compassoInicial: compassoPreset,
              })
            }
          >
            <Maximize2 size={14} /> Modal
          </button>
        }
      >
        <div
          className="mochila-modo-bar"
          role="group"
          aria-label="Modo do metrônomo"
        >
          <button
            type="button"
            aria-pressed={modoMetronomo === "estudio"}
            className={`mochila-chip-modo ${
              modoMetronomo === "estudio" ? "mochila-chip-modo--ativo" : ""
            }`}
            onClick={() => setModoMetronomo("estudio")}
          >
            Estúdio
          </button>
          <button
            type="button"
            aria-pressed={modoMetronomo === "simples"}
            className={`mochila-chip-modo ${
              modoMetronomo === "simples" ? "mochila-chip-modo--ativo" : ""
            }`}
            onClick={() => setModoMetronomo("simples")}
          >
            Estúdio simples
          </button>
          <button
            type="button"
            aria-pressed={modoMetronomo === "micro"}
            className={`mochila-chip-modo ${
              modoMetronomo === "micro" ? "mochila-chip-modo--ativo" : ""
            }`}
            onClick={() => setModoMetronomo("micro")}
          >
            Micro
          </button>
          <button
            type="button"
            aria-pressed={modoMetronomo === "compacto"}
            className={`mochila-chip-modo ${
              modoMetronomo === "compacto" ? "mochila-chip-modo--ativo" : ""
            }`}
            onClick={() => setModoMetronomo("compacto")}
          >
            Compacto (Mochila)
          </button>
        </div>

        {modoMetronomo === "compacto" ? (
          <MetronomoMochila
            preset={preset}
            semPainel
          />
        ) : (
          <Suspense fallback={<p className="mochila-sub">Carregando metrônomo do estúdio…</p>}>
            <MetronomoEstudio
              variante={
                modoMetronomo === "micro"
                  ? "micro"
                  : modoMetronomo === "simples"
                    ? "simples"
                    : "estudio"
              }
            />
          </Suspense>
        )}
      </PainelMochila>
    </div>
  )
}

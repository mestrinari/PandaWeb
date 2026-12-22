import { Suspense, lazy, useState } from "react"

import AfinadorMochila from "./AfinadorMochila"
import MetronomoMochila, { type PresetTreinoMochila } from "./MetronomoMochila"

const AfinadorEstudio = lazy(() => import("../../../componentes/afinador/Afinador.tsx"))
const MetronomoEstudio = lazy(() => import("../../../componentes/Metronomo.tsx"))

export default function TreinoTab({ preset }: { preset?: PresetTreinoMochila | null }) {
  const [modoAfinador, setModoAfinador] = useState<"compacto" | "estudio">("compacto")
  const [modoMetronomo, setModoMetronomo] = useState<"compacto" | "estudio">("compacto")

  return (
    <div className="mochila-grid-2">
      <div className="mochila-coluna-ferramenta">
        <div
          className="mochila-modo-bar"
          role="group"
          aria-label="Modo do afinador"
        >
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
          <button
            type="button"
            aria-pressed={modoAfinador === "estudio"}
            className={`mochila-chip-modo ${
              modoAfinador === "estudio" ? "mochila-chip-modo--ativo" : ""
            }`}
            onClick={() => setModoAfinador("estudio")}
          >
            Cromático completo (Estúdio)
          </button>
        </div>

        {modoAfinador === "compacto" ? (
          <AfinadorMochila />
        ) : (
          <div className="mochila-panel mochila-estudio-wrap">
            <Suspense fallback={<p className="mochila-sub">Carregando afinador do estúdio…</p>}>
              <AfinadorEstudio />
            </Suspense>
          </div>
        )}
      </div>

      <div className="mochila-coluna-ferramenta">
        <div
          className="mochila-modo-bar"
          role="group"
          aria-label="Modo do metrônomo"
        >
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
          <button
            type="button"
            aria-pressed={modoMetronomo === "estudio"}
            className={`mochila-chip-modo ${
              modoMetronomo === "estudio" ? "mochila-chip-modo--ativo" : ""
            }`}
            onClick={() => setModoMetronomo("estudio")}
          >
            Subdivisões (Estúdio)
          </button>
        </div>

        {modoMetronomo === "compacto" ? (
          <MetronomoMochila preset={preset} />
        ) : (
          <div className="mochila-panel mochila-estudio-wrap">
            <Suspense fallback={<p className="mochila-sub">Carregando metrônomo do estúdio…</p>}>
              <MetronomoEstudio />
            </Suspense>
          </div>
        )}
      </div>
    </div>
  )
}

import { Suspense, lazy } from "react"

import { useFerramentasGlobais } from "./useFerramentasGlobais"

const ModalMetronomoLazy = lazy(() => import("../componentes/ModalMetronomo.tsx"))
const ModalAfinadorLazy = lazy(() => import("../componentes/afinador/ModalAfinador.tsx"))
const ModalPartituraLazy = lazy(() => import("../componentes/ModalPartitura.tsx"))

export function CamadaFerramentasGlobais() {
  const metronomo = useFerramentasGlobais((s) => s.metronomo)
  const afinador = useFerramentasGlobais((s) => s.afinador)
  const partitura = useFerramentasGlobais((s) => s.partitura)

  const fecharMetronomo = useFerramentasGlobais((s) => s.fecharMetronomo)
  const definirVarianteMetronomo = useFerramentasGlobais((s) => s.definirVarianteMetronomo)
  const fecharAfinador = useFerramentasGlobais((s) => s.fecharAfinador)
  const definirVarianteAfinador = useFerramentasGlobais((s) => s.definirVarianteAfinador)
  const fecharPartitura = useFerramentasGlobais((s) => s.fecharPartitura)

  return (
    <>
      {metronomo.aberto && (
        <Suspense fallback={null}>
          <ModalMetronomoLazy
            aberto
            variante={metronomo.variante}
            onVarianteChange={definirVarianteMetronomo}
            bpmInicial={metronomo.bpmInicial}
            compassoInicial={metronomo.compassoInicial}
            onClose={fecharMetronomo}
          />
        </Suspense>
      )}

      {afinador.aberto && (
        <Suspense fallback={null}>
          <ModalAfinadorLazy
            aberto
            variante={afinador.variante}
            onVarianteChange={definirVarianteAfinador}
            onClose={fecharAfinador}
          />
        </Suspense>
      )}

      {partitura.aberto && (
        <Suspense fallback={null}>
          <ModalPartituraLazy
            aberto
            source={partitura.source}
            url={partitura.url}
            titulo={partitura.titulo}
            onClose={fecharPartitura}
          />
        </Suspense>
      )}
    </>
  )
}

export default CamadaFerramentasGlobais

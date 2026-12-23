import { useEffect, 
  useSyncExternalStore 
} from "react"
import { consultarSessaoSite, estadoSessaoSite, observarSessaoSite } from "../api/sessaoSite"
import { AUTENTICACAO_ACCESS } from "./publicacaoEquipe"

export function useSessaoSite() {
  const estado = useSyncExternalStore(observarSessaoSite, estadoSessaoSite, estadoSessaoSite)
  useEffect(() => {
    if (!AUTENTICACAO_ACCESS) return
    const verificar = () => { void consultarSessaoSite().catch(() => {}) }
    const revalidar = () => {
      if (document.visibilityState === "visible") void consultarSessaoSite(true).catch(() => {})
    }
    verificar()
    window.addEventListener("focus", revalidar)
    document.addEventListener("visibilitychange", revalidar)
    return () => { window.removeEventListener("focus", revalidar); document.removeEventListener("visibilitychange", revalidar) }
  }, [])
  return estado
}

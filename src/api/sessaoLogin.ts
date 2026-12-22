import { obterUrlMaestroSalva } from "./configuracao"
import { criarSessaoApi } from "./login/sessao"

export const sessaoLogin = criarSessaoApi({
  obterAmbiente: obterUrlMaestroSalva,
  projeto: import.meta.env.VITE_FIREBASE_PROJECT_ID || "panda-5854e",
  armazenamento: () => window.localStorage,
  exclusivo: (chave, executar) => typeof navigator.locks?.request === "function"
    ? navigator.locks.request(chave, executar) : executar(),
})

if (typeof window !== "undefined") {
  const conferirAmbiente = () => {
    sessaoLogin.sincronizar()
    void sessaoLogin.obterToken().catch(() => {})
  }
  window.addEventListener("maestro-api-config", conferirAmbiente)
  window.addEventListener("storage", event => {
    if (event.key === null || event.key === sessaoLogin.chavePersistencia()) conferirAmbiente()
  })
  window.addEventListener("focus", conferirAmbiente)
  window.addEventListener("pageshow", conferirAmbiente)
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") conferirAmbiente()
  })
}

import { StrictMode, useEffect, useState } from "react"

import { createRoot } from "react-dom/client"

import { Tema } from "./compartilhado/tema"
import AnotacaoTab from "./modulos/mochila/abas/AnotacaoTab"
import ExerciciosConta from "./modulos/mochila/exercicios/ExerciciosConta"
import "./modulos/mochila/mochila.css"
import PlanosConta from "./modulos/mochila/planos/PlanosConta"

function EstudosOffline() {
  const [aba, setAba] = useState("planos")
  const [pronto, setPronto] = useState(false)
  useEffect(() => {
    if (!import.meta.env.PROD || import.meta.env.VITE_PUBLICACAO_EQUIPE === "true" || !("serviceWorker" in navigator)) return
    const base = import.meta.env.BASE_URL + "estudos-offline/"
    void navigator.serviceWorker
      .register(base + "sw.js", { scope: base })
      .then(() => navigator.serviceWorker.ready)
      .then(() => setPronto(true))
      .catch(() => {})
  }, [])
  return (
    <Tema nome="bambu">
      <main className="mochila-shell">
        <div className="mochila-container">
          <h1>Estudos · Maestro</h1>
          <p role="status">
            {pronto
              ? "Interface preparada para reiniciar offline neste navegador."
              : "Abra conectado para preparar o modo offline."}
          </p>
          <nav aria-label="Módulos de estudo">
            {["planos", "exercicios", "anotacoes"].map((a) => (
              <button
                type="button"
                key={a}
                onClick={() => setAba(a)}
              >
                {a}
              </button>
            ))}
          </nav>
          {aba === "planos" ? (
            <PlanosConta />
          ) : aba === "exercicios" ? (
            <ExerciciosConta />
          ) : (
            <AnotacaoTab />
          )}
        </div>
      </main>
    </Tema>
  )
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <EstudosOffline />
  </StrictMode>,
)

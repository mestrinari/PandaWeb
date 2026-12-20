import React, { useEffect, useState } from "react"

import { createRoot } from "react-dom/client"

import { Tema } from "./compartilhado/tema"
import AnotacaoTab from "./modulos/mochila/abas/AnotacaoTab"
import "./modulos/mochila/mochila.css"

function PaginaAnotacoes() {
  const [offlinePronto, setOfflinePronto] = useState(false)
  useEffect(() => {
    if (!import.meta.env.PROD || import.meta.env.VITE_PUBLICACAO_EQUIPE === "true" || !("serviceWorker" in navigator)) return
    const base = import.meta.env.BASE_URL + "anotacoes-offline/"
    void navigator.serviceWorker
      .register(base + "sw.js", { scope: base })
      .then(() => navigator.serviceWorker.ready)
      .then(() => setOfflinePronto(true))
      .catch(() => {})
  }, [])
  return (
    <Tema nome="bambu">
      <main className="mochila-shell">
        <div className="mochila-container">
          <h1>Anotações · Maestro</h1>
          <p role="status">
            {offlinePronto
              ? "Modo offline preparado neste navegador."
              : "Abra esta página conectado para preparar o modo offline."}
          </p>
          <AnotacaoTab />
        </div>
      </main>
    </Tema>
  )
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <PaginaAnotacoes />
  </React.StrictMode>,
)

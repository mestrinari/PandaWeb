// Entrada exclusiva de QA; nao integra o build de producao.
import { StrictMode } from "react"

import { createRoot } from "react-dom/client"

import { Tema } from "../src/compartilhado/tema"
import "../src/modulos/mochila/mochila.css"
import { EditorPlanos } from "../src/modulos/mochila/planos/PlanosConta"

const sessao = {
  uid: "qa-planos",
  projeto: "demo-planos",
  ambiente: "http://127.0.0.1:45997",
  obterToken: async () => "token-fixture-planos",
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Tema nome="bambu">
      <main className="mochila-shell">
        <div className="mochila-container">
          <EditorPlanos sessao={sessao} />
        </div>
      </main>
    </Tema>
  </StrictMode>,
)

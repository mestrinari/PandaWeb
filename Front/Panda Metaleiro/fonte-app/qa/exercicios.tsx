// Entrada exclusiva do build de QA, nunca incluida no build de producao.
import { StrictMode } from "react"

import { createRoot } from "react-dom/client"

import { Tema } from "../src/compartilhado/tema"
import { EditorExercicios } from "../src/modulos/mochila/exercicios/ExerciciosConta"
import "../src/modulos/mochila/mochila.css"

const sessao = {
  uid: "qa-exercicios",
  projeto: "demo-exercicios",
  ambiente: "http://127.0.0.1:45998",
  obterToken: async () => "token-fixture-exercicios",
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Tema nome="bambu">
      <main className="mochila-shell">
        <div className="mochila-container">
          <EditorExercicios sessao={sessao} />
        </div>
      </main>
    </Tema>
  </StrictMode>,
)

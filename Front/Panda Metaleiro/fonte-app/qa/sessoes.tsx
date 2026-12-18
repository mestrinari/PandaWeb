// Entrada exclusiva de QA. Nao integra o build de producao.
import { StrictMode } from "react"

import { createRoot } from "react-dom/client"

import { Tema } from "../src/compartilhado/tema"
import "../src/modulos/mochila/mochila.css"
import type { Plano } from "../src/modulos/mochila/planos/api"
import ExecucoesEstudo from "../src/modulos/mochila/sessoes/ExecucoesEstudo"

const sessao = {
  uid: "qa-sessoes",
  projeto: "demo-sessoes",
  ambiente: "http://127.0.0.1:45996",
  obterToken: async () => "token-fixture-sessoes",
}
const plano: Plano = {
  plano: {
    publicId: "15b830a4-cec5-49cb-9888-0f812154d51b",
    titulo: "Rotina fixa",
    tipoPlanoId: 2,
    ativo: true,
    arquivadoEm: null,
    dataInicio: null,
    dataFim: null,
    fusoHorario: "America/Sao_Paulo",
    versao: "AAAAAAAAAAE=",
    atualizadoEm: "2026-12-18T10:00:00Z",
    duracaoPrevistaSegundos: 300,
  },
  descricao: null,
  objetivo: null,
  criadoEm: "2026-12-18T10:00:00Z",
  instrumentoIds: [],
  estiloMusicalIds: [],
  atividades: [],
  agenda: [],
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Tema nome="bambu">
      <main className="mochila-shell">
        <div className="mochila-container">
          <ExecucoesEstudo
            sessao={sessao}
            plano={plano}
          />
        </div>
      </main>
    </Tema>
  </StrictMode>,
)

import { useState } from "react"

import { Dialogo } from "../../../compartilhado/Dialogo"
import { baixarPdfTexto } from "../../../compartilhado/pdf"
import PainelMochila from "../PainelMochila"
import { EXERCICIOS_MOCHILA, type ExercicioMochila } from "../dados/exercicios"

function exportarExercicioPdf(ex: ExercicioMochila) {
  baixarPdfTexto({
    titulo: ex.title,
    subtitulo: `${ex.category} | ${ex.time} | ${ex.bpmSugerido} BPM (${ex.compassoSugerido}/4)`,
    blocos: [
      ex.intro,
      `Exemplo: ${ex.example}`,
      ...(ex.category === "Ritmo" ? ["B = para baixo; C = para cima."] : []),
      ...ex.steps.map((s, j) => `${j + 1}. ${s}`),
    ],
  })
}

export interface ExerciciosTabProps {
  onEnviarParaTreino: (ex: ExercicioMochila) => void
  onAdicionarAoPlano: (ex: ExercicioMochila) => void
}

export default function ExerciciosTab({
  onEnviarParaTreino,
  onAdicionarAoPlano,
}: ExerciciosTabProps) {
  const [exercicioAberto, setExercicioAberto] = useState<ExercicioMochila | null>(null)
  const [adicionadoMsg, setAdicionadoMsg] = useState("")

  return (
    <PainelMochila
      title="Exercícios"
      detail="Escolha uma ficha para ver o passo a passo, enviar ao metrônomo ou baixar o PDF."
      icon="lab"
    >
      <div
        className="mochila-grid-3"
        style={{ marginTop: 0 }}
      >
        {EXERCICIOS_MOCHILA.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setAdicionadoMsg("")
              setExercicioAberto(item)
            }}
            className="mochila-ex-card"
          >
            <div
              style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8 }}
            >
              <span className="mochila-eyebrow">{item.category}</span>
              <span style={{ fontSize: "0.875rem", color: "#526652" }}>
                {item.time} · {item.bpmSugerido} BPM
              </span>
            </div>
            <strong>{item.title}</strong>
            <span
              style={{ display: "block", marginTop: 4, fontSize: "0.875rem", color: "#526652" }}
            >
              {item.intro}
            </span>
            <span
              style={{ display: "block", marginTop: 12, fontSize: "0.875rem", fontWeight: 700 }}
            >
              Ver exercício →
            </span>
          </button>
        ))}
      </div>

      {exercicioAberto && (
        <Dialogo
          tema="bambu"
          title={exercicioAberto.title}
          subtitle={`${exercicioAberto.category} · ${exercicioAberto.time} · ${exercicioAberto.bpmSugerido} BPM (${exercicioAberto.compassoSugerido}/4)`}
          onClose={() => setExercicioAberto(null)}
          footer={
            <div
              className="mochila-row-wrap"
              style={{ marginTop: 0, justifyContent: "space-between" }}
            >
              <div
                className="mochila-row-wrap"
                style={{ marginTop: 0 }}
              >
                <button
                  type="button"
                  className="mochila-btn mochila-btn--primario"
                  onClick={() => {
                    const alvo = exercicioAberto
                    setExercicioAberto(null)
                    onEnviarParaTreino(alvo)
                  }}
                >
                  Praticar no Metrônomo ({exercicioAberto.bpmSugerido} BPM)
                </button>
                <button
                  type="button"
                  className="mochila-btn"
                  onClick={() => {
                    onAdicionarAoPlano(exercicioAberto)
                    setAdicionadoMsg("Adicionado ao Plano de estudo!")
                  }}
                >
                  Adicionar ao Plano
                </button>
              </div>
              <button
                type="button"
                className="mochila-btn"
                onClick={() => exportarExercicioPdf(exercicioAberto)}
              >
                Baixar PDF ↓
              </button>
            </div>
          }
        >
          <p style={{ marginTop: 0, fontSize: "0.95rem" }}>{exercicioAberto.intro}</p>
          <p
            style={{
              margin: "16px 0",
              borderRadius: 12,
              background: "#e9eedb",
              padding: 12,
              fontSize: "0.9rem",
              fontWeight: 700,
            }}
          >
            {exercicioAberto.example}
          </p>
          <ol
            style={{
              marginBottom: adicionadoMsg ? 12 : 0,
              paddingLeft: 20,
              fontSize: "0.9rem",
              display: "grid",
              gap: 8,
            }}
          >
            {exercicioAberto.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {adicionadoMsg && (
            <p
              role="status"
              className="mochila-aviso-banner"
              style={{ marginTop: 8 }}
            >
              {adicionadoMsg}
            </p>
          )}
        </Dialogo>
      )}
    </PainelMochila>
  )
}

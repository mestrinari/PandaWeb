import { useState } from "react"

import { baixarPdfTexto } from "../../../compartilhado/pdf"
import PainelMochila from "../PainelMochila"
import type { PlanoEstudoMochila } from "../persistencia/esquemas"

export interface PlanoEstudoTabProps {
  plano: PlanoEstudoMochila
  atualizarPlano: (
    valor: PlanoEstudoMochila | ((atual: PlanoEstudoMochila) => PlanoEstudoMochila),
  ) => void
  statusTexto: string
}

export default function PlanoEstudoTab({
  plano,
  atualizarPlano,
  statusTexto,
}: PlanoEstudoTabProps) {
  const items = plano.itens
  const [draft, setDraft] = useState("")
  const done = items.filter((x) => x.done).length

  return (
    <PainelMochila
      title="Plano de estudo"
      detail="Divida o treino em passos pequenos e marque o que já praticou."
      icon="list"
    >
      <div className="mochila-progress-box">
        <label
          className="mochila-label"
          htmlFor="study-progress"
        >
          {done} de {items.length} atividades concluídas
        </label>
        <progress
          id="study-progress"
          className="mochila-progress"
          max={items.length || 1}
          value={done}
        />
      </div>

      <ul className="mochila-plan-list">
        {items.map((item) => (
          <li
            key={item.id}
            className="mochila-plan-item"
          >
            <label className="mochila-plan-label">
              <input
                type="checkbox"
                checked={item.done}
                onChange={() =>
                  atualizarPlano((old) => ({
                    itens: old.itens.map((x) => (x.id === item.id ? { ...x, done: !x.done } : x)),
                  }))
                }
              />
              <span className={item.done ? "mochila-plan-done" : ""}>{item.name}</span>
            </label>
            <button
              type="button"
              className="mochila-btn mochila-btn--compacto"
              aria-label={`Remover ${item.name}`}
              onClick={() =>
                atualizarPlano((old) => ({
                  itens: old.itens.filter((x) => x.id !== item.id),
                }))
              }
            >
              ×
            </button>
          </li>
        ))}
      </ul>

      <form
        className="mochila-row-wrap"
        style={{ alignItems: "flex-end" }}
        onSubmit={(e) => {
          e.preventDefault()
          if (!draft.trim()) return
          atualizarPlano((old) => ({
            itens: [...old.itens, { id: Date.now(), name: draft.trim(), done: false }],
          }))
          setDraft("")
        }}
      >
        <label
          className="mochila-label"
          style={{ minWidth: 180, flex: 1 }}
        >
          Nova atividade
          <input
            className="mochila-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Ex.: Praticar pentatônica · 8 min"
            required
          />
        </label>
        <button
          type="submit"
          className="mochila-btn mochila-btn--primario"
          disabled={!draft.trim()}
        >
          Adicionar
        </button>
      </form>

      <div
        className="mochila-row-wrap"
        style={{ justifyContent: "space-between" }}
      >
        <p
          className="mochila-nota-rodape"
          style={{ marginTop: 0 }}
        >
          {statusTexto}
        </p>
        <button
          type="button"
          className="mochila-btn"
          disabled={items.length === 0}
          onClick={() =>
            baixarPdfTexto({
              titulo: "Plano de estudo - Mochila",
              subtitulo: `${done} de ${items.length} atividades concluídas`,
              blocos: items.map((item) => `[${item.done ? "x" : " "}] ${item.name}`),
            })
          }
        >
          Baixar PDF ↓
        </button>
      </div>
    </PainelMochila>
  )
}

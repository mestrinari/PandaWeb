import { useMemo, useState } from "react"

import { BotaoTutor as B, CampoTutor as F, Icon as G } from "../../../compartilhado/ui"
import { Section, Waveform } from "../Paineis"

export default function LabTab() {
  return (
    <div className="lab-layout">
      <Section title="Catálogo de Parâmetros e Impacto">
        <div className="catalog-filter">
          <G name="search" />
          <input placeholder="Filtrar motor, parâmetro ou impacto…" />
        </div>
        <table className="soft-table">
          <thead>
            <tr>
              <th>Motor</th>
              <th>Parâmetro</th>
              <th>Valor</th>
              <th>Impacto esperado</th>
            </tr>
          </thead>
          <tbody>
            {[
              ["SwiftF0", "threshold", "0.42", "Mais notas suaves"],
              ["Chordino", "whitening", "1.0", "Acordes mais estáveis"],
              ["Beat This!", "tempo_hint", "96", "Menos saltos de BPM"],
              ["Basic Pitch", "onset", "0.55", "Ataques mais limpos"],
              ["MSAF", "kernel", "64", "Seções mais longas"],
            ].map((r) => (
              <tr key={r[1]}>
                {r.map((x) => (
                  <td key={x}>{x}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
      <div className="run-fusion">
        <Section
          title="Runs para fusão"
          note="Escolha os melhores ou some a bagunça toda"
        >
          {["Afinação", "Harmonia", "Transcrição", "Ritmo", "Estrutura", "Loudness"].map((x, i) => (
            <F
              label={x}
              key={x}
            >
              <select>
                <option>Run #{12 - i} · melhor score</option>
                <option>Run #{5 + i} · anterior</option>
              </select>
            </F>
          ))}
          <label className="check-line">
            <input type="checkbox" /> Somar todos os ritmos
          </label>
          <B
            primary
            className="full"
          >
            Fundir Análises Selecionadas (Partitura + RAG)
          </B>
        </Section>
      </div>
      <Section
        title="Execuções (Runs)"
        className="runs-list"
      >
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            className="run-row"
            key={i}
          >
            <span>#{12 - i}</span>
            <div>
              <strong>
                {
                  [
                    "Completo · take_07",
                    "Ritmo · HPSS",
                    "Afinação · PESTO",
                    "Harmonia · BTC",
                    "Estrutura · Foote",
                  ][i]
                }
              </strong>
              <small>
                Hoje · 14:{32 - i * 3} · {2 + i},4 s
              </small>
            </div>
            <em>{["94%", "91%", "96%", "87%", "89%"][i]}</em>
          </div>
        ))}
      </Section>
    </div>
  )
}

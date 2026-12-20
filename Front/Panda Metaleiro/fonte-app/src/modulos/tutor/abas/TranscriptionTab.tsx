import { useMemo, useState } from "react"

import { BotaoTutor as B, CampoTutor as F, Icon as G } from "../../../compartilhado/ui"
import { Section, Waveform } from "../Paineis"

export default function TranscriptionTab() {
  return (
    <div className="tab-stack transcription-view">
      <div className="summary-strip compact">
        <div>
          <small>NOTAS</small>
          <strong>128</strong>
          <span>4 vozes</span>
        </div>
        <div>
          <small>DURAÇÃO</small>
          <strong>01:42</strong>
          <span>12 sistemas</span>
        </div>
        <div>
          <small>QUANTIZAÇÃO</small>
          <strong>1/16</strong>
          <span>automática</span>
        </div>
      </div>
      <div className="rhythm-toolbar wrap">
        <B>Adicionar nota</B>
        <B>Adicionar pausa</B>
        <B>Remover selecionadas</B>
        <B>Desfazer</B>
        <B>Selecionar todas</B>
        <B primary>Aplicar edições</B>
        <span />
        <B>JSON</B>
        <B>MusicXML</B>
        <B>Partitura .pdf</B>
      </div>
      <div className="score-config">
        <details className="t-accordion">
          <summary>
            Basic Pitch <span>Recolhido</span>
          </summary>
        </details>
        <details className="t-accordion">
          <summary>
            Piano Note_pedal <span>Recolhido</span>
          </summary>
        </details>
        <details
          className="t-accordion"
          open
        >
          <summary>
            Configuração da partitura PDF <span>Pronta para imprimir</span>
          </summary>
          <div className="accordion-body score-fields">
            <F label="Título">
              <input defaultValue="Riff da Clareira" />
            </F>
            <F label="Autor">
              <input defaultValue="Panda & Eu" />
            </F>
            <F label="Instrumento">
              <select>
                <option>Violão</option>
              </select>
            </F>
            <label>
              <input
                type="checkbox"
                defaultChecked
              />{" "}
              Exibir acordes
            </label>
            <F label="Início">
              <input defaultValue="1" />
            </F>
            <F label="Compassos/sistema">
              <input defaultValue="4" />
            </F>
            <F label="Sistemas/página">
              <input defaultValue="3" />
            </F>
          </div>
        </details>
      </div>
      <div className="transcription-split">
        <Section title="Tabela editável de notas">
          <div className="table-scroll">
            <table className="note-table">
              <thead>
                <tr>
                  {[
                    "",
                    "Início",
                    "Fim",
                    "Pausa",
                    "Nota",
                    "MIDI",
                    "Amplitude",
                    "Velocidade",
                    "Voz",
                    "Pauta",
                    "Figura",
                    "Haste",
                    "Sistema",
                  ].map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i}>
                    <td>
                      <input type="checkbox" />
                    </td>
                    <td>{(i * 0.5).toFixed(2)}</td>
                    <td>{(i * 0.5 + 0.46).toFixed(2)}</td>
                    <td>{i === 5 ? "Sim" : "Não"}</td>
                    <td>{["G3", "B3", "D4", "G4", "A3", "—", "C4", "D4"][i]}</td>
                    <td>{[55, 59, 62, 67, 57, 0, 60, 62][i]}</td>
                    <td>0.{72 + i}</td>
                    <td>{70 + i}</td>
                    <td>{(i % 2) + 1}</td>
                    <td>1</td>
                    <td>1/8</td>
                    <td>↑</td>
                    <td>{Math.floor(i / 4) + 1}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
        <Section title="Prévia da partitura PDF">
          <div className="score-paper">
            <h4>Riff da Clareira</h4>
            <small>Panda & Eu · Violão</small>
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                className="staff"
                key={i}
              >
                <span>𝄞</span>
                {["●", "♪", "●", "♫", "●"].map((n, j) => (
                  <i
                    key={j}
                    style={{ top: `${6 + ((i + j * 3) % 20)}px` }}
                  >
                    {n}
                  </i>
                ))}
              </div>
            ))}
          </div>
        </Section>
      </div>
    </div>
  )
}

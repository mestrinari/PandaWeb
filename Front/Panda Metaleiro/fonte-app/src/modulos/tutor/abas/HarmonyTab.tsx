import { useMemo, useState } from "react";
import { BotaoTutor as B, CampoTutor as F, Icon as G } from "../../../compartilhado/ui";
import { Section, Waveform } from "../Paineis";
export default function HarmonyTab() {
  return (
    <div className="tab-stack">
      <div className="summary-strip">
        <div>
          <small>TONALIDADE ESTIMADA</small>
          <strong>Sol maior</strong>
          <span>G · 86% de confiança</span>
        </div>
        <div>
          <small>ACORDES ENCONTRADOS</small>
          <strong>4</strong>
          <span>em 8 compassos</span>
        </div>
        <div>
          <small>CLIMA DO RIFF</small>
          <strong>Ensolarado</strong>
          <span>com uma nuvem em Em</span>
        </div>
      </div>
      <Section title="Sequência de acordes" note="A floresta ouviu isso aqui">
        <div className="chord-timeline">
          {["G", "D", "Em", "C", "G", "D", "C", "G"].map((c, i) => (
            <div key={i} className={i === 2 ? "minor" : ""}>
              <small>{i + 1}</small>
              <strong>{c}</strong>
              <span>{i === 2 ? "2.1 s" : "1.8 s"}</span>
            </div>
          ))}
        </div>
      </Section>
      <div className="two-cards">
        <Section title="Comparativo bruto">
          <table className="soft-table">
            <thead>
              <tr>
                <th>Trecho</th>
                <th>Chordino</th>
                <th>BTC-170</th>
                <th>Acordo</th>
              </tr>
            </thead>
            <tbody>
              {[
                ["00:00–03", "G", "G", "98%"],
                ["00:03–06", "D", "D/F#", "72%"],
                ["00:06–09", "Em", "Em7", "81%"],
                ["00:09–12", "C", "C", "96%"],
              ].map((r) => (
                <tr key={r[0]}>
                  {r.map((x) => (
                    <td key={x}>{x}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
        <details className="t-accordion harmony-params">
          <summary>
            Parâmetros IA <span>Equilibrado</span>
          </summary>
          <div className="accordion-body">
            <F label="Suavização temporal">
              <input type="range" defaultValue="62" />
            </F>
            <F label="Vocabulário">
              <select>
                <option>Maior + menor + tétrades</option>
              </select>
            </F>
          </div>
        </details>
      </div>
    </div>
  );
}

import { useMemo, useState } from "react";
import { BotaoTutor as B, CampoTutor as F, Icon as G } from "../../../compartilhado/ui";
import { Section, Waveform } from "../Paineis";
export default function StructureTab({ temTake }: { temTake: boolean }) {
  if (temTake) return null;
  const sections = [
    ["Intro", "00:00–00:12", "A"],
    ["Verso 1", "00:12–00:36", "B"],
    ["Refrão", "00:36–00:58", "C"],
    ["Verso 2", "00:58–01:18", "B"],
    ["Final", "01:18–01:42", "D"],
  ];
  return (
    <div className="tab-stack">
      <div className="rhythm-toolbar">
        <B primary>Detectar seções</B>
        <B>Exportar marcadores do Audacity…</B>
        <B icon="play">Ouvir seção</B>
        <B>Preparar loop</B>
        <B>Praticar com cliques</B>
        <B icon="stop">Parar seção</B>
      </div>
      <div className="structure-layout">
        <Section title="Seções estimadas do áudio" note="O mapa da trilha pela floresta">
          {sections.map((s, i) => (
            <div className={`section-row ${i === 2 ? "active" : ""}`} key={s[0]}>
              <span className="section-color" />
              <b>{s[2]}</b>
              <div>
                <strong>{s[0]}</strong>
                <small>{s[1]}</small>
              </div>
              <em>{i === 2 ? "Tocando" : "Ouvir"}</em>
            </div>
          ))}
          <div className="group-nav">
            <B>← Anterior</B>
            <span>Grupo C · 1 de 1</span>
            <B>Próxima →</B>
          </div>
        </Section>
        <Section title="Mapa da música">
          <div className="song-map">
            {sections.map((s, i) => (
              <div key={s[0]} style={{ flex: i === 2 ? 1.4 : 1 }}>
                <span>{s[2]}</span>
                <small>{s[0]}</small>
              </div>
            ))}
          </div>
          <Waveform />
        </Section>
      </div>
      <details className="t-accordion">
        <summary>
          MSAF Foote <span>Configuração padrão</span>
        </summary>
        <div className="accordion-body parameter-grid">
          <F label="Kernel">
            <input defaultValue="64" />
          </F>
          <F label="Métrica">
            <select>
              <option>Cosine</option>
            </select>
          </F>
        </div>
      </details>
    </div>
  );
}

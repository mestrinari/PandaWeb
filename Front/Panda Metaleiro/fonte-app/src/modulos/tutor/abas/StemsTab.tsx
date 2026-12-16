import { useMemo, useState } from "react";
import { BotaoTutor as B, CampoTutor as F, Icon as G } from "../../../compartilhado/ui";
import { Section, Waveform } from "../Paineis";
export default function StemsTab({ openMixer }: { openMixer: () => void }) {
  return (
    <div className="tab-stack">
      <div className="rhythm-toolbar wrap">
        <B primary icon="folder">
          Escolher Música…
        </B>
        <F label="Modelo Demucs">
          <select>
            <option>6 Stems</option>
            <option>4 Stems</option>
          </select>
        </F>
        <B>Separar Instrumentos</B>
        <B>Analisar Stem Selecionado</B>
        <B>Separar guitarra…</B>
        <B icon="play">Ouvir Stem</B>
        <B icon="stop">Parar</B>
        <B primary onClick={openMixer}>
          Mesa de stems…
        </B>
        <B>Abrir sessão da mesa…</B>
        <B>Abrir Pasta</B>
      </div>
      <Section title="Stems separados" note="Cada instrumento no seu galho">
        <F label="Posição · 00:24 / 03:18">
          <input type="range" defaultValue="13" />
        </F>
        <div className="stem-list">
          {[
            ["Voz", "−2.4 dB", "76%"],
            ["Bateria", "−4.0 dB", "62%"],
            ["Baixo", "−3.1 dB", "70%"],
            ["Guitarra", "0.0 dB", "84%"],
            ["Piano", "−6.2 dB", "51%"],
            ["Outros", "−8.0 dB", "37%"],
          ].map((s, i) => (
            <div className={`stem-row ${i === 3 ? "active" : ""}`} key={s[0]}>
              <button>
                <G name="play" />
              </button>
              <span className="stem-color" />
              <div>
                <strong>{s[0]}</strong>
                <small>stem_{s[0].toLowerCase()}.wav</small>
              </div>
              <i>
                <b style={{ width: s[2] }} />
              </i>
              <em>{s[1]}</em>
              <button>•••</button>
            </div>
          ))}
        </div>
      </Section>
      <details className="t-accordion">
        <summary>
          Demucs v4 <span>htdemucs_6s · CUDA</span>
        </summary>
        <div className="accordion-body parameter-grid">
          <F label="Segmento">
            <input defaultValue="7.8 s" />
          </F>
          <F label="Overlap">
            <input type="range" defaultValue="25" />
          </F>
        </div>
      </details>
      <details className="t-accordion">
        <summary>
          Ajustes da separação de guitarra <span>Modo: Banda inteira</span>
        </summary>
        <div className="accordion-body">
          <div className="preset-row">
            {[
              "Banda inteira",
              "Centro",
              "L/R",
              "Harmônica",
              "Ataque",
              "Referência A",
              "Referências A/B",
            ].map((x) => (
              <button className={x === "Banda inteira" ? "active" : ""} key={x}>
                {x}
              </button>
            ))}
          </div>
        </div>
      </details>
    </div>
  );
}

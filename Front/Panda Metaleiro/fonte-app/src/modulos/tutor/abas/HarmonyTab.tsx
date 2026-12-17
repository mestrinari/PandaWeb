import { useState } from "react";
import { BotaoTutor as B, CampoTutor as F } from "../../../compartilhado/ui";
import { jobMusicaTerminal } from "../../../api/musica/contrato";
import type { SessaoAudio, Take } from "../../../audio/sessao/SessaoAudio";
import type { useAnaliseMusical } from "../useAnaliseMusical";
import { Section } from "../Paineis";

function fmtIntervalo(inicio: number, fim: number) {
  const f = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  return `${f(inicio)}–${f(fim)}`;
}

export default function HarmonyTab({
  audio,
  take,
  analise,
}: {
  audio?: SessaoAudio;
  take?: Take | null;
  analise?: ReturnType<typeof useAnaliseMusical>;
}) {
  const [vocabulario, setVocabulario] = useState("auto");
  const [unificar, setUnificar] = useState(true);
  const job = analise?.jobsAtivos.chords;
  const rodando = Boolean(job && !jobMusicaTerminal(job));
  const resultado = analise?.resultados?.chords;
  const erro = analise?.erros.chords;

  const sequencia = resultado?.sequencia ?? [
    { inicio: 0, fim: 1.8, acorde: "G", duracao: 1.8 },
    { inicio: 1.8, fim: 3.6, acorde: "D", duracao: 1.8 },
    { inicio: 3.6, fim: 5.7, acorde: "Em", duracao: 2.1 },
    { inicio: 5.7, fim: 7.5, acorde: "C", duracao: 1.8 },
  ];

  const comparativo = resultado?.comparativo ?? [
    { inicio: 0, fim: 3, chordino: "G", btc: "G", acordoPct: 98 },
    { inicio: 3, fim: 6, chordino: "D", btc: "D/F#", acordoPct: 72 },
    { inicio: 6, fim: 9, chordino: "Em", btc: "Em7", acordoPct: 81 },
    { inicio: 9, fim: 12, chordino: "C", btc: "C", acordoPct: 96 },
  ];

  return (
    <div className="tab-stack">
      <div className="rhythm-toolbar">
        <B
          primary
          disabled={!analise?.disponivel || !take || rodando}
          onClick={() =>
            void analise?.executar("chords", {
              btc_vocabulary: vocabulario,
              merge_consecutive_chords: unificar,
            })
          }
        >
          {rodando ? "Analisando harmonia…" : "Analisar harmonia"}
        </B>
        {rodando && <B onClick={() => void analise?.cancelar("chords")}>Cancelar</B>}
        <span>
          {!analise?.disponivel
            ? "Modo estático (sem gateway local)"
            : !take
              ? "Importe ou grave um take no cabeçalho para analisar"
              : resultado
                ? "Resultado real (Chordino + BTC)"
                : "Prévia ilustrativa até executar a análise"}
        </span>
      </div>
      {erro && <p role="alert">{erro}</p>}

      <div className="summary-strip">
        <div>
          <small>TONALIDADE ESTIMADA</small>
          <strong>{resultado ? resultado.tonalidade : "Sol maior"}</strong>
          <span>
            {resultado
              ? `${resultado.acordeBase} · ${Math.round(resultado.confiancaTonalidade * 100)}% de peso`
              : "G · 86% de confiança (prévia)"}
          </span>
        </div>
        <div>
          <small>ACORDES ENCONTRADOS</small>
          <strong>{resultado ? resultado.acordesDistintos : 4}</strong>
          <span>{resultado ? `${resultado.sequencia.length} segmentos` : "em 8 compassos"}</span>
        </div>
        <div>
          <small>ACORDO ENTRE MOTORES</small>
          <strong>{resultado ? `${resultado.acordoMedioPct}%` : "87%"}</strong>
          <span>
            {resultado
              ? `Chordino: ${resultado.motores.chordino ? "ok" : "off"} · BTC: ${resultado.motores.btc ? "ok" : "off"}`
              : "Chordino vs BTC"}
          </span>
        </div>
      </div>

      <Section title="Sequência de acordes" note={resultado ? "Clique em um acorde para ouvir o trecho" : "Prévia ilustrativa"}>
        <div className="chord-timeline">
          {sequencia.slice(0, 24).map((seg, i) => (
            <button
              type="button"
              key={`${seg.inicio}-${i}`}
              className={seg.acorde.includes("m") ? "minor" : ""}
              onClick={() => {
                if (take && audio) audio.buscar(seg.inicio);
              }}
            >
              <small>{i + 1}</small>
              <strong>{seg.acorde}</strong>
              <span>{seg.duracao.toFixed(1)} s</span>
            </button>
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
                <th>BTC</th>
                <th>Acordo</th>
              </tr>
            </thead>
            <tbody>
              {comparativo.map((r, idx) => (
                <tr key={`${r.inicio}-${idx}`}>
                  <td>{fmtIntervalo(r.inicio, r.fim)}</td>
                  <td>{r.chordino}</td>
                  <td>{r.btc}</td>
                  <td>{r.acordoPct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
        <details className="t-accordion harmony-params">
          <summary>
            Parâmetros IA <span>{vocabulario === "25" ? "Reduzido (25)" : vocabulario === "170" ? "Ampliado (170)" : "Auto"}</span>
          </summary>
          <div className="accordion-body">
            <label className="check-line">
              <input type="checkbox" checked={unificar} onChange={(e) => setUnificar(e.target.checked)} /> Unificar acordes consecutivos
            </label>
            <F label="Vocabulário BTC">
              <select value={vocabulario} onChange={(e) => setVocabulario(e.target.value)}>
                <option value="auto">Automático (pelo checkpoint)</option>
                <option value="170">Ampliado (170 classes)</option>
                <option value="25">Reduzido (25 classes)</option>
              </select>
            </F>
          </div>
        </details>
      </div>
    </div>
  );
}

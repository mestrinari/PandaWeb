import { useState } from "react"

import {
  Abas,
  BarraStatus,
  Button,
  Field,
  Icon,
  type IconName,
  StatusDot,
} from "../../compartilhado/ui"

export default function Diagnostics({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState("Pipeline")
  return (
    <aside className="diagnostics">
      <div className="diagnostics-heading">
        <div>
          <span className="eyebrow">TEMPO REAL</span>
          <h2>Diagnóstico</h2>
        </div>
        <button onClick={onClose}>
          <Icon name="x" />
        </button>
      </div>
      <div className="diagnostic-tabs">
        <button
          className={tab === "Pipeline" ? "active" : ""}
          onClick={() => setTab("Pipeline")}
        >
          Pipeline
        </button>
        <button
          className={tab === "Hardware" ? "active" : ""}
          onClick={() => setTab("Hardware")}
        >
          IA e hardware
        </button>
      </div>
      {tab === "Pipeline" ? (
        <div className="pipeline-list">
          {[
            ["01", "Áudio bruto", "32,4 s · WAV 16 kHz", "done"],
            ["02", "Transcrição", "faster-whisper · 4,2 s", "done"],
            ["03", "Revisão PT-BR", "llama3.2:3b · 2,8 s", "done"],
            ["04", "Gatilhos", "Modo Tarefa detectado", "done"],
            ["05", "RAG", "Ignorado nesta execução", "skip"],
            ["06", "Patches", "2 ajustes aplicados", "done"],
          ].map(([n, title, meta, state]) => (
            <div
              className={`pipeline-item ${state}`}
              key={n}
            >
              <span>{n}</span>
              <div>
                <strong>{title}</strong>
                <small>{meta}</small>
              </div>
              <Icon name={state === "done" ? "check" : "chevron"} />
            </div>
          ))}
          <section className="trace-box">
            <div>
              <span>SAÍDA DA REVISÃO</span>
              <button>
                <Icon name="copy" />
              </button>
            </div>
            <p>Hoje pela manhã, o usuário relatou lentidão ao abrir o sistema de chamados…</p>
          </section>
        </div>
      ) : (
        <div className="hardware-view">
          <div className="metric">
            <span>GPU · RTX 4060</span>
            <strong>30%</strong>
            <i>
              <b style={{ width: "30%" }} />
            </i>
            <small>2,4 de 8 GB VRAM</small>
          </div>
          <div className="metric">
            <span>CPU · 12 threads</span>
            <strong>12%</strong>
            <i>
              <b style={{ width: "12%" }} />
            </i>
            <small>3,8 GHz · 54 °C</small>
          </div>
          <div className="metric">
            <span>RAM</span>
            <strong>42%</strong>
            <i>
              <b style={{ width: "42%" }} />
            </i>
            <small>13,4 de 32 GB</small>
          </div>
          <div className="worker-card">
            <Icon name="cpu" />
            <div>
              <strong>Worker de voz</strong>
              <small>Ativo · Vulkan · 24 ms</small>
            </div>
            <StatusDot tone="green" />
          </div>
        </div>
      )}
      <div className="logs-section">
        <div className="logs-heading">
          <span>LOGS</span>
          <select>
            <option>Todos</option>
            <option>IA de Voz</option>
            <option>Ollama / ASR</option>
          </select>
        </div>
        <pre>
          <i>14:31:48</i> ASR model ready{"\n"}
          <i>14:31:52</i> audio decoded · 32.4s{"\n"}
          <i>14:31:56</i> transcription complete{"\n"}
          <i>14:31:59</i> review patches applied: 2
        </pre>
        <div>
          <button>Copiar log</button>
          <button>Limpar</button>
        </div>
      </div>
    </aside>
  )
}

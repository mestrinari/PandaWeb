import { useEffect, useRef, useState } from "react"

import pandaFeliz from "../../assets/panda-feliz.png"
import {
  Abas,
  BarraStatus,
  Button,
  Field,
  Icon,
  type IconName,
  StatusDot,
} from "../../compartilhado/ui"

const petResponse = `Entendido. Organizei o relato e identifiquei um possível impacto da atualização na fila de atendimento.

Sugestão: registrar o horário da ocorrência, monitorar o tempo de resposta por 24 horas e, se a lentidão voltar, coletar os logs do serviço antes de uma nova reinicialização.`

export default function VoiceWorkspace({
  settings,
  status,
}: {
  settings: () => void
  status: (s: string) => void
}) {
  const [engine, setEngine] = useState("Windows")
  const [speaking, setSpeaking] = useState(false)
  const [sending, setSending] = useState(false)
  const fishLocal = engine.includes("local")
  const timer = useRef<number>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const send = () => {
    window.clearTimeout(timer.current)
    setSending(true)
    status("O Panda está pensando no próximo riff…")
    timer.current = window.setTimeout(() => {
      setSending(false)
      status("Resposta do Pet concluída.")
    }, 900)
  }
  return (
    <div className="two-column voice-layout">
      <aside className="control-column">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">SÍNTESE</span>
              <h2>Motor e voz</h2>
            </div>
            <span className="availability">
              <StatusDot tone="green" />
              Disponível
            </span>
          </div>
          <Field label="Motor de voz">
            <select
              value={engine}
              onChange={(e) => setEngine(e.target.value)}
            >
              <option>Windows</option>
              <option>WSL</option>
              <option>Fish Audio API</option>
              <option>Fish Speech 1.5 local</option>
              <option>Fish S2 Pro local / Vulkan</option>
            </select>
          </Field>
          <div className="split-fields">
            <Field label="Região da voz">
              <select>
                <option>Português (Brasil)</option>
              </select>
            </Field>
            <Field label="Modelo de voz">
              <select>
                <option>Microsoft Francisca</option>
                <option>Microsoft Antonio</option>
              </select>
            </Field>
          </div>
          <div className="panel-footer-action">
            <button className="text-button">
              <Icon name="refresh" />
              Atualizar vozes
            </button>
            <button
              className="text-button"
              onClick={settings}
            >
              <Icon name="settings" />
              Configurar
            </button>
          </div>
        </section>
        {fishLocal && (
          <section className="panel conditional-panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">FISH LOCAL</span>
                <h2>Referência e hardware</h2>
              </div>
            </div>
            <Field label="Nome da referência">
              <input defaultValue="Voz principal do Panda" />
            </Field>
            <Button
              icon="wave"
              className="full"
            >
              Salvar WAV e transcrição
            </Button>
            <div className="split-fields">
              <Button icon="folder">Salvar áudio…</Button>
              <Button icon="file">Salvar prompt…</Button>
            </div>
            <label className="check-row">
              <input
                type="checkbox"
                defaultChecked
              />
              <span>GPU no codec S2</span>
            </label>
          </section>
        )}
        <section className="panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">CONVERSA</span>
              <h2>Enviar e reproduzir</h2>
            </div>
          </div>
          <Button
            kind="primary"
            icon="send"
            className="full"
            onClick={send}
          >
            {sending ? "Gerando resposta…" : "Enviar transcrição ao Pet"}
          </Button>
          <label className="check-row">
            <input
              type="checkbox"
              defaultChecked
            />
            <span>Falar a resposta automaticamente</span>
          </label>
          <div className="voice-button-grid">
            <Button
              icon="volume"
              onClick={() => setSpeaking(!speaking)}
            >
              {speaking ? "Parar voz" : "Ouvir resposta"}
            </Button>
            <Button icon="wave">Ler transcrição</Button>
            <Button icon="play">Último áudio</Button>
            <Button
              kind="ghost"
              icon="stop"
            >
              Parar voz
            </Button>
          </div>
          <span className="shortcut-note">Ctrl + Enter para enviar</span>
        </section>
      </aside>
      <section className="editor-panel response-panel">
        <div className="context-preview">
          <span>
            <Icon name="wave" />
            Transcrição de contexto
          </span>
          <p>Hoje pela manhã o usuário relatou lentidão ao abrir o sistema de chamados…</p>
          <button>Ver texto completo</button>
        </div>
        <div className="editor-heading">
          <div>
            <span className="eyebrow">OLLAMA · LLAMA 3.2</span>
            <div className="heading-line">
              <h1>Resposta do Pet</h1>
              <span className="tag success">PRONTA</span>
            </div>
          </div>
          <div className="editor-actions">
            <Button
              kind="ghost"
              icon="copy"
            >
              Copiar
            </Button>
            <button className="more-btn">•••</button>
          </div>
        </div>
        <div className="pet-response-area">
          <div className="pet-avatar">
            <img
              src={pandaFeliz}
              alt="Panda Metaleiro feliz"
            />
          </div>
          <textarea
            defaultValue={petResponse}
            aria-label="Resposta do Pet editável"
          />
        </div>
        <div className="fish-actions">
          <div>
            <span className="eyebrow">AÇÕES DE VOZ</span>
            <p>Prepare a resposta para síntese com Fish.</p>
          </div>
          <Button icon="spark">Formatar p/ Fish</Button>
          <Button icon="send">Direcionar IA (Fish)</Button>
        </div>
        <div className="audio-timeline response-audio">
          <button className="round-play">
            <Icon name="play" />
          </button>
          <span className="time">00:00</span>
          <div className="timeline-track">
            {Array.from({ length: 48 }).map((_, i) => (
              <i
                key={i}
                style={{ height: `${7 + ((i * 5) % 17)}px` }}
              />
            ))}
          </div>
          <span className="time">00:24</span>
          <button className="square-btn">
            <Icon name="volume" />
          </button>
        </div>
      </section>
    </div>
  )
}

import { useEffect, useRef, useState } from "react"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

import { criarClienteHttp } from "../../api/transcricao/http"
import { useEstadoAudio, useSessaoAudio } from "../../audio/sessao/useSessaoAudio"
import { Abas, BarraStatus, Icon, StatusDot, useFocoDoModulo } from "../../compartilhado/ui"
import { useSessao } from "../../estado/sessao"
import { abasPet } from "../../paginas/inicio/catalogo-dados"
import { useRepositorio } from "../../persistencia/contexto"
import FieldWorkspace from "./CampoVivo"
import Diagnostics from "./Diagnostico"
import { SettingsModal, TaskModal } from "./Dialogos"
import Transcrever, { transcriptText } from "./Transcrever"
import VoiceWorkspace from "./Voz"
import type { Blocos } from "./campo-vivo/consolidar"
import { esquemaConfiguracoes } from "./configuracoes/esquemas"
import "./pet.css"
import { useTranscricao } from "./transcricao/useTranscricao"

export default function PetAIWindow({ onClose }: { onClose: () => void }) {
  const [cliente] = useState(() => new QueryClient())
  useEffect(() => () => cliente.clear(), [cliente])
  return (
    <QueryClientProvider client={cliente}>
      <JanelaPet onClose={onClose} />
    </QueryClientProvider>
  )
}

function JanelaPet({ onClose }: { onClose: () => void }) {
  const focoInicial = useFocoDoModulo()
  const audio = useSessaoAudio()
  const estadoAudio = useEstadoAudio(audio)
  const faseAudio = estadoAudio.fase
  const take = faseAudio === "pronto" ? estadoAudio.take : null
  const recording = faseAudio === "gravando"
  const [dispositivo, setDispositivo] = useState("")
  const [activeTab, setAba] = useState("Transcrever")
  const [campoVisitado, visitarCampo] = useState(false)
  const campo = useRef<{ salvar(): Promise<void> }>(null)
  const setActiveTab = async (aba: string) => {
    if (activeTab === "Transcrever" && aba !== activeTab) {
      audio.pausar()
      if (["permissao", "gravando", "finalizando", "preparando"].includes(audio.estadoAtual().fase))
        audio.cancelarOperacao()
    }
    if (activeTab === "Campo Vivo") await campo.current?.salvar()
    if (aba === "Campo Vivo") visitarCampo(true)
    setAba(aba)
  }
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [tarefa, setTarefa] = useState<Blocos | null>(null)
  const [reviewed, setReviewed] = useState(true)
  const autoReview = useSessao((s) => s.revisaoAutomatica)
  const setAutoReview = useSessao((s) => s.mudarRevisao)
  const repositorio = useRepositorio()
  useEffect(() => {
    let ativo = true
    repositorio
      .ler("pet/config", esquemaConfiguracoes)
      .then((registro) => {
        if (ativo && registro?.dados) setAutoReview(registro.dados.automatica)
      })
      .catch(() => {})
    return () => {
      ativo = false
    }
  }, [repositorio, setAutoReview])
  const [servico] = useState(() =>
    import.meta.env.MODE === "transcricao" ? criarClienteHttp(window.location.origin) : null,
  )
  const transcricao = useTranscricao(servico, audio, take, activeTab === "Transcrever")
  const [texto, editar] = useState(transcriptText)
  const [jobDoEditor, vincular] = useState<string>()
  const aplicar = (conteudo: string, jobId: string) => {
    editar(conteudo)
    vincular(jobId)
    setReviewed(false)
    setStatus("Resultado aplicado ao editor.")
  }
  const [status, setStatus] = useState("Pronto para gravar. Pode mandar o vocal.")

  return (
    <main
      className="desktop-shell"
      ref={focoInicial}
      tabIndex={-1}
    >
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <section
        className={`app-window ${diagnosticsOpen ? "with-inspector" : ""}`}
        aria-label="Pet AI · Voz e transcrição"
      >
        <header className="titlebar">
          <div className="brand-mark">
            <span className="brand-ear left" />
            <span className="brand-ear right" />
            <span>PA</span>
          </div>
          <div className="window-title">
            <strong>Pet AI</strong>
            <span>Voz e transcrição</span>
          </div>
          <div className="title-spacer" />
          <div className="system-health">
            <StatusDot tone={recording ? "red" : "green"} />
            {recording ? "Gravando" : "Sistema pronto"}
          </div>
          <div
            className="window-controls"
            aria-label="Controles da janela"
          >
            <button
              disabled
              aria-label="Minimizar"
            >
              —
            </button>
            <button
              disabled
              aria-label="Maximizar"
            >
              □
            </button>
            <button
              aria-label="Fechar"
              onClick={async () => {
                await campo.current?.salvar()
                onClose()
              }}
            >
              ×
            </button>
          </div>
        </header>

        <div className="command-strip">
          <div className="device-summary">
            <span className="device-icon">
              <Icon name="mic" />
            </span>
            <div>
              <span>Áudio local</span>
              <strong>{recording ? "Microfone ativo" : "Entrada sob demanda"}</strong>
            </div>
          </div>
          <div className="strip-divider" />
          <div className="compact-status">
            <StatusDot tone="cyan" />
            <div>
              <span>Transcrição</span>
              <strong>
                {servico ? (transcricao.capacidade?.nome ?? "Conexão sob demanda") : "Editor local"}
              </strong>
            </div>
          </div>
          <div className="compact-status">
            <StatusDot tone="green" />
            <div>
              <span>Voz</span>
              <strong>Microsoft Francisca</strong>
            </div>
          </div>
          <button
            className={`diagnostic-toggle ${diagnosticsOpen ? "active" : ""}`}
            onClick={() => setDiagnosticsOpen(!diagnosticsOpen)}
          >
            <Icon name="activity" />
            <span>Diagnóstico</span>
            <span className="key-hint">F12</span>
          </button>
        </div>

        <Abas
          id="pet"
          nome="Espaços de trabalho"
          classe="workspace-tabs"
          ativa={activeTab}
          mudar={setActiveTab}
          itens={abasPet}
        />

        <div className="window-content">
          <section
            className="workspace"
            role="tabpanel"
            id="pet-painel"
            aria-labelledby={`pet-aba-${abasPet.findIndex((item) => item.nome === activeTab)}`}
          >
            {activeTab === "Transcrever" && (
              <Transcrever
                {...{
                  audio,
                  dispositivo,
                  setDispositivo,
                  reviewed,
                  autoReview,
                  take,
                  servico,
                  transcricao,
                  texto,
                  editar,
                  aplicar,
                  jobDoEditor,
                  setReviewed,
                  setAutoReview,
                  setStatus,
                  setSettingsOpen,
                  setActiveTab,
                }}
              />
            )}
            {activeTab === "Voz & Pet" && (
              <VoiceWorkspace
                settings={() => setSettingsOpen(true)}
                status={setStatus}
              />
            )}
            {campoVisitado && (
              <div hidden={activeTab !== "Campo Vivo"}>
                <FieldWorkspace
                  ref={campo}
                  openTask={setTarefa}
                  status={setStatus}
                />
              </div>
            )}
          </section>

          {diagnosticsOpen && <Diagnostics onClose={() => setDiagnosticsOpen(false)} />}
        </div>

        <BarraStatus className="statusbar">
          <div className="main-status">
            <StatusDot tone={recording ? "red" : "green"} />
            <span>{status}</span>
          </div>
          <div className="status-stats">
            <span>
              <strong>Serviço</strong> {transcricao.capacidade ? "conectado" : "sem conexão"}
            </span>
            <span>
              <strong>GPU</strong> 2,4 / 8 GB
            </span>
            <span>
              <strong>CPU</strong> 12%
            </span>
            <span>14:32</span>
          </div>
        </BarraStatus>
      </section>
      {settingsOpen && (
        <SettingsModal
          onClose={() => setSettingsOpen(false)}
          onSave={(dados) => {
            if (dados) setAutoReview(dados.automatica)
            setSettingsOpen(false)
            setStatus("Configurações salvas. Tudo afinado.")
          }}
        />
      )}
      {tarefa && (
        <TaskModal
          onClose={() => setTarefa(null)}
          onCreate={() => {
            setTarefa(null)
            setStatus("Simulação concluída. Nenhuma tarefa foi enviada.")
          }}
          blocos={tarefa}
        />
      )}
    </main>
  )
}

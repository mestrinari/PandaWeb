import { Suspense, lazy, useContext, useEffect, useState } from "react"

import { QueryClient, QueryClientContext, QueryClientProvider } from "@tanstack/react-query"

import { jobMusicaTerminal } from "../../api/musica/contrato"
import { criarClienteMusica } from "../../api/musica/http"
import panda from "../../assets/panda-feliz.png"
import type { PresetEstudo, SugestaoEstudo } from "../../audio/estudo/preset"
import type { TransporteEstudo } from "../../audio/estudo/transporte"
import { useEstadoAudio, useSessaoAudio } from "../../audio/sessao/useSessaoAudio"
import { TransporteAudio } from "../../audio/visualizacao/Controles"
import { Abas, BarraStatus, Icon as G, useFocoDoModulo } from "../../compartilhado/ui"
import { abasTutor } from "../../paginas/inicio/catalogo-dados"
import { useRepositorio } from "../../persistencia/contexto"
import TutorGlobalHeader from "./Cabecalho"
import TunerTab from "./abas/TunerTab"
import { esquemaSessao } from "./presets/esquemas"
import "./tutor.css"
import { useAnaliseMusical } from "./useAnaliseMusical"

const PainelEstudo = lazy(() => import("../../audio/estudo/PainelEstudo"))
const HarmonyTab = lazy(() => import("./abas/HarmonyTab"))
const RhythmTab = lazy(() => import("./abas/RhythmTab"))
const StructureTab = lazy(() => import("./abas/StructureTab"))
const TranscriptionTab = lazy(() => import("./abas/TranscriptionTab"))
const XmlTab = lazy(() => import("./abas/XmlTab"))
const PandaTutorTab = lazy(() => import("./abas/PandaTutorTab"))
const LabTab = lazy(() => import("./abas/LabTab"))
const StemsTab = lazy(() => import("./abas/StemsTab"))
const UtilitiesTab = lazy(() => import("./abas/UtilitiesTab"))
const MaestroV2Tab = lazy(() => import("./abas/MaestroV2Tab"))
const RagModal = lazy(() => import("./RagModal"))
const MixerModal = lazy(() => import("./MixerModal"))
const TakeEditorModal = lazy(() => import("./TakeEditorModal"))
const RenameModal = lazy(() => import("./RenameModal"))
export default function MusicTutor({ onClose }: { onClose: () => void }) {
  const existente = useContext(QueryClientContext)
  const [clienteLocal] = useState(() => (existente ? null : new QueryClient()))
  useEffect(() => () => clienteLocal?.clear(), [clienteLocal])
  if (existente) return <ConteudoTutor onClose={onClose} />
  return (
    <QueryClientProvider client={clienteLocal!}>
      <ConteudoTutor onClose={onClose} />
    </QueryClientProvider>
  )
}

function ConteudoTutor({ onClose }: { onClose: () => void }) {
  const focoInicial = useFocoDoModulo()
  const [tab, setTab] = useState("Afinador")
  const [ajusteEstudo, definirAjuste] = useState<{ takeId: number; valor: PresetEstudo } | null>(
    null,
  )
  const [sugestaoEstudo, sugerirEstudo] = useState<SugestaoEstudo | null>(null)
  const [transporteEstudo, setTransporteEstudo] = useState<TransporteEstudo | null>(null)
  const emEstudo = tab === "Ritmo" || tab === "Estrutura"
  const [visitouEstudo, visitarEstudo] = useState(false)
  const audio = useSessaoAudio()
  const take = useEstadoAudio(audio).take
  const [servicoMusica] = useState(() =>
    import.meta.env.DEV ||
    import.meta.env.MODE === "gateway" ||
    import.meta.env.MODE === "transcricao"
      ? criarClienteMusica(window.location.origin)
      : null,
  )
  const analise = useAnaliseMusical(servicoMusica, audio, take)
  const [dispositivo, setDispositivo] = useState("")
  const [ragOpen, setRagOpen] = useState(false)
  const [stemsOpen, setStemsOpen] = useState(false)
  const [editorTakeOpen, setEditorTakeOpen] = useState(false)
  const [sessaoMixer, setSessaoMixer] = useState<Record<string, unknown> | null>(null)
  const [dispararStems, setDispararStems] = useState(false)
  const [renameOpen, setRenameOpen] = useState(false)
  const separandoStems = Boolean(
    analise.jobsAtivos.stems && !jobMusicaTerminal(analise.jobsAtivos.stems),
  )

  useEffect(() => {
    if (!dispararStems || !take || !analise.disponivel) return
    setDispararStems(false)
    void analise.executar("stems", { model: "htdemucs_6s" })
  }, [dispararStems, take, analise])
  const repositorio = useRepositorio()
  const [sessao, setSessao] = useState({ nome: "take_07.wav", revisao: 0 })
  const [carregandoSessao, setCarregandoSessao] = useState(true)
  useEffect(() => {
    let ativo = true
    repositorio
      .ler("tutor/sessao", esquemaSessao)
      .then((r) => {
        if (ativo && r?.dados) setSessao({ ...r.dados, revisao: r.revisao })
      })
      .catch(() => {
        if (ativo) setStatus("A sessão local está indisponível neste navegador.")
      })
      .finally(() => {
        if (ativo) setCarregandoSessao(false)
      })
    return () => {
      ativo = false
    }
  }, [repositorio])
  const [status, setStatus] = useState("Inicie a captura ou o afinador para usar o microfone.")

  return (
    <main
      className="tutor-shell"
      ref={focoInicial}
      tabIndex={-1}
    >
      <section className="tutor-window">
        <header className="tutor-titlebar">
          <span className="tutor-logo">
            <G name="guitar" />
          </span>
          <div>
            <strong>Panda · Tutor de Violão</strong>
            <small>MusicTutor · estúdio na clareira</small>
          </div>
          <span className="title-leaves">⌁ 〰</span>
          <div className="tutor-system">
            <i />{" "}
            {!analise.disponivel
              ? "Modo estático local"
              : analise.verificandoSaude
                ? "Verificando motores…"
                : analise.saude
                  ? `Motores prontos (${Object.values(analise.saude.motores).filter((m) => m.ok).length}/${Object.keys(analise.saude.motores).length})`
                  : "Gateway local offline"}{" "}
            {analise.disponivel && (
              <button
                type="button"
                onClick={() => void analise.verificarSaude()}
                disabled={analise.verificandoSaude}
              >
                Saúde
              </button>
            )}
          </div>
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
            className="close-window"
            onClick={onClose}
            aria-label="Fechar Tutor"
          >
            <G name="close" />
          </button>
        </header>
        <TutorGlobalHeader
          audio={audio}
          dispositivo={dispositivo}
          setDispositivo={setDispositivo}
          openRag={() => setRagOpen(true)}
          servicoMusica={servicoMusica}
          take={take}
          aoCapturarParaStems={() => {
            setTab("Stems (Demucs)")
            setDispararStems(true)
          }}
        />
        <div className="tutor-main">
          <Abas
            id="tutor"
            vertical
            nome="Áreas do Tutor"
            classe="tutor-nav"
            ativa={tab}
            mudar={(aba) => {
              if (aba === "Ritmo" || aba === "Estrutura") visitarEstudo(true)
              setTab(aba)
            }}
            itens={abasTutor}
            arte={
              <div className="nav-panda">
                <img
                  src={panda}
                  alt=""
                />
                <span>ESTÚDIO DO PANDA</span>
              </div>
            }
          />

          <section
            className="tutor-workspace"
            role="tabpanel"
            id="tutor-painel"
            aria-labelledby={`tutor-aba-${abasTutor.findIndex((item) => item.nome === tab)}`}
          >
            <div className="workspace-greeting">
              <div>
                <span className="t-kicker">
                  TRILHA{" "}
                  {String(abasTutor.findIndex((item) => item.nome === tab) + 1).padStart(2, "0")}
                </span>
                <h1>{tab}</h1>
              </div>
              <div className="wood-chip">
                <span>Modo Completo · {sessao.nome}</span>{" "}
                <button
                  type="button"
                  disabled={carregandoSessao}
                  onClick={() => setRenameOpen(true)}
                >
                  Renomear sessão
                </button>{" "}
                {take && (
                  <button
                    type="button"
                    onClick={() => setEditorTakeOpen(true)}
                  >
                    Editar take…
                  </button>
                )}
              </div>
            </div>
            {take && !emEstudo && tab !== "Utilidades" && (
              <div className="tutor-audio-transporte">
                <TransporteAudio sessao={audio} />
              </div>
            )}
            <Suspense
              fallback={emEstudo ? <p role="status">Carregando transporte de estudo…</p> : null}
            >
              {take && (emEstudo || visitouEstudo) && (
                <PainelEstudo
                  key={take.id}
                  audio={audio}
                  take={take}
                  exibir={emEstudo}
                  sugestao={sugestaoEstudo}
                  confirmar={(valor) => definirAjuste({ takeId: take.id, valor })}
                  aoMudarTransporte={setTransporteEstudo}
                />
              )}
            </Suspense>
            <Suspense fallback={<p role="status">Carregando aba…</p>}>
              {tab === "Afinador" && (
                <TunerTab
                  sessao={audio}
                  dispositivo={dispositivo}
                  analise={analise}
                />
              )}
              {tab === "Acordes & Harmonia" && (
                <HarmonyTab
                  audio={audio}
                  take={take}
                  analise={analise}
                />
              )}
              {tab === "Ritmo" && (
                <RhythmTab
                  nomeSessao={sessao.nome}
                  revisaoSessao={sessao.revisao}
                  temTake={!!take}
                  take={take}
                  audio={audio}
                  transporteEstudo={transporteEstudo}
                  analise={analise}
                  ajusteEstudo={
                    take && ajusteEstudo?.takeId === take.id ? ajusteEstudo.valor : undefined
                  }
                  sugerirEstudo={sugerirEstudo}
                />
              )}
              {tab === "Estrutura" && (
                <StructureTab
                  audio={audio}
                  take={take}
                  analise={analise}
                  sugerirEstudo={sugerirEstudo}
                />
              )}
              {tab === "Transcrição" && <TranscriptionTab />}
              {tab === "MusicXML" && <XmlTab />}
              {tab === "Tutor Panda" && <PandaTutorTab panda={panda} />}
              {tab === "Laboratório IA & Fusão" && <LabTab />}
              {tab === "Stems (Demucs)" && (
                <StemsTab
                  audio={audio}
                  take={take}
                  analise={analise}
                  openMixer={() => setStemsOpen(true)}
                  onImportMixerSession={(dados) => {
                    setSessaoMixer(dados)
                    setStemsOpen(true)
                  }}
                />
              )}
              {tab === "Utilidades" && (
                <UtilitiesTab
                  audio={audio}
                  take={take}
                />
              )}
              {tab === "Maestro v2" && <MaestroV2Tab />}
            </Suspense>
          </section>
        </div>
        <BarraStatus className="tutor-status">
          <span className="status-leaf">
            <G
              name="leaf"
              size={14}
            />
          </span>
          <strong>Status</strong>
          <span>{status}</span>
          <div>
            {take
              ? `${take.taxa / 1000} kHz · ${take.canais === 1 ? "mono" : "estéreo"}`
              : "Sem take local"}
          </div>
        </BarraStatus>
        {separandoStems && (
          <div
            className="tutor-busy-overlay"
            role="status"
            aria-live="polite"
          >
            <div className="tutor-busy-card">
              <strong>Separando instrumentos (Demucs)…</strong>
              <p>
                Aguarde enquanto a faixa é processada em CPU. A janela permanecerá bloqueada até
                concluir.
              </p>
              <div
                className="tutor-skeleton-list"
                aria-hidden="true"
              >
                <i />
                <i />
                <i />
                <i />
              </div>
              <button
                type="button"
                onClick={() => void analise.cancelar("stems")}
              >
                Cancelar separação
              </button>
            </div>
          </div>
        )}
      </section>
      <Suspense fallback={<p role="status">Carregando diálogo…</p>}>
        {ragOpen && <RagModal onClose={() => setRagOpen(false)} />}
        {stemsOpen && (
          <MixerModal
            stems={[
              ...(analise.resultados?.stems?.itens ?? []),
              ...(analise.resultados?.guitarSeparate?.itens ?? []),
            ]}
            sessaoInicial={sessaoMixer}
            onClose={() => setStemsOpen(false)}
          />
        )}
        {editorTakeOpen && take && (
          <TakeEditorModal
            audio={audio}
            take={take}
            analises={analise.resultados}
            onClose={() => setEditorTakeOpen(false)}
          />
        )}
        {renameOpen && (
          <RenameModal
            titulo="Renomear sessão do Tutor"
            nome={sessao.nome}
            onClose={() => setRenameOpen(false)}
            onSave={async (nome) => {
              const r = await repositorio.gravar(
                "tutor/sessao",
                esquemaSessao,
                { nome },
                sessao.revisao,
                { acao: "renomear", nome },
              )
              setSessao({ nome, revisao: r.revisao })
              setRenameOpen(false)
              setStatus("Nome da sessão salvo neste navegador.")
            }}
            onReload={async () => {
              const r = await repositorio.ler("tutor/sessao", esquemaSessao)
              const nome = r?.dados?.nome ?? "take_07.wav"
              setSessao({ nome, revisao: r?.revisao ?? 0 })
              return nome
            }}
          />
        )}
      </Suspense>
    </main>
  )
}

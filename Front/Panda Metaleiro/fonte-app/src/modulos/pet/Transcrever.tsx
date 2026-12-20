import type { ServicoTranscricao } from "../../api/transcricao/contrato"
import pandaMetal from "../../assets/panda-metal.png"
import type { SessaoAudio, Take } from "../../audio/sessao/SessaoAudio"
import { CapturaAudio, SeletorMicrofone, TransporteAudio } from "../../audio/visualizacao/Controles"
import { Button, Icon } from "../../compartilhado/ui"
import { PainelTranscricao } from "./transcricao/PainelTranscricao"
import type { useTranscricao } from "./transcricao/useTranscricao"

export const transcriptText = `Hoje pela manhã o usuário relatou lentidão ao abrir o sistema de chamados. O problema ocorre apenas ao acessar a fila de atendimento e começou após a atualização de ontem.

Foi realizada a limpeza do cache local e a reinicialização do serviço. O acesso voltou ao normal, mas precisamos monitorar o ambiente nas próximas vinte e quatro horas.`

export default function Transcrever(props: {
  audio: SessaoAudio
  dispositivo: string
  setDispositivo: (id: string) => void
  reviewed: boolean
  autoReview: boolean
  take: Take | null
  servico: ServicoTranscricao | null
  transcricao: ReturnType<typeof useTranscricao>
  texto: string
  editar: (texto: string) => void
  aplicar: (texto: string, jobId: string) => void
  jobDoEditor?: string
  setReviewed: (v: boolean) => void
  setAutoReview: (v: boolean) => void
  setStatus: (v: string) => void
  setSettingsOpen: (v: boolean) => void
  setActiveTab: (v: string) => void
}) {
  const {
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
  } = props
  return (
    <div className="two-column transcribe-layout">
      <aside className="control-column">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">ENTRADA</span>
              <h2>Áudio e captura</h2>
            </div>
          </div>
          <SeletorMicrofone
            id={dispositivo}
            selecionar={setDispositivo}
          />
          <CapturaAudio
            sessao={audio}
            dispositivo={dispositivo}
          />
        </section>

        <PainelTranscricao
          servico={servico}
          take={take}
          transcricao={transcricao}
          aplicar={aplicar}
          editorPreenchido={Boolean(texto.trim())}
        />

        <section className="panel action-panel">
          <div className="button-row">
            <Button
              icon="spark"
              className="grow"
              onClick={() => {
                setReviewed(true)
                setStatus("Revisão PT-BR simulada.")
              }}
            >
              Revisar PT-BR
            </Button>
            {reviewed && (
              <Button
                kind="ghost"
                icon="undo"
                onClick={() => setReviewed(false)}
              >
                Restaurar bruto
              </Button>
            )}
          </div>
          <label className="check-row">
            <input
              type="checkbox"
              checked={autoReview}
              onChange={(e) => setAutoReview(e.target.checked)}
            />
            <span>Revisão automática (preferência em simulação)</span>
          </label>
          <div className="panel-footer-action">
            <button
              className="text-button"
              onClick={() => setSettingsOpen(true)}
            >
              <Icon name="settings" />
              Configurar IAs…
            </button>
            <span>Revisão em simulação</span>
          </div>
        </section>
      </aside>

      <section className="editor-panel">
        <div className="editor-heading">
          <div>
            <span className="eyebrow">RESULTADO</span>
            <div className="heading-line">
              <h1>Transcrição editável</h1>
              <span className={`tag ${reviewed ? "success" : ""}`}>
                {reviewed ? "REVISADA" : "BRUTA"}
              </span>
            </div>
          </div>
          <div className="editor-actions">
            <Button
              kind="ghost"
              icon="copy"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(texto)
                  setStatus("Texto copiado.")
                } catch {
                  setStatus("Não foi possível copiar automaticamente. Use Ctrl+C no editor.")
                }
              }}
            >
              Copiar
            </Button>
            <Button
              kind="ghost"
              icon="volume"
              onClick={() => setStatus("Leitura de texto em simulação.")}
            >
              Ler transcrição
            </Button>
            <button className="more-btn">•••</button>
          </div>
        </div>
        <div className="editor-meta">
          <span>Português (Brasil)</span>
          <span>·</span>
          <span>{texto.trim() ? texto.trim().split(/\s+/).length : 0} palavras</span>
          <span>·</span>
          <span>
            {jobDoEditor
              ? "Resultado do serviço"
              : texto === transcriptText
                ? "Texto de exemplo"
                : "Rascunho local"}
          </span>
          <span className="saved">
            <Icon
              name="check"
              size={13}
            />{" "}
            Edição nesta aba
          </span>
        </div>
        <div className="text-editor-wrap">
          <textarea
            value={texto}
            onChange={(event) => editar(event.target.value)}
            aria-label="Transcrição editável"
          />
          <div className="selection-toolbar">
            <button>
              <Icon name="send" />
              Enviar trecho
            </button>
            <button>
              <Icon name="volume" />
              Ouvir
            </button>
            <button>
              <Icon name="copy" />
            </button>
          </div>
        </div>
        <TransporteAudio sessao={audio} />
        <div className="next-step-card">
          <img
            src={pandaMetal}
            alt="Panda Metaleiro fazendo gesto de metal"
          />
          <div>
            <span className="eyebrow">PRÓXIMO PASSO</span>
            <strong>O texto está afinado.</strong>
            <p>
              Envie ao Pet para gerar uma resposta ou transforme o conteúdo em uma tarefa
              estruturada.
            </p>
          </div>
          <Button
            kind="primary"
            icon="send"
            onClick={() => setActiveTab("Voz & Pet")}
          >
            Conversar com o Pet
          </Button>
        </div>
      </section>
    </div>
  )
}

import { useState } from "react"

import type { FontePartitura } from "maestro-partitura"

import type { NotaDto } from "../../api/kubb/types/NotaDto"
import { Icon, useFocoDoModulo } from "../../compartilhado/ui"
import ScoreView from "./ScoreView"
import {
  ESCALA_DO_EXEMPLO_XML,
  intervaloMaestroParaMusicXml,
  notasParaMusicXml,
} from "./maestroParaMusicXml"
import "./osmd.css"

function criarNota(id: number, nome: string, cifra: string, midi: number, oitava: number): NotaDto {
  return { id, nome, cifra, midi, hz: 440, oitava }
}

const EXEMPLOS_PARTITURA = [
  {
    id: "do-maior",
    rotulo: "Escala de Dó Maior",
    tituloDownload: "escala-do-maior",
    xml: ESCALA_DO_EXEMPLO_XML,
  },
  {
    id: "fa-sustenido-maior",
    rotulo: "Fá♯ Maior (enarmonia E♯5)",
    tituloDownload: "escala-fa-sustenido-maior",
    xml: notasParaMusicXml(
      [
        criarNota(66, "FA#", "F#", 66, 4),
        criarNota(68, "SOL#", "G#", 68, 4),
        criarNota(70, "LA#", "A#", 70, 4),
        criarNota(71, "SI", "B", 71, 4),
        criarNota(73, "DO#", "C#", 73, 5),
        criarNota(75, "RE#", "D#", 75, 5),
        criarNota(77, "MI#", "E#", 77, 5),
        criarNota(78, "FA#", "F#", 78, 5),
      ],
      {
        titulo: "Escala de Fá♯ Maior",
        compositor: "Maestro · Grafia exata",
        nomeParte: "Violão",
      },
    ),
  },
  {
    id: "acorde-do-maior",
    rotulo: "Acorde Dó Maior (harmônico)",
    tituloDownload: "acorde-do-maior",
    xml: notasParaMusicXml(
      [
        criarNota(60, "DO", "C", 60, 4),
        criarNota(64, "MI", "E", 64, 4),
        criarNota(67, "SOL", "G", 67, 4),
      ],
      {
        titulo: "Acorde de Dó Maior",
        compositor: "Maestro · Tríade",
        nomeParte: "Acorde",
        harmonico: true,
      },
    ),
  },
  {
    id: "intervalo-5j",
    rotulo: "Intervalo Fá♯4 → Dó♯5 (5J)",
    tituloDownload: "intervalo-fa-sustenido-quinta-justa",
    xml: intervaloMaestroParaMusicXml(
      criarNota(66, "FA#", "F#", 66, 4),
      criarNota(73, "DO#", "C#", 73, 5),
      { titulo: "Intervalo 5J · F#4 → C#5" },
    ),
  },
] as const

export default function PartituraPage({ onClose }: { onClose: () => void }) {
  const focoRef = useFocoDoModulo()
  const [fonte, setFonte] = useState<FontePartitura>(EXEMPLOS_PARTITURA[0].xml)
  const [tituloDownload, setTituloDownload] = useState<string>(EXEMPLOS_PARTITURA[0].tituloDownload)
  const [urlInput, setUrlInput] = useState("")
  const [xmlDraft, setXmlDraft] = useState<string>(EXEMPLOS_PARTITURA[0].xml)
  const [showTitle, setShowTitle] = useState(true)
  const [showComposer, setShowComposer] = useState(true)
  const [showPartNames, setShowPartNames] = useState(true)
  const [showMeasureNumbers, setShowMeasureNumbers] = useState(true)

  function aplicarExemplo(exemplo: (typeof EXEMPLOS_PARTITURA)[number]) {
    setFonte(exemplo.xml)
    setXmlDraft(exemplo.xml)
    setTituloDownload(exemplo.tituloDownload)
  }

  return (
    <main
      ref={focoRef}
      className="osmd-page-shell"
      aria-label="Partitura"
      tabIndex={-1}
    >
      <header className="osmd-page-header">
        <div className="osmd-page-header-inner">
          <div className="osmd-page-brand">
            <div
              className="osmd-page-brand-icon"
              aria-hidden
            >
              <Icon
                name="notes"
                size={22}
              />
            </div>
            <div>
              <strong>Partitura (OSMD)</strong>
              <span>MaestroPartitura · MusicXML &amp; MXL</span>
            </div>
          </div>
          <button
            type="button"
            className="osmd-btn osmd-btn--cabecalho"
            aria-label="Voltar à clareira"
            onClick={onClose}
          >
            ← Voltar à clareira
          </button>
        </div>
      </header>

      <div className="osmd-page-container">
        <div className="osmd-page-grid">
          <aside
            className="osmd-panel"
            aria-label="Fontes e opções da partitura"
          >
            <h2 className="osmd-section-title">Exemplos prontos</h2>
            <div className="osmd-preset-list">
              {EXEMPLOS_PARTITURA.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  className={`osmd-btn osmd-btn--full ${fonte === ex.xml ? "osmd-btn--ativo" : ""}`}
                  onClick={() => aplicarExemplo(ex)}
                >
                  {ex.rotulo}
                </button>
              ))}
            </div>

            <h2
              className="osmd-section-title"
              style={{ marginTop: 18 }}
            >
              Carregar por URL
            </h2>
            <form
              className="osmd-row"
              onSubmit={(e) => {
                e.preventDefault()
                const alvo = urlInput.trim()
                if (!alvo) return
                setFonte(alvo)
                setTituloDownload("partitura-url")
              }}
            >
              <input
                className="osmd-input"
                aria-label="URL de arquivo MusicXML ou MXL"
                placeholder="/partituras/escala.musicxml"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
              />
              <button
                type="submit"
                className="osmd-btn osmd-btn--ativo"
                disabled={!urlInput.trim()}
              >
                Carregar URL
              </button>
            </form>

            <h2
              className="osmd-section-title"
              style={{ marginTop: 18 }}
            >
              MusicXML bruto
            </h2>
            <textarea
              className="osmd-textarea"
              aria-label="Código MusicXML bruto"
              value={xmlDraft}
              onChange={(e) => setXmlDraft(e.target.value)}
              placeholder="<score-partwise>...</score-partwise>"
            />
            <div
              className="osmd-row"
              style={{ marginTop: 8 }}
            >
              <button
                type="button"
                className="osmd-btn osmd-btn--ativo"
                disabled={!xmlDraft.trim()}
                onClick={() => {
                  setFonte(xmlDraft)
                  setTituloDownload("partitura-custom")
                }}
              >
                Aplicar XML
              </button>
              <button
                type="button"
                className="osmd-btn"
                onClick={() => {
                  setFonte(null)
                  setXmlDraft("")
                }}
              >
                Limpar
              </button>
            </div>

            <h2
              className="osmd-section-title"
              style={{ marginTop: 18 }}
            >
              Opções visuais
            </h2>
            <div className="osmd-options-grid">
              <label className="osmd-check">
                <input
                  type="checkbox"
                  checked={showTitle}
                  onChange={(e) => setShowTitle(e.target.checked)}
                />
                Exibir título
              </label>
              <label className="osmd-check">
                <input
                  type="checkbox"
                  checked={showComposer}
                  onChange={(e) => setShowComposer(e.target.checked)}
                />
                Exibir compositor
              </label>
              <label className="osmd-check">
                <input
                  type="checkbox"
                  checked={showPartNames}
                  onChange={(e) => setShowPartNames(e.target.checked)}
                />
                Nomes das partes
              </label>
              <label className="osmd-check">
                <input
                  type="checkbox"
                  checked={showMeasureNumbers}
                  onChange={(e) => setShowMeasureNumbers(e.target.checked)}
                />
                Números de compasso
              </label>
            </div>
          </aside>

          <section
            className="osmd-panel"
            aria-label="Visualizador de partitura"
          >
            <ScoreView
              source={fonte}
              tituloDownload={tituloDownload}
              showTitle={showTitle}
              showComposer={showComposer}
              showPartNames={showPartNames}
              showMeasureNumbers={showMeasureNumbers}
            />
          </section>
        </div>
      </div>
    </main>
  )
}

export interface BarraControlesPartituraProps {
  zoom: number
  onMudarZoom: (novoZoom: number) => void
  backend: "svg" | "canvas"
  onMudarBackend: (backend: "svg" | "canvas") => void
  compact: boolean
  onMudarCompact: (compact: boolean) => void
  pageFormat: string
  onMudarPageFormat: (formato: string) => void
  onSelecionarArquivo?: (arquivo: File) => void
  podeBaixarXml?: boolean
  onBaixarXml?: () => void
}

export default function BarraControlesPartitura({
  zoom,
  onMudarZoom,
  backend,
  onMudarBackend,
  compact,
  onMudarCompact,
  pageFormat,
  onMudarPageFormat,
  onSelecionarArquivo,
  podeBaixarXml = false,
  onBaixarXml,
}: BarraControlesPartituraProps) {
  const passo = (delta: number) => {
    const proximo = Math.round((zoom + delta) * 100) / 100
    onMudarZoom(Math.min(3, Math.max(0.25, proximo)))
  }

  return (
    <div
      className="osmd-toolbar"
      role="toolbar"
      aria-label="Controles da partitura"
    >
      <div
        className="osmd-toolbar-grupo"
        aria-label="Zoom da partitura"
      >
        <button
          type="button"
          className="osmd-btn"
          aria-label="Diminuir zoom da partitura"
          onClick={() => passo(-0.1)}
          disabled={zoom <= 0.25}
        >
          −
        </button>
        <span className="osmd-zoom-label">{Math.round(zoom * 100)}%</span>
        <button
          type="button"
          className="osmd-btn"
          aria-label="Aumentar zoom da partitura"
          onClick={() => passo(0.1)}
          disabled={zoom >= 3}
        >
          +
        </button>
        <button
          type="button"
          className="osmd-btn"
          aria-label="Resetar zoom para 100%"
          onClick={() => onMudarZoom(1)}
        >
          100%
        </button>
      </div>

      <div className="osmd-toolbar-grupo">
        <button
          type="button"
          aria-pressed={backend === "svg"}
          className={`osmd-btn ${backend === "svg" ? "osmd-btn--ativo" : ""}`}
          onClick={() => onMudarBackend("svg")}
        >
          SVG
        </button>
        <button
          type="button"
          aria-pressed={backend === "canvas"}
          className={`osmd-btn ${backend === "canvas" ? "osmd-btn--ativo" : ""}`}
          onClick={() => onMudarBackend("canvas")}
        >
          Canvas
        </button>

        <label className="osmd-check">
          <input
            type="checkbox"
            checked={compact}
            onChange={(e) => onMudarCompact(e.target.checked)}
          />
          Compacto
        </label>

        <select
          className="osmd-select"
          aria-label="Formato da página"
          value={pageFormat}
          onChange={(e) => onMudarPageFormat(e.target.value)}
        >
          <option value="Endless">Contínuo (Endless)</option>
          <option value="A4 P">A4 Retrato</option>
          <option value="A4 L">A4 Paisagem</option>
        </select>
      </div>

      <div className="osmd-toolbar-grupo">
        {onSelecionarArquivo && (
          <label className="osmd-btn osmd-file-label">
            Abrir XML/MXL
            <input
              className="osmd-file-input"
              type="file"
              accept=".musicxml,.xml,.mxl"
              aria-label="Abrir arquivo MusicXML ou MXL"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) onSelecionarArquivo(file)
                e.target.value = ""
              }}
            />
          </label>
        )}
        {onBaixarXml && (
          <button
            type="button"
            className="osmd-btn"
            disabled={!podeBaixarXml}
            onClick={onBaixarXml}
          >
            Baixar .musicxml
          </button>
        )}
      </div>
    </div>
  )
}

import { type ReactNode, useId, useState } from "react"

import { ChevronDown } from "lucide-react"

export interface CardRecolhivelProps {
  titulo: string
  subtitulo?: string
  sobretitulo?: string
  acoes?: ReactNode
  abertoInicial?: boolean
  classe?: string
  ariaLabel?: string
  children: ReactNode
}

export default function CardRecolhivel({
  titulo,
  subtitulo,
  sobretitulo,
  acoes,
  abertoInicial = true,
  classe = "",
  ariaLabel,
  children,
}: CardRecolhivelProps) {
  const bodyId = useId()
  const [aberto, setAberto] = useState(abertoInicial)

  return (
    <article
      className={`mochila-card-recolhivel ${!aberto ? "mochila-card-recolhivel--recolhido" : ""} ${classe}`.trim()}
      aria-label={ariaLabel}
    >
      <div className="mochila-card-head">
        <h3 className="mochila-card-heading">
          <button
            type="button"
            className="mochila-card-toggle"
            aria-expanded={aberto}
            aria-controls={bodyId}
            onClick={() => setAberto((v) => !v)}
          >
            <span className="mochila-card-toggle-text">
              {sobretitulo && <span className="mochila-eyebrow">{sobretitulo}</span>}
              <span className="mochila-card-title">{titulo}</span>
              {subtitulo && <span className="mochila-card-sub">{subtitulo}</span>}
            </span>
            <span
              className="mochila-chevron"
              aria-hidden
            >
              <ChevronDown size={16} />
            </span>
          </button>
        </h3>
        {acoes && <div className="mochila-card-acoes">{acoes}</div>}
      </div>
      <div
        id={bodyId}
        className="mochila-card-body"
        hidden={!aberto}
      >
        {children}
      </div>
    </article>
  )
}

import { type ReactNode, useId, useState } from "react"

import { ChevronDown } from "lucide-react"

import { Icon, type IconName } from "../../compartilhado/ui"

export default function PainelMochila({
  children,
  title,
  detail,
  icon,
  recolhivel = true,
  abertoInicial = true,
  acoes,
  className = "",
}: {
  children: ReactNode
  title: string
  detail?: string
  icon: IconName
  recolhivel?: boolean
  abertoInicial?: boolean
  acoes?: ReactNode
  className?: string
}) {
  const bodyId = useId()
  const [aberto, setAberto] = useState(abertoInicial)

  return (
    <section
      className={`mochila-panel ${recolhivel && !aberto ? "mochila-panel--recolhido" : ""} ${className}`.trim()}
    >
      <div className="mochila-panel-head">
        {recolhivel ? (
          <h2 className="mochila-panel-heading">
            <button
              type="button"
              className="mochila-panel-toggle"
              aria-expanded={aberto}
              aria-controls={bodyId}
              onClick={() => setAberto((v) => !v)}
            >
              <span
                className="mochila-panel-icon"
                aria-hidden
              >
                <Icon
                  name={icon}
                  size={19}
                />
              </span>
              <span className="mochila-panel-titles">
                <span className="mochila-panel-title">{title}</span>
                {detail && <span className="mochila-panel-detail">{detail}</span>}
              </span>
              <span
                className="mochila-chevron"
                aria-hidden
              >
                <ChevronDown size={18} />
              </span>
            </button>
          </h2>
        ) : (
          <div className="mochila-panel-heading">
            <div className="mochila-panel-toggle">
              <span
                className="mochila-panel-icon"
                aria-hidden
              >
                <Icon
                  name={icon}
                  size={19}
                />
              </span>
              <div className="mochila-panel-titles">
                <h2 className="mochila-panel-title">{title}</h2>
                {detail && <p className="mochila-panel-detail">{detail}</p>}
              </div>
            </div>
          </div>
        )}
        {acoes && <div className="mochila-panel-acoes">{acoes}</div>}
      </div>
      <div
        id={bodyId}
        className="mochila-panel-body"
        hidden={recolhivel && !aberto}
      >
        {children}
      </div>
    </section>
  )
}

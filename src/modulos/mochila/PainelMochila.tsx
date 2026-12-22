import type { ReactNode } from "react"

import { Icon, type IconName } from "../../compartilhado/ui"

export default function PainelMochila({
  children,
  title,
  detail,
  icon,
}: {
  children: ReactNode
  title: string
  detail?: string
  icon: IconName
}) {
  return (
    <section className="mochila-panel">
      <div className="mochila-panel-head">
        <span
          className="mochila-panel-icon"
          aria-hidden
        >
          <Icon
            name={icon}
            size={19}
          />
        </span>
        <div>
          <h2>{title}</h2>
          {detail && <p>{detail}</p>}
        </div>
      </div>
      {children}
    </section>
  )
}

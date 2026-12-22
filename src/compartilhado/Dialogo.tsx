import { type ReactNode, useId, useLayoutEffect, useRef } from "react"

import { MotionConfig, motion, useReducedMotion } from "motion/react"
import styled from "styled-components"

import { Icon } from "./ui"

const Caixa = styled.dialog`
  color: ${({ theme }) => theme.texto};
  margin: auto;
  padding: 0;
  position: fixed;
  inset: 0;
  max-height: calc(100dvh - 24px);
  &:not([open]) {
    display: none;
  }
  &::backdrop {
    background: rgba(7, 13, 11, 0.72);
  }
`

export function Dialogo({
  tema,
  title,
  subtitle,
  children,
  footer,
  onClose,
  wide = false,
}: {
  tema: "urbano" | "bambu"
  title: string
  subtitle: string
  children: ReactNode
  footer?: ReactNode
  onClose: () => void
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const tituloId = useId()
  const reduzir = useReducedMotion()
  useLayoutEffect(() => {
    const dialogo = ref.current
    const gatilho = document.activeElement
    if (!dialogo) return
    if (typeof dialogo.showModal === "function") dialogo.showModal()
    else dialogo.setAttribute("open", "")
    ;(dialogo.querySelector<HTMLElement>("[autofocus], [data-foco-inicial]") ?? dialogo).focus()
    return () => {
      if (typeof dialogo.close === "function" && dialogo.open) dialogo.close()
      if (gatilho instanceof HTMLElement && gatilho.isConnected) gatilho.focus()
    }
  }, [])
  return (
    <Caixa
      ref={ref}
      tabIndex={-1}
      aria-labelledby={tituloId}
      aria-modal="true"
      className={`${tema === "bambu" ? "t-modal" : "modal-window"} ${wide ? "wide" : ""}`}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault()
          onClose()
          return
        }
        if (e.key !== "Tab") return
        const ativos = Array.from(
          e.currentTarget.querySelectorAll<HTMLElement>(
            'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]',
          ),
        ).filter((item) => item.getClientRects().length > 0)
        const alvo = e.shiftKey ? ativos[0] : ativos.at(-1)
        if (alvo === document.activeElement) {
          e.preventDefault()
          ;(e.shiftKey ? ativos.at(-1) : ativos[0])?.focus()
        }
      }}
    >
      <MotionConfig reducedMotion="user">
        <motion.header
          className={tema === "bambu" ? "" : "modal-titlebar"}
          initial={reduzir ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: reduzir ? 0 : 0.16 }}
        >
          <span className={tema === "bambu" ? "t-modal-icon" : "modal-icon"}>
            <Icon name={tema === "bambu" ? "panda" : "settings"} />
          </span>
          <div>
            <h2 id={tituloId}>{title}</h2>
            <p>{subtitle}</p>
          </div>
          <button
            type="button"
            data-foco-inicial
            aria-label="Fechar"
            onClick={onClose}
          >
            <Icon name="x" />
          </button>
        </motion.header>
      </MotionConfig>
      {tema === "bambu" ? <div className="t-modal-content">{children}</div> : children}
      {footer && (
        <footer className={tema === "urbano" ? "modal-footer" : undefined}>{footer}</footer>
      )}
    </Caixa>
  )
}

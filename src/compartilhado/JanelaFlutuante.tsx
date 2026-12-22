import {
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react"

import { createPortal } from "react-dom"

import "./janelaFlutuante.css"
import { Icon, type IconName } from "./ui"

let proximoZ = 120

export interface JanelaFlutuanteProps {
  title: string
  icon?: IconName
  headerActions?: ReactNode
  onClose: () => void
  children: ReactNode
  className?: string
  larguraPadrao: number
  larguraMinima?: number
  alturaMinima?: number
  chaveTamanho?: string
  posicaoInicial?: { x: number; y: number }
}

export function JanelaFlutuante({
  title,
  icon,
  headerActions,
  onClose,
  children,
  className = "",
  larguraPadrao,
  larguraMinima = 200,
  alturaMinima = 100,
  chaveTamanho = "padrao",
  posicaoInicial,
}: JanelaFlutuanteProps) {
  const tituloId = useId()
  const janelaRef = useRef<HTMLDivElement>(null)
  const limparInteracaoRef = useRef<(() => void) | null>(null)
  const [zIndex, setZIndex] = useState(() => ++proximoZ)
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== "undefined" ? window.innerWidth : 1280,
    h: typeof window !== "undefined" ? window.innerHeight : 800,
  }))
  const [pos, setPos] = useState(() => posicaoInicial ?? { x: 24, y: 76 })
  const [tamanhoManual, setTamanhoManual] = useState<{
    chave: string
    width?: number
    height?: number
  } | null>(null)
  const [arrastando, setArrastando] = useState(false)

  useEffect(() => {
    const atualizar = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight })
    }
    window.addEventListener("resize", atualizar)
    return () => {
      window.removeEventListener("resize", atualizar)
      limparInteracaoRef.current?.()
      document.body.classList.remove("janela-arrastando")
    }
  }, [])

  const larguraBase =
    tamanhoManual?.chave === chaveTamanho && tamanhoManual.width !== undefined
      ? tamanhoManual.width
      : larguraPadrao
  const largura = Math.min(larguraBase, Math.max(larguraMinima, viewport.w - 16))
  const altura =
    tamanhoManual?.chave === chaveTamanho && tamanhoManual.height !== undefined
      ? Math.min(tamanhoManual.height, Math.max(alturaMinima, viewport.h - 24))
      : undefined

  const x = Math.max(8, Math.min(pos.x, Math.max(8, viewport.w - largura - 8)))
  const y = Math.max(8, Math.min(pos.y, Math.max(8, viewport.h - 56)))

  const trazerParaFrente = () => {
    if (zIndex < proximoZ) {
      setZIndex(++proximoZ)
    }
  }

  const iniciarArraste = (e: ReactPointerEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest("button, select, input, a, [data-no-drag]")) return
    e.preventDefault()
    trazerParaFrente()
    limparInteracaoRef.current?.()

    const startX = e.clientX
    const startY = e.clientY
    const origemX = x
    const origemY = y
    setArrastando(true)
    document.body.classList.add("janela-arrastando")

    const aoMover = (ev: PointerEvent) => {
      const nx = Math.max(
        8,
        Math.min(origemX + (ev.clientX - startX), Math.max(8, window.innerWidth - largura - 8)),
      )
      const ny = Math.max(
        8,
        Math.min(origemY + (ev.clientY - startY), Math.max(8, window.innerHeight - 56)),
      )
      setPos({ x: nx, y: ny })
    }

    const encerrar = () => {
      window.removeEventListener("pointermove", aoMover)
      window.removeEventListener("pointerup", encerrar)
      window.removeEventListener("pointercancel", encerrar)
      document.body.classList.remove("janela-arrastando")
      setArrastando(false)
      limparInteracaoRef.current = null
    }

    window.addEventListener("pointermove", aoMover)
    window.addEventListener("pointerup", encerrar)
    window.addEventListener("pointercancel", encerrar)
    limparInteracaoRef.current = encerrar
  }

  const iniciarRedimensionar = (
    e: ReactPointerEvent<HTMLSpanElement>,
    eixo: "x" | "y" | "xy",
  ) => {
    e.preventDefault()
    e.stopPropagation()
    trazerParaFrente()
    limparInteracaoRef.current?.()

    const rect = janelaRef.current?.getBoundingClientRect()
    const larguraInicial = rect?.width ?? largura
    const alturaInicial = rect?.height ?? 240
    const startX = e.clientX
    const startY = e.clientY
    document.body.classList.add("janela-arrastando")

    const aoMover = (ev: PointerEvent) => {
      const maxW = Math.max(larguraMinima, window.innerWidth - x - 8)
      const maxH = Math.max(alturaMinima, window.innerHeight - y - 8)
      setTamanhoManual((anterior) => {
        const base = anterior?.chave === chaveTamanho ? anterior : { chave: chaveTamanho }
        return {
          chave: chaveTamanho,
          width:
            eixo === "x" || eixo === "xy"
              ? Math.max(
                  larguraMinima,
                  Math.min(maxW, Math.round(larguraInicial + (ev.clientX - startX))),
                )
              : base.width,
          height:
            eixo === "y" || eixo === "xy"
              ? Math.max(
                  alturaMinima,
                  Math.min(maxH, Math.round(alturaInicial + (ev.clientY - startY))),
                )
              : base.height,
        }
      })
    }

    const encerrar = () => {
      window.removeEventListener("pointermove", aoMover)
      window.removeEventListener("pointerup", encerrar)
      window.removeEventListener("pointercancel", encerrar)
      document.body.classList.remove("janela-arrastando")
      limparInteracaoRef.current = null
    }

    window.addEventListener("pointermove", aoMover)
    window.addEventListener("pointerup", encerrar)
    window.addEventListener("pointercancel", encerrar)
    limparInteracaoRef.current = encerrar
  }

  return createPortal(
    <div
      ref={janelaRef}
      role="dialog"
      aria-modal="false"
      aria-labelledby={tituloId}
      data-sem-redimensionar="true"
      className={`janela-flutuante ${arrastando ? "arrastando" : ""} ${className}`.trim()}
      style={{ left: x, top: y, width: largura, height: altura, zIndex }}
      onPointerDown={trazerParaFrente}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation()
          onClose()
        }
      }}
    >
      <header
        className="janela-cabecalho"
        onPointerDown={iniciarArraste}
      >
        <div className="janela-titulo-wrap">
          {icon && (
            <span
              className="janela-icone"
              aria-hidden
            >
              <Icon
                name={icon}
                size={15}
              />
            </span>
          )}
          <h2 id={tituloId}>{title}</h2>
        </div>
        {headerActions}
        <button
          type="button"
          className="janela-fechar"
          aria-label="Fechar"
          onClick={onClose}
        >
          <Icon
            name="x"
            size={16}
          />
        </button>
      </header>
      <div className="janela-conteudo">{children}</div>
      <span
        aria-hidden
        className="janela-alca janela-alca--x"
        title="Arraste para redimensionar · Duplo clique para restaurar"
        onPointerDown={(e) => iniciarRedimensionar(e, "x")}
        onDoubleClick={() => setTamanhoManual(null)}
      />
      <span
        aria-hidden
        className="janela-alca janela-alca--y"
        title="Arraste para redimensionar · Duplo clique para restaurar"
        onPointerDown={(e) => iniciarRedimensionar(e, "y")}
        onDoubleClick={() => setTamanhoManual(null)}
      />
      <span
        aria-hidden
        className="janela-alca janela-alca--xy"
        title="Arraste para redimensionar · Duplo clique para restaurar"
        onPointerDown={(e) => iniciarRedimensionar(e, "xy")}
        onDoubleClick={() => setTamanhoManual(null)}
      />
    </div>,
    document.body,
  )
}

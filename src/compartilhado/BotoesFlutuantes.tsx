import {
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react"

import { ChevronLeft, ChevronRight, GripVertical, Menu } from "lucide-react"
import { createPortal } from "react-dom"

import { Dialogo } from "./Dialogo"
import "./botoesFlutuantes.css"
import { Icon, type IconName } from "./ui"

export interface BotaoFlutuanteItem {
  id: string
  rotulo: string
  icone?: IconName | ReactNode
  ativo?: boolean
  indicador?: boolean
  titulo?: string
  desabilitado?: boolean
  onClick: () => void
}

export interface BotoesFlutuantesProps {
  botoes: readonly BotaoFlutuanteItem[]
  orientacao?: "horizontal" | "vertical"
  posicaoInicial?: { x: number; y: number }
  chavePersistencia?: string
  recolhivel?: boolean
  personalizavel?: boolean
  ariaLabel?: string
  className?: string
}

function lerOcultosSalvos(chave: string | undefined): string[] {
  if (!chave || typeof window === "undefined") return []
  try {
    const bruto = window.localStorage.getItem(`${chave}:ocultos`)
    if (!bruto) return []
    const lido = JSON.parse(bruto)
    return Array.isArray(lido) ? lido.filter((item): item is string => typeof item === "string") : []
  } catch {
    return []
  }
}

function lerPosicaoSalva(
  chave: string | undefined,
  padrao: { x: number; y: number } | undefined,
): { x: number; y: number } | null {
  if (chave && typeof window !== "undefined") {
    try {
      const bruto = window.localStorage.getItem(chave)
      if (bruto) {
        const lido = JSON.parse(bruto) as { x?: unknown; y?: unknown }
        if (typeof lido.x === "number" && typeof lido.y === "number") {
          return { x: lido.x, y: lido.y }
        }
      }
    } catch {
      /* ignora storage indisponível */
    }
  }
  return padrao ?? null
}

export function BotoesFlutuantes({
  botoes,
  orientacao = "horizontal",
  posicaoInicial,
  chavePersistencia,
  recolhivel = true,
  personalizavel = true,
  ariaLabel = "Atalhos flutuantes",
  className = "",
}: BotoesFlutuantesProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const limparArrasteRef = useRef<(() => void) | null>(null)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(() =>
    lerPosicaoSalva(chavePersistencia, posicaoInicial),
  )
  const [ocultos, setOcultos] = useState<string[]>(() => lerOcultosSalvos(chavePersistencia))
  const [menuAberto, setMenuAberto] = useState(false)
  const [recolhido, setRecolhido] = useState(false)
  const [arrastando, setArrastando] = useState(false)
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== "undefined" ? window.innerWidth : 1280,
    h: typeof window !== "undefined" ? window.innerHeight : 800,
  }))

  useEffect(() => {
    const atualizar = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight })
    }
    window.addEventListener("resize", atualizar)
    return () => {
      window.removeEventListener("resize", atualizar)
      limparArrasteRef.current?.()
      document.body.classList.remove("janela-arrastando")
    }
  }, [])

  const posLimitada = pos
    ? {
        x: Math.max(8, Math.min(pos.x, Math.max(8, viewport.w - 48))),
        y: Math.max(8, Math.min(pos.y, Math.max(8, viewport.h - 48))),
      }
    : null

  const iniciarArraste = (e: ReactPointerEvent<HTMLElement>) => {
    const alvo = e.target as HTMLElement
    if (alvo.closest("button") && !alvo.closest(".botoes-flutuantes-alca")) return
    const container = containerRef.current
    if (!container) return
    e.preventDefault()
    limparArrasteRef.current?.()

    const rect = container.getBoundingClientRect()
    const origemX = rect.left
    const origemY = rect.top
    const startX = e.clientX
    const startY = e.clientY
    let ultimaPos = { x: origemX, y: origemY }

    setArrastando(true)
    document.body.classList.add("janela-arrastando")

    const aoMover = (ev: PointerEvent) => {
      const maxX = Math.max(8, window.innerWidth - rect.width - 8)
      const maxY = Math.max(8, window.innerHeight - rect.height - 8)
      ultimaPos = {
        x: Math.max(8, Math.min(origemX + (ev.clientX - startX), maxX)),
        y: Math.max(8, Math.min(origemY + (ev.clientY - startY), maxY)),
      }
      setPos(ultimaPos)
    }

    const encerrar = () => {
      window.removeEventListener("pointermove", aoMover)
      window.removeEventListener("pointerup", encerrar)
      window.removeEventListener("pointercancel", encerrar)
      document.body.classList.remove("janela-arrastando")
      setArrastando(false)
      limparArrasteRef.current = null
      if (chavePersistencia) {
        try {
          window.localStorage.setItem(chavePersistencia, JSON.stringify(ultimaPos))
        } catch {
          /* ignora erro de quota */
        }
      }
    }

    window.addEventListener("pointermove", aoMover)
    window.addEventListener("pointerup", encerrar)
    window.addEventListener("pointercancel", encerrar)
    limparArrasteRef.current = encerrar
  }

  const resetarPosicao = () => {
    setPos(posicaoInicial ?? null)
    if (chavePersistencia) {
      try {
        window.localStorage.removeItem(chavePersistencia)
      } catch {
        /* ignora */
      }
    }
  }

  const salvarOcultos = (proximos: string[]) => {
    setOcultos(proximos)
    if (chavePersistencia) {
      try {
        if (proximos.length === 0) {
          window.localStorage.removeItem(`${chavePersistencia}:ocultos`)
        } else {
          window.localStorage.setItem(`${chavePersistencia}:ocultos`, JSON.stringify(proximos))
        }
      } catch {
        /* ignora erro de quota */
      }
    }
  }

  const alternarVisibilidade = (id: string) => {
    const proximos = ocultos.includes(id)
      ? ocultos.filter((item) => item !== id)
      : [...ocultos, id]
    salvarOcultos(proximos)
  }

  const mostrarTodos = () => salvarOcultos([])

  const botoesVisiveis = botoes.filter((item) => !ocultos.includes(item.id))

  const renderIcone = (icone: BotaoFlutuanteItem["icone"]) =>
    typeof icone === "string" ? (
      <Icon
        name={icone as IconName}
        size={15}
      />
    ) : (
      icone
    )

  return createPortal(
    <>
      <nav
        ref={containerRef}
        aria-label={ariaLabel}
        data-sem-redimensionar="true"
        className={`botoes-flutuantes botoes-flutuantes--${orientacao} ${arrastando ? "arrastando" : ""} ${recolhido ? "recolhido" : ""} ${className}`.trim()}
        style={posLimitada ? { left: posLimitada.x, top: posLimitada.y, right: "auto", bottom: "auto" } : undefined}
        onPointerDown={iniciarArraste}
      >
        <span
          role="presentation"
          className="botoes-flutuantes-alca"
          title="Arraste para mover · Duplo clique para restaurar posição"
          onDoubleClick={resetarPosicao}
        >
          <GripVertical size={14} />
        </span>

        {!recolhido && botoesVisiveis.length > 0 && (
          <div className="botoes-flutuantes-lista">
            {botoesVisiveis.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`botao-flutuante ${item.ativo ? "ativo" : ""}`}
                aria-pressed={item.ativo}
                title={item.titulo ?? item.rotulo}
                disabled={item.desabilitado}
                onClick={item.onClick}
              >
                {renderIcone(item.icone)}
                <span className="botao-flutuante-rotulo">{item.rotulo}</span>
                {item.indicador && (
                  <i
                    className="botao-flutuante-ponto"
                    aria-hidden
                  />
                )}
              </button>
            ))}
          </div>
        )}

        {personalizavel && (
          <button
            type="button"
            className={`botoes-flutuantes-acao ${menuAberto ? "ativo" : ""}`}
            aria-label="Personalizar botões flutuantes"
            aria-expanded={menuAberto}
            title="Selecionar itens visíveis"
            onClick={() => setMenuAberto((v) => !v)}
          >
            <Menu size={14} />
          </button>
        )}

        {recolhivel && (
          <button
            type="button"
            className="botoes-flutuantes-recolher"
            aria-expanded={!recolhido}
            aria-label={recolhido ? "Expandir botões flutuantes" : "Recolher botões flutuantes"}
            title={recolhido ? "Expandir" : "Recolher"}
            onClick={() => setRecolhido((v) => !v)}
          >
            {recolhido ? <ChevronLeft size={14} /> : <ChevronRight size={14} />}
          </button>
        )}
      </nav>

      {menuAberto && (
        <Dialogo
          icon="settings"
          className="botoes-flutuantes-modal"
          title="Botões flutuantes"
          subtitle="Selecione quais itens aparecem na barra"
          onClose={() => setMenuAberto(false)}
          footer={
            <div className="botoes-flutuantes-modal-rodape">
              <button
                type="button"
                className="botoes-flutuantes-btn-secundario"
                disabled={ocultos.length === 0}
                onClick={mostrarTodos}
              >
                Mostrar todos
              </button>
              <button
                type="button"
                className="botoes-flutuantes-btn-primario"
                onClick={() => setMenuAberto(false)}
              >
                Concluir
              </button>
            </div>
          }
        >
          <div className="botoes-flutuantes-opcoes">
            {botoes.map((item) => {
              const visivel = !ocultos.includes(item.id)
              return (
                <label
                  key={item.id}
                  className="botoes-flutuantes-opcao"
                >
                  <input
                    type="checkbox"
                    checked={visivel}
                    onChange={() => alternarVisibilidade(item.id)}
                  />
                  <span className="botoes-flutuantes-opcao-icone">
                    {renderIcone(item.icone)}
                  </span>
                  <span>{item.rotulo}</span>
                </label>
              )
            })}
          </div>
        </Dialogo>
      )}
    </>,
    document.body,
  )
}

export default BotoesFlutuantes

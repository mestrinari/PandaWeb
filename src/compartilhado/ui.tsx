import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react"

import {
  Activity,
  AudioLines,
  Boxes,
  Check,
  ChevronRight,
  CodeXml,
  Copy,
  Cpu,
  Database,
  Eye,
  File,
  FlaskConical,
  Folder,
  Gauge,
  Guitar,
  KeyRound,
  Layers,
  Leaf,
  List,
  Mic,
  Music,
  Panda,
  Play,
  Plus,
  Redo2,
  RefreshCw,
  Save,
  Search,
  Send,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Undo2,
  Volume2,
  X,
} from "lucide-react"
import styled from "styled-components"

const icones = {
  mic: Mic,
  wave: AudioLines,
  spark: Sparkles,
  layers: Layers,
  settings: Settings,
  activity: Activity,
  refresh: RefreshCw,
  folder: Folder,
  play: Play,
  stop: Square,
  send: Send,
  volume: Volume2,
  copy: Copy,
  trash: Trash2,
  plus: Plus,
  undo: Undo2,
  redo: Redo2,
  chevron: ChevronRight,
  check: Check,
  x: X,
  eye: Eye,
  key: KeyRound,
  database: Database,
  cpu: Cpu,
  file: File,
  list: List,
  guitar: Guitar,
  tuner: Gauge,
  chord: Music,
  rhythm: SlidersHorizontal,
  structure: Boxes,
  notes: Music,
  xml: CodeXml,
  panda: Panda,
  lab: FlaskConical,
  stems: SlidersHorizontal,
  leaf: Leaf,
  search: Search,
  save: Save,
  close: X,
}
export type IconName = keyof typeof icones
export function Icon({ name, size = 17 }: { name: IconName; size?: number }) {
  const Svg = icones[name]
  return (
    <Svg
      aria-hidden
      className="icon"
      size={size}
      strokeWidth={1.8}
    />
  )
}

const Botao = styled.button`
  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.foco};
    outline-offset: 2px;
  }
  &:disabled {
    cursor: default;
    opacity: 0.55;
  }
`
type PropsBotao = {
  children: ReactNode
  icon?: IconName
  onClick?: () => void
  className?: string
  disabled?: boolean
}
export function Button({
  children,
  kind = "secondary",
  icon,
  onClick,
  disabled,
  className = "",
}: PropsBotao & { kind?: string }) {
  return (
    <Botao
      type="button"
      className={`btn ${kind} ${className}`}
      disabled={disabled}
      onClick={onClick}
    >
      {icon && <Icon name={icon} />}
      {children}
    </Botao>
  )
}
export function BotaoTutor({
  children,
  primary,
  icon,
  onClick,
  disabled,
  className = "",
}: PropsBotao & { primary?: boolean }) {
  return (
    <Botao
      type="button"
      className={`t-btn ${primary ? "primary" : ""} ${className}`}
      disabled={disabled}
      onClick={onClick}
    >
      {icon && <Icon name={icon} />}
      {children}
    </Botao>
  )
}
const Campo = styled.label`
  min-width: 0;
`
export function Field({
  label,
  children,
  hint,
}: {
  label: string
  children: ReactNode
  hint?: string
}) {
  return (
    <Campo className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </Campo>
  )
}
export function CampoTutor({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Campo className="t-field">
      <span>{label}</span>
      {children}
    </Campo>
  )
}
export function StatusDot({ tone = "cyan" }: { tone?: "cyan" | "green" | "red" | "amber" }) {
  return (
    <span
      aria-hidden
      className={`status-dot ${tone}`}
    />
  )
}
// eslint-disable-next-line react-refresh/only-export-components
export function useFocoDoModulo() {
  const elemento = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    elemento.current?.focus()
  }, [])
  return elemento
}
// eslint-disable-next-line react-refresh/only-export-components
export const BarraStatus = styled.footer`
  min-width: 0;
  flex-shrink: 0;
`

export type Aba = { nome: string; icon: IconName; meta: string }
export function Abas({
  id,
  nome,
  classe,
  vertical,
  ativa,
  mudar,
  itens,
  arte,
}: {
  id: string
  nome: string
  classe: string
  vertical?: boolean
  ativa: string
  mudar: (v: string) => void
  itens: readonly Aba[]
  arte?: ReactNode
}) {
  const [estreita, setEstreita] = useState(() => window.matchMedia("(max-width: 900px)").matches)
  const [foco, setFoco] = useState<number | null>(null)
  useEffect(() => {
    const largura = window.matchMedia("(max-width: 900px)")
    const atualizar = () => setEstreita(largura.matches)
    largura.addEventListener("change", atualizar)
    return () => largura.removeEventListener("change", atualizar)
  }, [])
  const coluna = vertical && !estreita
  const botoes = useRef<(HTMLButtonElement | null)[]>([])
  const tablistRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (coluna) return
    const lista = tablistRef.current
    if (!lista || lista.scrollWidth <= lista.clientWidth) return
    const indiceAtivo = itens.findIndex((item) => item.nome === ativa)
    const botao = indiceAtivo >= 0 ? botoes.current[indiceAtivo] : null
    if (!botao) return
    const esquerda = botao.offsetLeft - 8
    const direita = botao.offsetLeft + botao.offsetWidth + 8
    if (esquerda < lista.scrollLeft) {
      lista.scrollTo({ left: Math.max(0, esquerda), behavior: "smooth" })
    } else if (direita > lista.scrollLeft + lista.clientWidth) {
      lista.scrollTo({ left: direita - lista.clientWidth, behavior: "smooth" })
    }
  }, [ativa, coluna, itens])
  function mover(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let proximo: number
    switch (event.key) {
      case "Home":
        proximo = 0
        break
      case "End":
        proximo = itens.length - 1
        break
      case coluna ? "ArrowDown" : "ArrowRight":
        proximo = (index + 1) % itens.length
        break
      case coluna ? "ArrowUp" : "ArrowLeft":
        proximo = (index + itens.length - 1) % itens.length
        break
      default:
        return
    }
    event.preventDefault()
    botoes.current[proximo]?.focus()
  }
  return (
    <nav
      className={classe}
      aria-label={nome}
    >
      {arte}
      <div
        ref={tablistRef}
        role="tablist"
        aria-label={nome}
        aria-orientation={coluna ? "vertical" : "horizontal"}
        className="lista-abas"
        onBlur={(evento) => {
          if (!evento.currentTarget.contains(evento.relatedTarget)) setFoco(null)
        }}
      >
        {itens.map(({ nome: titulo, icon, meta }, i) => (
          <button
            type="button"
            role="tab"
            key={titulo}
            id={`${id}-aba-${i}`}
            aria-controls={`${id}-painel`}
            aria-selected={ativa === titulo}
            tabIndex={(foco === null ? ativa === titulo : foco === i) ? 0 : -1}
            onFocus={() => setFoco(i)}
            ref={(e) => {
              botoes.current[i] = e
            }}
            className={ativa === titulo ? "active" : ""}
            onKeyDown={(e) => mover(e, i)}
            onClick={() => mudar(titulo)}
          >
            <span
              className={vertical ? "nav-number" : "tab-index"}
              aria-hidden
            >
              {i + 1}
            </span>
            <span className={vertical ? "nav-icon" : "tab-icon"}>
              <Icon name={icon} />
            </span>
            <span>
              <strong>{titulo}</strong>
              <small>{meta}</small>
            </span>
          </button>
        ))}
      </div>
    </nav>
  )
}

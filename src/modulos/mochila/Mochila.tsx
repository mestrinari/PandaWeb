import { useState, type ReactNode } from "react"
import { Abas, useFocoDoModulo } from "../../compartilhado/ui"
import AnotacaoTab from "./abas/AnotacaoTab"
import ExerciciosTab from "./abas/ExerciciosTab"
import PlanoEstudoTab from "./abas/PlanoEstudoTab"
import TeoriaTab from "./abas/TeoriaTab"
import TreinoTab from "./abas/TreinoTab"
import ContaEstudo from "./integracao/ContaEstudo"
import { Cabecalho, Hero, type SlotsMochila } from "./MochilaLayout"
import {
  abasPadrao, listarAbas, selecionar, textosPadrao,
  type ItemMochila, type PreferenciasMochila,
} from "./mochilaConfig"
import { useAcoesMochila, type ContextoMochila } from "./useAcoesMochila"
import "./mochila.css"

type RenderPainel = (ctx: ContextoMochila) => ReactNode
const padrao = new Map<string, RenderPainel>([
  ["conta", () => <ContaEstudo />],
  ["pratica", () => <ContaEstudo modo="pratica" />],
  ["historico", () => <ContaEstudo modo="historico" />],
  ["treino", ctx => <TreinoTab preset={ctx.preset} />],
  ["anotacao", () => <AnotacaoTab />],
  ["teoria", () => <TeoriaTab />],
  ["exercicios", ctx => <ExerciciosTab {...ctx.exerciciosProps} />],
  ["plano", ctx => <PlanoEstudoTab {...ctx.planoProps} />],
])

export interface MochilaProps {
  onClose: () => void
  preferencias?: PreferenciasMochila
  itens?: readonly ItemMochila[]
  paineis?: Record<string, RenderPainel>
  slots?: SlotsMochila
  abaInicial?: string
  abaAtiva?: string
  onAbaChange?: (id: string) => void
  className?: string
  idAbas?: string
  renderNavegacao?: (itens: readonly ItemMochila[], ativa: string, mudar: (id: string) => void) => ReactNode
  renderAviso?: (texto: string, fechar: () => void) => ReactNode
}

export default function Mochila({
  onClose, preferencias = {}, itens = abasPadrao, paineis = {}, slots = {},
  abaInicial, abaAtiva, onAbaChange, className = "", idAbas = "mochila-abas",
  renderNavegacao, renderAviso,
}: MochilaProps) {
  const focoRef = useFocoDoModulo()
  const [local, setLocal] = useState(() => abaInicial ?? (
    typeof window !== "undefined" && window.location.pathname.startsWith("/maestro/exercicios")
      ? "exercicios" : "treino"
  ))
  const mostrar = preferencias.mostrar ?? {}
  const textos = { ...textosPadrao, ...preferencias.textos }
  const layout = { mostrar, textos, slots }
  const personalizados = new Map(Object.entries(paineis))
  const painel = (id: string) => personalizados.get(id) ?? padrao.get(id)
  const visiveis = listarAbas(itens, preferencias).filter(item => painel(item.id))
  const ativa = selecionar(visiveis, abaAtiva ?? local)
  const render = ativa && painel(ativa.id)

  function disponivel(id: string) {
    return mostrar.painel !== false && visiveis.some(item => item.id === id) && !!painel(id)
  }

  function abrir(id: string) {
    if (!disponivel(id) || (abaAtiva !== undefined && !onAbaChange)) return false
    if (abaAtiva === undefined) setLocal(id)
    onAbaChange?.(id)
    return true
  }

  const ctx = useAcoesMochila(abrir, disponivel)
  function mudar(id: string) {
    if (abrir(id)) ctx.avisar("")
  }

  return (
    <main ref={focoRef} className={`mochila-shell ${className}`.trim()} aria-label={textos.titulo} tabIndex={-1}>
      <Cabecalho {...layout} onClose={onClose} />
      <div className="mochila-container">
        <Hero {...layout} />
        {mostrar.painel !== false && mostrar.navegacao !== false && ativa && (
          renderNavegacao ? renderNavegacao(visiveis, ativa.id, mudar) : (
            <Abas
              id={idAbas}
              nome={textos.navegacao}
              classe="mochila-abas"
              ativa={ativa.nome}
              itens={visiveis}
              mudar={nome => {
                const item = visiveis.find(aba => aba.nome === nome)
                if (item) mudar(item.id)
              }}
            />
          )
        )}
        {mostrar.avisos !== false && ctx.aviso && (
          renderAviso ? renderAviso(ctx.aviso, () => ctx.avisar("")) : (
            <p role="status" className="mochila-aviso-banner">{ctx.aviso}</p>
          )
        )}
        {slots.antesPainel}
        {mostrar.painel !== false && (
          ativa && render ? (
            <section key={ativa.id} className="mochila-tabpanel" role={mostrar.navegacao === false ? "region" : "tabpanel"} aria-label={ativa.nome}>
              {render(ctx)}
            </section>
          ) : slots.vazio === undefined ? <p role="status">{textos.vazio}</p> : slots.vazio
        )}
        {slots.rodape}
      </div>
    </main>
  )
}

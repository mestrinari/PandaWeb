import type { ReactNode } from "react"
import ContaEquipe from "../../compartilhado/ContaEquipe/ContaEquipe"
import { useSessaoSite } from "../../compartilhado/useSessaoSite"
import { Icon } from "../../compartilhado/ui"
import ForestArt from "./ForestArt"
import { textosPadrao, type PreferenciasMochila } from "./mochilaConfig"

export type SlotsMochila = Partial<Record<
  "cabecalho" | "icone" | "contaEquipe" | "acoes" | "hero" | "arte" |
  "antesPainel" | "rodape" | "vazio", ReactNode
>>

type Props = {
  mostrar: NonNullable<PreferenciasMochila["mostrar"]>
  textos: typeof textosPadrao
  slots: SlotsMochila
}

function Conta() {
  const estado = useSessaoSite()
  return <ContaEquipe estado={estado} />
}

export function Cabecalho({ mostrar: m, textos: t, slots, onClose }: Props & { onClose: () => void }) {
  if (m.cabecalho === false) return null
  if (slots.cabecalho !== undefined) return <>{slots.cabecalho}</>
  return (
    <header className="mochila-header">
      <div className="mochila-header-inner">
        {m.marca !== false && (
          <div className="mochila-brand">
            {m.icone !== false && (
              <div className="mochila-brand-icon" aria-hidden>
                {slots.icone === undefined ? <Icon name="folder" size={22} /> : slots.icone}
              </div>
            )}
            <div>
              {m.titulo !== false && <strong>{t.titulo}</strong>}
              {m.subtitulo !== false && <span>{t.subtitulo}</span>}
            </div>
          </div>
        )}
        <div className="mochila-header-actions">
          {m.voltar !== false && <button type="button" className="mochila-btn" onClick={onClose}>{t.voltar}</button>}
          {slots.acoes}
          {m.contaEquipe !== false && (slots.contaEquipe === undefined ? <Conta /> : slots.contaEquipe)}
        </div>
      </div>
    </header>
  )
}

export function Hero({ mostrar: m, textos: t, slots }: Props) {
  if (m.hero === false) return null
  if (slots.hero !== undefined) return <>{slots.hero}</>
  const copia = m.destaque !== false || m.tituloHero !== false || m.descricao !== false
  const arte = m.arte !== false && slots.arte !== null
  if (!copia && !arte) return null
  return (
    <section className="mochila-hero" style={copia && arte ? undefined : { gridTemplateColumns: "1fr" }}>
      {copia && (
        <div className="mochila-hero-copy">
          {m.destaque !== false && <span className="mochila-hero-kicker">{t.destaque}</span>}
          {m.tituloHero !== false && <h1>{t.tituloHero}</h1>}
          {m.descricao !== false && <p>{t.descricao}</p>}
        </div>
      )}
      {arte && <div className="mochila-hero-art">{slots.arte === undefined ? <ForestArt /> : slots.arte}</div>}
    </section>
  )
}

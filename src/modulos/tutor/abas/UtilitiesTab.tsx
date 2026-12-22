import {
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  Suspense,
  lazy,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"

import { framesDoTake } from "../../../audio/estudo/preset"
import type { Ajuste, Regiao } from "../../../audio/estudo/regiao"
import { TransporteEstudo } from "../../../audio/estudo/transporte"
import type { SessaoAudio, Take } from "../../../audio/sessao/SessaoAudio"
import { useEstadoAudio } from "../../../audio/sessao/useSessaoAudio"
import { BotaoTutor as B, CampoTutor as F } from "../../../compartilhado/ui"
import Metronomo from "../../../componentes/Metronomo.tsx"
import Afinador from "../../../componentes/afinador/Afinador.tsx"
import { Section } from "../Paineis"

const OndaEstudo = lazy(() => import("../../../audio/estudo/OndaEstudo"))

function fmtTempo(segundos: number): string {
  const seguro = Math.max(0, Number.isFinite(segundos) ? segundos : 0)
  const mins = Math.floor(seguro / 60)
  const secs = (seguro % 60).toFixed(1).padStart(4, "0")
  return `${String(mins).padStart(2, "0")}:${secs}`
}

function TakeUtilidades({ audio, take }: { audio: SessaoAudio; take: Take }) {
  const frames = framesDoTake(take)
  const [transporte] = useState(() => new TransporteEstudo(audio, take))
  const estado = useSyncExternalStore(transporte.assinar, transporte.ler)
  const { volume } = useEstadoAudio(audio)
  const [regiao, setRegiao] = useState<Regiao>({ inicio: 0, fim: frames })
  const [repetir, setRepetir] = useState(true)
  const [zoom, setZoom] = useState(1)
  const [cursor, setCursor] = useState(0)
  const [ondaFalhou, setOndaFalhou] = useState(false)

  const ligado = ["tocando", "contagem", "preparando"].includes(estado.fase)

  useEffect(() => transporte.destruir, [transporte])

  useEffect(() => {
    let raf = 0
    let ultima = -Infinity
    const atualizar = (t: number) => {
      if (t - ultima > 90) {
        ultima = t
        setCursor(Math.floor(transporte.frame()))
      }
      if (ligado) raf = requestAnimationFrame(atualizar)
    }
    const ouvir = transporte.assinar(() => setCursor(Math.floor(transporte.frame())))
    atualizar(performance.now())
    return () => {
      ouvir()
      cancelAnimationFrame(raf)
    }
  }, [ligado, transporte])

  function montarAjuste(novaRegiao = regiao, novoRepetir = repetir): Ajuste {
    return {
      regiao: novaRegiao,
      modo: "taxa",
      velocidade: 100,
      bpm: 96,
      compasso: "4/4",
      contagem: "0",
      repetir: novoRepetir,
      cliques: 0,
    }
  }

  function atualizarRegiao(nova: Regiao) {
    const inicio = Math.max(0, Math.min(frames - 1, Math.round(nova.inicio)))
    const fim = Math.max(inicio + 1, Math.min(frames, Math.round(nova.fim)))
    const normalizada = { inicio, fim }
    setRegiao(normalizada)
    if (ligado) {
      void transporte.tocar(montarAjuste(normalizada))
    }
  }

  function marcarInicioAqui() {
    const atual = Math.min(regiao.fim - 1, Math.max(0, Math.floor(transporte.frame())))
    atualizarRegiao({ inicio: atual, fim: regiao.fim })
  }

  function marcarFimAqui() {
    const atual = Math.max(regiao.inicio + 1, Math.min(frames, Math.floor(transporte.frame())))
    atualizarRegiao({ inicio: regiao.inicio, fim: atual })
  }

  function limparMarcacao() {
    atualizarRegiao({ inicio: 0, fim: frames })
  }

  const segundos = (frame: number) => (take.taxa > 0 ? frame / take.taxa : 0)
  const volumePct = Math.round(volume * 100)

  return (
    <Section
      title="Take ativo"
      note={`${take.nome} · ${take.taxa / 1000} kHz · ${take.canais === 1 ? "mono" : "estéreo"}`}
      className="utilidades-take"
    >
      <Suspense fallback={<p>Preparando forma de onda…</p>}>
        <OndaEstudo
          take={take}
          regiao={regiao}
          zoom={zoom}
          transporte={transporte}
          mudar={atualizarRegiao}
          buscar={(f) => transporte.buscar(f, regiao)}
          falhou={() => setOndaFalhou(true)}
        />
      </Suspense>
      {ondaFalhou && (
        <p role="status">Forma de onda indisponível. Use a posição e os marcadores.</p>
      )}

      <div className="utilidades-controles">
        <B
          primary
          onClick={() => void transporte.tocar(montarAjuste())}
          disabled={ligado}
        >
          Tocar
        </B>
        <B
          onClick={transporte.pausar}
          disabled={!ligado}
        >
          Pausar
        </B>
        <B
          icon="stop"
          onClick={transporte.parar}
        >
          Parar
        </B>

        <F label="Posição no take">
          <input
            type="range"
            aria-label="Posição no take"
            min={regiao.inicio}
            max={Math.max(regiao.inicio, regiao.fim - 1)}
            step={1}
            aria-valuetext={`${segundos(cursor).toFixed(1)} segundos`}
            value={Math.min(
              Math.max(regiao.inicio, regiao.fim - 1),
              Math.max(regiao.inicio, cursor),
            )}
            onChange={(e) => transporte.buscar(e.currentTarget.valueAsNumber, regiao)}
          />
        </F>

        <time className="utilidades-tempo">
          {fmtTempo(segundos(cursor))} / {fmtTempo(take.duracao)}
        </time>

        <F label={`Zoom (${zoom}×)`}>
          <input
            type="range"
            aria-label="Zoom do take"
            min={1}
            max={320}
            value={zoom}
            onChange={(e) => setZoom(e.currentTarget.valueAsNumber)}
          />
        </F>

        <F label={`Volume do take (${volumePct}%)`}>
          <input
            type="range"
            aria-label="Volume do take"
            min={0}
            max={100}
            step={1}
            aria-valuetext={`${volumePct}%`}
            value={volumePct}
            onChange={(e) => audio.definirVolume(e.currentTarget.valueAsNumber / 100)}
          />
        </F>
      </div>

      <div className="utilidades-marcacao">
        <B onClick={marcarInicioAqui}>Marcar início aqui</B>
        <B onClick={marcarFimAqui}>Marcar fim aqui</B>
        <B
          onClick={limparMarcacao}
          disabled={regiao.inicio === 0 && regiao.fim === frames}
        >
          Limpar marcação
        </B>
        <label className="check-line">
          <input
            type="checkbox"
            checked={repetir}
            onChange={(e) => {
              const prox = e.currentTarget.checked
              setRepetir(prox)
              if (ligado) void transporte.tocar(montarAjuste(regiao, prox))
            }}
          />
          Repetir marcação
        </label>
        <span className="utilidades-resumo-regiao">
          Marcação: {segundos(regiao.inicio).toFixed(2)} s – {segundos(regiao.fim).toFixed(2)} s
        </span>
      </div>
      {estado.mensagem && <p role="status">{estado.mensagem}</p>}
    </Section>
  )
}

type TamanhoCard = {
  largura: number | "100%" | null
  altura: number | null
}

function CardUtilidade({
  titulo,
  subtitulo,
  children,
}: {
  titulo: string
  subtitulo: string
  children: ReactNode
}) {
  const [aberto, setAberto] = useState(true)
  const [tamanho, setTamanho] = useState<TamanhoCard>({ largura: null, altura: null })
  const cardRef = useRef<HTMLElement>(null)
  const corpoId = useId()
  const limparArrasteRef = useRef<(() => void) | null>(null)

  useEffect(() => () => limparArrasteRef.current?.(), [])

  function iniciarRedimensionamento(e: ReactPointerEvent<HTMLButtonElement>) {
    e.preventDefault()
    const card = cardRef.current
    if (!card) return
    limparArrasteRef.current?.()

    const rect = card.getBoundingClientRect()
    const startX = e.clientX
    const startY = e.clientY
    const larguraInicial =
      rect.width || (typeof tamanho.largura === "number" ? tamanho.largura : 460)
    const alturaInicial = rect.height || (tamanho.altura ?? 420)

    const mover = (ev: PointerEvent) => {
      const novaLargura = Math.max(280, Math.round(larguraInicial + (ev.clientX - startX)))
      const novaAltura = Math.max(240, Math.round(alturaInicial + (ev.clientY - startY)))
      setTamanho({ largura: novaLargura, altura: aberto ? novaAltura : null })
    }

    const encerrar = () => {
      window.removeEventListener("pointermove", mover)
      window.removeEventListener("pointerup", encerrar)
      window.removeEventListener("pointercancel", encerrar)
      limparArrasteRef.current = null
    }

    window.addEventListener("pointermove", mover)
    window.addEventListener("pointerup", encerrar)
    window.addEventListener("pointercancel", encerrar)
    limparArrasteRef.current = encerrar
  }

  const estiloCard: Record<string, string | number | undefined> = {}
  if (tamanho.largura !== null) {
    estiloCard.width =
      typeof tamanho.largura === "number" ? `${tamanho.largura}px` : tamanho.largura
    estiloCard.flex = tamanho.largura === "100%" ? "1 1 100%" : "0 0 auto"
  }
  if (aberto && tamanho.altura !== null) {
    estiloCard.height = `${tamanho.altura}px`
  }

  return (
    <article
      ref={cardRef}
      className={`utilidade-card ${aberto ? "aberto" : "recolhido"}`}
      style={estiloCard}
    >
      <header className="utilidade-card-header">
        <div>
          <h3>{titulo}</h3>
          <p>{subtitulo}</p>
        </div>
        <div className="utilidade-card-acoes">
          <div
            className="utilidade-tamanho-grupo"
            role="group"
            aria-label={`Tamanho de ${titulo}`}
          >
            <button
              type="button"
              className={tamanho.largura === 360 ? "ativo" : ""}
              onClick={() => setTamanho((prev) => ({ ...prev, largura: 360 }))}
              title="Largura compacta (360px)"
            >
              P
            </button>
            <button
              type="button"
              className={tamanho.largura === 540 ? "ativo" : ""}
              onClick={() => setTamanho((prev) => ({ ...prev, largura: 540 }))}
              title="Largura média (540px)"
            >
              M
            </button>
            <button
              type="button"
              className={tamanho.largura === "100%" ? "ativo" : ""}
              onClick={() => setTamanho((prev) => ({ ...prev, largura: "100%" }))}
              title="Largura total"
            >
              G
            </button>
            <button
              type="button"
              className={tamanho.largura === null && tamanho.altura === null ? "ativo" : ""}
              onClick={() => setTamanho({ largura: null, altura: null })}
              title="Tamanho automático"
            >
              Auto
            </button>
          </div>
          <button
            type="button"
            className="t-btn"
            aria-expanded={aberto}
            aria-controls={corpoId}
            onClick={() => setAberto((v) => !v)}
          >
            {aberto ? "Recolher" : "Expandir"}
          </button>
        </div>
      </header>
      <div
        id={corpoId}
        className="utilidade-card-body"
        hidden={!aberto}
      >
        {children}
      </div>
      {aberto && (
        <button
          type="button"
          className="utilidade-resize-handle"
          aria-label={`Redimensionar ${titulo}`}
          title="Arraste para redimensionar"
          onPointerDown={iniciarRedimensionamento}
        />
      )}
    </article>
  )
}

export default function UtilitiesTab({ audio, take }: { audio?: SessaoAudio; take?: Take | null }) {
  return (
    <div className="tab-stack">
      {audio && take ? (
        <TakeUtilidades
          key={take.id}
          audio={audio}
          take={take}
        />
      ) : (
        <Section
          title="Take ativo"
          note="Importe ou grave um take no cabeçalho para usar play, zoom, marcação e volume."
        >
          <p className="utilidades-vazio">
            Nenhum take carregado no momento. O metrônomo e o afinador abaixo funcionam de forma
            independente.
          </p>
        </Section>
      )}

      <div className="utilidades-cards">
        <CardUtilidade
          titulo="Metrônomo"
          subtitulo="BPM, subdivisões e sons por tempo"
        >
          <Metronomo />
        </CardUtilidade>
        <CardUtilidade
          titulo="Afinador cromático"
          subtitulo="Microfone ao vivo, cents e acordes"
        >
          <Afinador />
        </CardUtilidade>
      </div>
    </div>
  )
}

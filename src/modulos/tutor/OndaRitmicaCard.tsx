import {
  type MouseEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react"

import type { RitmoResultado } from "../../api/musica/contrato"
import type { TransporteEstudo } from "../../audio/estudo/transporte"
import type { SessaoAudio, Take } from "../../audio/sessao/SessaoAudio"
import { CampoTutor as F } from "../../compartilhado/ui"
import { Section } from "./Paineis"

export type MarcacaoRitmica = {
  tempo: number
  tipo: "forte" | "fraco"
}

const TOLERANCIA_DOWNBEAT_S = 0.04
const PASSOS_TEMPO = [0.25, 0.5, 1, 2, 5, 10, 15, 30, 60]

function beatsPorCompasso(compasso: RitmoResultado["compasso"]): number {
  if (compasso === "3/4") return 3
  if (compasso === "6/8") return 6
  return 4
}

export function classificarMarcacoesRitmicas(
  ritmo: RitmoResultado,
  duracao: number,
): { origem: "real" | "estimada"; marcacoes: MarcacaoRitmica[] } {
  const limite = duracao > 0 ? duracao : ritmo.duracao
  const dentro = (t: number) => Number.isFinite(t) && t >= 0 && (limite <= 0 || t <= limite + 0.001)

  const beats = (ritmo.beats ?? []).filter(dentro)
  const downbeats = (ritmo.downbeats ?? []).filter(dentro)

  if (beats.length > 0 || downbeats.length > 0) {
    if (downbeats.length > 0) {
      const fortes: MarcacaoRitmica[] = downbeats.map((tempo) => ({ tempo, tipo: "forte" }))
      const fracos: MarcacaoRitmica[] = beats
        .filter((b) => !downbeats.some((d) => Math.abs(b - d) <= TOLERANCIA_DOWNBEAT_S))
        .map((tempo) => ({ tempo, tipo: "fraco" }))

      return {
        origem: "real",
        marcacoes: [...fortes, ...fracos].sort((a, b) => a.tempo - b.tempo),
      }
    }

    const porCompasso = beatsPorCompasso(ritmo.compasso)
    return {
      origem: "real",
      marcacoes: beats
        .slice()
        .sort((a, b) => a - b)
        .map((tempo, idx) => ({
          tempo,
          tipo: idx % porCompasso === 0 ? "forte" : "fraco",
        })),
    }
  }

  const porCompasso = beatsPorCompasso(ritmo.compasso)
  const marcacoes: MarcacaoRitmica[] = []

  if (ritmo.trechos.length > 0) {
    let indiceGlobal = 0
    for (const trecho of ritmo.trechos) {
      const bpm = trecho.bpm > 0 ? trecho.bpm : ritmo.bpm
      if (bpm <= 0 || trecho.fim <= trecho.inicio) continue
      const passo = 60 / bpm
      for (let t = trecho.inicio; t <= trecho.fim + 0.0001; t += passo) {
        if (limite > 0 && t > limite + 0.001) break
        marcacoes.push({
          tempo: Number(t.toFixed(4)),
          tipo: indiceGlobal % porCompasso === 0 ? "forte" : "fraco",
        })
        indiceGlobal++
      }
    }
    return { origem: "estimada", marcacoes }
  }

  if (ritmo.bpm > 0 && limite > 0) {
    const passo = 60 / ritmo.bpm
    let idx = 0
    for (let t = 0; t <= limite + 0.0001; t += passo) {
      marcacoes.push({
        tempo: Number(t.toFixed(4)),
        tipo: idx % porCompasso === 0 ? "forte" : "fraco",
      })
      idx++
    }
  }

  return { origem: "estimada", marcacoes }
}

function construirCaminhoOnda(
  picos: Float32Array<ArrayBuffer>[],
  largura: number,
  alturaOnda: number,
): string {
  const meioY = alturaOnda / 2
  if (!picos.length || !picos[0].length) {
    return `M 0 ${meioY} L ${largura} ${meioY}`
  }

  const totalPares = Math.floor(picos[0].length / 2)
  if (totalPares <= 0) {
    return `M 0 ${meioY} L ${largura} ${meioY}`
  }

  const colunas = Math.min(totalPares, Math.max(400, Math.round(largura / 1.5)))
  const sup: string[] = []
  const inf: string[] = []
  const escala = meioY * 0.86

  for (let i = 0; i < colunas; i++) {
    const ini = Math.floor((i * totalPares) / colunas)
    const fim = Math.max(ini + 1, Math.floor(((i + 1) * totalPares) / colunas))
    let max = 0
    let min = 0
    for (const canal of picos) {
      for (let j = ini; j < fim && 2 * j + 1 < canal.length; j++) {
        max = Math.max(max, canal[2 * j])
        min = Math.min(min, canal[2 * j + 1])
      }
    }
    const x = ((i / Math.max(1, colunas - 1)) * largura).toFixed(2)
    const ySup = (meioY - Math.min(1, max) * escala).toFixed(2)
    const yInf = (meioY - Math.max(-1, min) * escala).toFixed(2)
    sup.push(`${i === 0 ? "M" : "L"} ${x} ${ySup}`)
    inf.unshift(`L ${x} ${yInf}`)
  }

  return `${sup.join(" ")} ${inf.join(" ")} Z`
}

function fmtTempo(segundos: number, comDecimos = false): string {
  const seguro = Math.max(0, Number.isFinite(segundos) ? segundos : 0)
  const mins = Math.floor(seguro / 60)
  if (comDecimos) {
    const secs = (seguro % 60).toFixed(1).padStart(4, "0")
    return `${String(mins).padStart(2, "0")}:${secs}`
  }
  const secs = Math.floor(seguro % 60)
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
}

export default function OndaRitmicaCard({
  take,
  ritmo,
  audio,
  transporteEstudo,
}: {
  take: Take
  ritmo: RitmoResultado
  audio?: SessaoAudio
  transporteEstudo?: TransporteEstudo | null
}) {
  const [zoom, setZoom] = useState(1)
  const [larguraBase, setLarguraBase] = useState(900)
  const scrollRef = useRef<HTMLDivElement>(null)
  const playheadRef = useRef<SVGLineElement>(null)
  const topoPlayheadRef = useRef<SVGPolygonElement>(null)
  const progressoRef = useRef<SVGRectElement>(null)
  const tempoRef = useRef<HTMLTimeElement>(null)
  const zoomAnteriorRef = useRef(zoom)

  const duracao = take.duracao > 0 ? take.duracao : ritmo.duracao
  const alturaOnda = 116
  const alturaTotal = 136

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const atualizar = () => {
      if (el.clientWidth > 0) setLarguraBase(el.clientWidth)
    }
    atualizar()
    if (typeof ResizeObserver === "undefined") return
    const obs = new ResizeObserver(atualizar)
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  const largura = Math.max(320, Math.round(larguraBase * zoom))

  const { origem, marcacoes } = useMemo(
    () => classificarMarcacoesRitmicas(ritmo, duracao),
    [ritmo, duracao],
  )

  const caminhoOnda = useMemo(
    () => construirCaminhoOnda(take.picos, largura, alturaOnda),
    [take.picos, largura],
  )

  const totalFortes = marcacoes.filter((m) => m.tipo === "forte").length
  const totalFracos = marcacoes.length - totalFortes

  const { passoTempo, marcasTempo } = useMemo(() => {
    if (duracao <= 0) return { passoTempo: 1, marcasTempo: [] as number[] }
    const pxPorSeg = largura / duracao
    const passo = PASSOS_TEMPO.find((p) => p * pxPorSeg >= 85) ?? 60
    const lista: number[] = []
    for (let t = 0; t <= duracao + 0.0001; t += passo) {
      lista.push(Number(t.toFixed(3)))
    }
    return { passoTempo: passo, marcasTempo: lista }
  }, [duracao, largura])

  const lerTempoAtual = useCallback((): { segundos: number; tocando: boolean } => {
    if (transporteEstudo) {
      const faseEstudo = transporteEstudo.ler().fase
      const tocandoEstudo = ["tocando", "contagem", "preparando"].includes(faseEstudo)
      if (tocandoEstudo || !audio?.estadoAtual().tocando) {
        const seg = take.taxa > 0 ? transporteEstudo.frame() / take.taxa : 0
        return { segundos: Math.max(0, Math.min(duracao, seg)), tocando: tocandoEstudo }
      }
    }
    if (audio) {
      return {
        segundos: Math.max(0, Math.min(duracao, audio.posicao())),
        tocando: audio.estadoAtual().tocando,
      }
    }
    return { segundos: 0, tocando: false }
  }, [audio, duracao, take.taxa, transporteEstudo])

  const aplicarPosicaoDom = useCallback(
    (segundos: number, autoScroll: boolean) => {
      const x = duracao > 0 ? Math.min(largura, Math.max(0, (segundos / duracao) * largura)) : 0
      const xStr = x.toFixed(2)
      if (playheadRef.current) {
        playheadRef.current.setAttribute("x1", xStr)
        playheadRef.current.setAttribute("x2", xStr)
      }
      if (topoPlayheadRef.current) {
        topoPlayheadRef.current.setAttribute(
          "points",
          `${(x - 4).toFixed(2)},0 ${(x + 4).toFixed(2)},0 ${xStr},6`,
        )
      }
      if (progressoRef.current) {
        progressoRef.current.setAttribute("width", xStr)
      }
      if (tempoRef.current) {
        tempoRef.current.textContent = `${fmtTempo(segundos, true)} / ${fmtTempo(duracao, true)}`
      }
      if (autoScroll && zoom > 1 && scrollRef.current) {
        const cont = scrollRef.current
        const visivelIni = cont.scrollLeft
        const visivelFim = visivelIni + cont.clientWidth
        if (cont.clientWidth > 0 && (x < visivelIni + 24 || x > visivelFim - 48)) {
          cont.scrollLeft = Math.max(0, x - cont.clientWidth * 0.25)
        }
      }
    },
    [duracao, largura, zoom],
  )

  useLayoutEffect(() => {
    const { segundos, tocando } = lerTempoAtual()
    const cont = scrollRef.current
    if (cont && zoomAnteriorRef.current !== zoom && cont.clientWidth > 0) {
      const zoomAnt = zoomAnteriorRef.current
      const centroAnt = cont.scrollLeft + cont.clientWidth / 2
      const fracao =
        tocando && duracao > 0 ? segundos / duracao : centroAnt / Math.max(1, larguraBase * zoomAnt)
      cont.scrollLeft = Math.max(0, fracao * largura - cont.clientWidth / 2)
    }
    zoomAnteriorRef.current = zoom
    aplicarPosicaoDom(segundos, false)
  }, [aplicarPosicaoDom, duracao, largura, larguraBase, lerTempoAtual, zoom])

  useEffect(() => {
    let raf = 0
    const sincronizar = () => {
      cancelAnimationFrame(raf)
      const loop = () => {
        const { segundos, tocando } = lerTempoAtual()
        aplicarPosicaoDom(segundos, tocando)
        if (tocando) {
          raf = requestAnimationFrame(loop)
        }
      }
      loop()
    }

    sincronizar()
    const unsubEstudo = transporteEstudo?.assinar(sincronizar)
    const unsubAudio = audio?.assinar(sincronizar)

    return () => {
      cancelAnimationFrame(raf)
      unsubEstudo?.()
      unsubAudio?.()
    }
  }, [aplicarPosicaoDom, audio, lerTempoAtual, transporteEstudo])

  function buscarNoClique(e: MouseEvent<SVGSVGElement>) {
    if (duracao <= 0) return
    const rect = e.currentTarget.getBoundingClientRect()
    if (rect.width <= 0) return
    const fracao = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width))
    const segundos = fracao * duracao

    if (transporteEstudo) {
      const regiao = transporteEstudo.ler().ativo?.regiao ?? {
        inicio: 0,
        fim: Math.max(1, Math.round(duracao * take.taxa)),
      }
      transporteEstudo.buscar(Math.round(segundos * take.taxa), regiao)
    } else if (audio) {
      audio.buscar(segundos)
    }
    aplicarPosicaoDom(segundos, false)
  }

  return (
    <Section
      title="Onda com marcação rítmica"
      note={
        origem === "real"
          ? `${ritmo.bpm} BPM · ${ritmo.compasso} · marcações reais do analisador · clique na onda para navegar`
          : `${ritmo.bpm} BPM · ${ritmo.compasso} · grade estimada pelo BPM detectado · clique na onda para navegar`
      }
    >
      <div className="onda-ritmica-barra">
        <div className="onda-ritmica-legenda">
          <span>
            <i
              className="onda-ritmica-amostra forte"
              aria-hidden="true"
            />{" "}
            Tempo forte ({totalFortes})
          </span>
          <span>
            <i
              className="onda-ritmica-amostra fraco"
              aria-hidden="true"
            />{" "}
            Tempo fraco ({totalFracos})
          </span>
          <time
            className="onda-ritmica-tempo"
            ref={tempoRef}
          >
            {fmtTempo(0, true)} / {fmtTempo(duracao, true)}
          </time>
        </div>
        <F label={`Zoom (${zoom}×)`}>
          <input
            type="range"
            min={1}
            max={20}
            step={1}
            aria-label="Zoom da onda rítmica"
            value={zoom}
            onChange={(e) => setZoom(e.currentTarget.valueAsNumber)}
          />
        </F>
      </div>
      <div
        className="onda-ritmica-scroll"
        ref={scrollRef}
      >
        <svg
          className="onda-ritmica-svg"
          width={largura}
          height={alturaTotal}
          viewBox={`0 0 ${largura} ${alturaTotal}`}
          onClick={buscarNoClique}
          role="img"
          aria-label={`Forma de onda com ${totalFortes} tempos fortes e ${totalFracos} tempos fracos`}
        >
          <rect
            ref={progressoRef}
            x={0}
            y={0}
            width={0}
            height={alturaOnda}
            fill="var(--wave-progress)"
            fillOpacity={0.12}
          />
          <line
            x1={0}
            y1={alturaOnda / 2}
            x2={largura}
            y2={alturaOnda / 2}
            stroke="var(--line)"
            strokeWidth={0.75}
          />
          <path
            d={caminhoOnda}
            fill="var(--wave)"
            fillOpacity={0.42}
            stroke="var(--wave-progress)"
            strokeWidth={0.75}
          />
          {duracao > 0 &&
            marcacoes.map((m, idx) => {
              const x = Math.min(largura, Math.max(0, (m.tempo / duracao) * largura))
              const forte = m.tipo === "forte"
              return (
                <line
                  key={`${m.tipo}-${m.tempo}-${idx}`}
                  x1={x}
                  y1={4}
                  x2={x}
                  y2={alturaOnda - 2}
                  stroke={forte ? "var(--red)" : "var(--text)"}
                  strokeWidth={forte ? 1.15 : 0.75}
                  strokeOpacity={forte ? 0.9 : 0.65}
                  vectorEffect="non-scaling-stroke"
                  data-tipo={m.tipo}
                  className={forte ? "marcacao-forte" : "marcacao-fraca"}
                />
              )
            })}
          <line
            ref={playheadRef}
            data-playhead="true"
            x1={0}
            y1={0}
            x2={0}
            y2={alturaOnda}
            stroke="var(--amber)"
            strokeWidth={1.8}
          />
          <polygon
            ref={topoPlayheadRef}
            points="-4,0 4,0 0,6"
            fill="var(--amber)"
          />
          <line
            x1={0}
            y1={alturaOnda}
            x2={largura}
            y2={alturaOnda}
            stroke="var(--line)"
            strokeWidth={1}
          />
          {marcasTempo.map((t) => {
            const x = Math.min(largura - 36, Math.max(2, (t / duracao) * largura))
            return (
              <text
                key={t}
                x={x}
                y={alturaTotal - 4}
                fill="var(--muted)"
                fontSize="10"
              >
                {fmtTempo(t, passoTempo < 1)}
              </text>
            )
          })}
        </svg>
      </div>
    </Section>
  )
}

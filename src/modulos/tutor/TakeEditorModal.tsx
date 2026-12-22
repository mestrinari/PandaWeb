import { useEffect, useRef, useState } from "react"
import { useTheme } from "styled-components"

import { exportarWavMusical } from "../../audio/navegador/wav-musical"
import type { SessaoAudio, Take } from "../../audio/sessao/SessaoAudio"
import { Dialogo } from "../../compartilhado/Dialogo"
import { BotaoTutor as B, CampoTutor as F } from "../../compartilhado/ui"
import type { ResultadosMusica } from "./useAnaliseMusical"

type EdicaoTake = {
  inicio: number
  fim: number
  fadeIn: number
  fadeOut: number
  ganhoDb: number
  highpassHz: number
  gravesDb: number
  mediosDb: number
  agudosDb: number
  normalizar: boolean
}

function dbParaGanho(db: number) {
  return Math.pow(10, db / 20)
}

function fmtSeg(s: number) {
  const m = Math.floor(s / 60)
  const seg = (s % 60).toFixed(1).padStart(4, "0")
  return `${String(m).padStart(2, "0")}:${seg}`
}

export default function TakeEditorModal({
  audio,
  take,
  analises,
  onClose,
}: {
  audio: SessaoAudio
  take: Take
  analises?: ResultadosMusica
  onClose: () => void
}) {
  const tema = useTheme()
  const inicial: EdicaoTake = {
    inicio: 0,
    fim: Number(take.duracao.toFixed(2)),
    fadeIn: 0,
    fadeOut: 0,
    ganhoDb: 0,
    highpassHz: 0,
    gravesDb: 0,
    mediosDb: 0,
    agudosDb: 0,
    normalizar: false,
  }

  const [edicao, setEdicao] = useState<EdicaoTake>(inicial)
  const [historico, setHistorico] = useState<EdicaoTake[]>([])
  const [futuro, setFuturo] = useState<EdicaoTake[]>([])
  const [tocando, setTocando] = useState(false)
  const [picoDb, setPicoDb] = useState<number | null>(null)
  const [processando, setProcessando] = useState(false)
  const [mensagem, setMensagem] = useState("")
  const [zoom, setZoom] = useState(1)
  const [modoClique, setModoClique] = useState<"auto" | "inicio" | "fim">("auto")
  const [tempoAtual, setTempoAtual] = useState(0)
  const [mostrarHoverAcorde, setMostrarHoverAcorde] = useState(true)
  const [hoverInfo, setHoverInfo] = useState<{
    xPct: number
    tempo: number
    acorde: string
    chordino: string
  } | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const playStartOffsetRef = useRef(0)
  const playBaseCtxTimeRef = useRef(0)

  const ctxRef = useRef<AudioContext | null>(null)
  const fonteRef = useRef<AudioBufferSourceNode | null>(null)
  const ganhoRef = useRef<GainNode | null>(null)
  const hpfRef = useRef<BiquadFilterNode | null>(null)
  const lowRef = useRef<BiquadFilterNode | null>(null)
  const midRef = useRef<BiquadFilterNode | null>(null)
  const highRef = useRef<BiquadFilterNode | null>(null)

  useEffect(() => {
    return () => {
      pararPreview()
      if (ctxRef.current && ctxRef.current.state !== "closed") {
        void ctxRef.current.close().catch(() => {})
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (ganhoRef.current) ganhoRef.current.gain.value = dbParaGanho(edicao.ganhoDb)
    if (hpfRef.current) {
      hpfRef.current.frequency.value = edicao.highpassHz > 0 ? edicao.highpassHz : 10
    }
    if (lowRef.current) lowRef.current.gain.value = edicao.gravesDb
    if (midRef.current) midRef.current.gain.value = edicao.mediosDb
    if (highRef.current) highRef.current.gain.value = edicao.agudosDb
  }, [edicao])

  useEffect(() => {
    if (!tocando) return
    let raf = 0
    const tick = () => {
      const ctx = ctxRef.current
      if (ctx) {
        const decorrido = Math.max(0, ctx.currentTime - playBaseCtxTimeRef.current)
        setTempoAtual(Math.min(edicao.fim, playStartOffsetRef.current + decorrido))
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [tocando, edicao.fim])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const largura = Math.max(600, Math.round(760 * zoom))
    const altura = 110
    canvas.width = largura
    canvas.height = altura
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    ctx.fillStyle = tema.painel
    ctx.fillRect(0, 0, largura, altura)

    const picos = take.picos[0]
    const dur = Math.max(0.01, take.duracao)
    const xIni = (edicao.inicio / dur) * largura
    const xFim = (edicao.fim / dur) * largura

    ctx.fillStyle = tema.regiao
    ctx.fillRect(xIni, 0, Math.max(1, xFim - xIni), altura)

    if (picos && picos.length >= 2) {
      const totalPontos = picos.length / 2
      const meio = altura / 2
      ctx.fillStyle = tema.onda
      for (let x = 0; x < largura; x++) {
        const idx = Math.min(totalPontos - 1, Math.floor((x / largura) * totalPontos))
        const max = picos[2 * idx]
        const min = picos[2 * idx + 1]
        const yTop = meio - max * (meio - 6)
        const yBot = meio - min * (meio - 6)
        ctx.fillRect(x, yTop, 1, Math.max(1, yBot - yTop))
      }
    }

    if (analises?.structure?.secoes.length) {
      ctx.strokeStyle = tema.borda
      ctx.lineWidth = 1
      for (const sec of analises.structure.secoes) {
        const xs = (sec.inicio / dur) * largura
        ctx.beginPath()
        ctx.moveTo(xs, 0)
        ctx.lineTo(xs, altura)
        ctx.stroke()
      }
    }

    ctx.strokeStyle = tema.sucesso
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(xIni, 0)
    ctx.lineTo(xIni, altura)
    ctx.stroke()

    ctx.strokeStyle = tema.erro
    ctx.beginPath()
    ctx.moveTo(xFim, 0)
    ctx.lineTo(xFim, altura)
    ctx.stroke()

    const xPlay = (Math.max(0, Math.min(dur, tempoAtual)) / dur) * largura
    ctx.strokeStyle = tema.forte
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(xPlay, 0)
    ctx.lineTo(xPlay, altura)
    ctx.stroke()
  }, [take, edicao.inicio, edicao.fim, tempoAtual, zoom, analises, tema])

  function acordeNoInstante(instante: number) {
    const chords = analises?.chords
    if (!chords) return { acorde: "—", chordino: "—", proximo: "—" }
    const idxSeq = chords.sequencia.findIndex((s) => instante >= s.inicio && instante < s.fim)
    const seg =
      idxSeq >= 0 ? chords.sequencia[idxSeq] : chords.sequencia[chords.sequencia.length - 1]
    const prox =
      idxSeq >= 0 && idxSeq + 1 < chords.sequencia.length
        ? chords.sequencia[idxSeq + 1].acorde
        : "—"
    const comp = chords.comparativo.find((c) => instante >= c.inicio && instante < c.fim)
    return {
      acorde: seg?.acorde ?? "—",
      chordino: comp?.chordino ?? seg?.acorde ?? "—",
      proximo: prox,
    }
  }

  function moverMouseNaOnda(e: React.MouseEvent<HTMLCanvasElement>) {
    if (!mostrarHoverAcorde || !analises?.chords) {
      if (hoverInfo) setHoverInfo(null)
      return
    }
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    if (rect.width <= 0) return
    const proporcao = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    const t = proporcao * take.duracao
    const info = acordeNoInstante(t)
    setHoverInfo({ xPct: proporcao * 100, tempo: t, acorde: info.acorde, chordino: info.chordino })
  }

  function clicarNaOnda(e: React.MouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    if (rect.width <= 0) return
    const proporcao = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    const t = Number((proporcao * take.duracao).toFixed(2))
    if (
      modoClique === "inicio" ||
      (modoClique === "auto" && Math.abs(t - edicao.inicio) <= Math.abs(t - edicao.fim))
    ) {
      alterar({ inicio: Math.max(0, Math.min(t, edicao.fim - 0.1)) })
    } else {
      alterar({ fim: Math.min(take.duracao, Math.max(t, edicao.inicio + 0.1)) })
    }
  }

  function alterar(parcial: Partial<EdicaoTake>) {
    setEdicao((prev) => {
      setHistorico((h) => [...h.slice(-19), prev])
      setFuturo([])
      return { ...prev, ...parcial }
    })
  }

  function desfazer() {
    setHistorico((h) => {
      if (!h.length) return h
      const anterior = h[h.length - 1]
      setEdicao((atual) => {
        setFuturo((f) => [atual, ...f])
        return anterior
      })
      return h.slice(0, -1)
    })
  }

  function refazer() {
    setFuturo((f) => {
      if (!f.length) return f
      const proximo = f[0]
      setEdicao((atual) => {
        setHistorico((h) => [...h, atual])
        return proximo
      })
      return f.slice(1)
    })
  }

  function obterBuffer(): AudioBuffer {
    return audio.prepararEstudo(take.id).buffer
  }

  function pararPreview() {
    if (fonteRef.current) {
      try {
        fonteRef.current.stop()
        fonteRef.current.disconnect()
      } catch {
        // já encerrado
      }
      fonteRef.current = null
    }
    setTocando(false)
  }

  async function ouvirEdicao(aPartirDe?: number) {
    pararPreview()
    const buffer = obterBuffer()
    const ini = Math.max(0, Math.min(aPartirDe ?? edicao.inicio, buffer.duration - 0.05))
    const fim = Math.max(ini + 0.05, Math.min(edicao.fim, buffer.duration))
    const ctx =
      ctxRef.current && ctxRef.current.state !== "closed" ? ctxRef.current : new AudioContext()
    ctxRef.current = ctx
    if (ctx.state === "suspended") await ctx.resume()

    playStartOffsetRef.current = ini
    playBaseCtxTimeRef.current = ctx.currentTime
    setTempoAtual(ini)

    const src = ctx.createBufferSource()
    src.buffer = buffer

    const ganho = ctx.createGain()
    ganho.gain.value = dbParaGanho(edicao.ganhoDb)
    const hpf = ctx.createBiquadFilter()
    hpf.type = "highpass"
    hpf.frequency.value = edicao.highpassHz > 0 ? edicao.highpassHz : 10
    const low = ctx.createBiquadFilter()
    low.type = "lowshelf"
    low.frequency.value = 120
    low.gain.value = edicao.gravesDb
    const mid = ctx.createBiquadFilter()
    mid.type = "peaking"
    mid.frequency.value = 1000
    mid.Q.value = 1.0
    mid.gain.value = edicao.mediosDb
    const high = ctx.createBiquadFilter()
    high.type = "highshelf"
    high.frequency.value = 6000
    high.gain.value = edicao.agudosDb

    src.connect(hpf)
    hpf.connect(low)
    low.connect(mid)
    mid.connect(high)
    high.connect(ganho)
    ganho.connect(ctx.destination)

    ganhoRef.current = ganho
    hpfRef.current = hpf
    lowRef.current = low
    midRef.current = mid
    highRef.current = high
    fonteRef.current = src

    src.onended = () => {
      if (fonteRef.current === src) {
        fonteRef.current = null
        setTocando(false)
      }
    }
    src.start(0, ini, fim - ini)
    setTocando(true)
  }

  async function renderizarEdicao(): Promise<AudioBuffer> {
    const buffer = obterBuffer()
    const ini = Math.max(0, Math.min(edicao.inicio, buffer.duration - 0.05))
    const fim = Math.max(ini + 0.05, Math.min(edicao.fim, buffer.duration))
    const dur = fim - ini
    const quadros = Math.max(1, Math.round(dur * buffer.sampleRate))

    const off = new OfflineAudioContext(buffer.numberOfChannels, quadros, buffer.sampleRate)
    const src = off.createBufferSource()
    src.buffer = buffer

    const hpf = off.createBiquadFilter()
    hpf.type = "highpass"
    hpf.frequency.value = edicao.highpassHz > 0 ? edicao.highpassHz : 10

    const low = off.createBiquadFilter()
    low.type = "lowshelf"
    low.frequency.value = 120
    low.gain.value = edicao.gravesDb

    const mid = off.createBiquadFilter()
    mid.type = "peaking"
    mid.frequency.value = 1000
    mid.Q.value = 1.0
    mid.gain.value = edicao.mediosDb

    const high = off.createBiquadFilter()
    high.type = "highshelf"
    high.frequency.value = 6000
    high.gain.value = edicao.agudosDb

    const ganho = off.createGain()
    const baseGain = dbParaGanho(edicao.ganhoDb)
    const fadeInDur = Math.min(edicao.fadeIn, dur * 0.45)
    const fadeOutDur = Math.min(edicao.fadeOut, dur * 0.45)

    if (fadeInDur > 0.005) {
      ganho.gain.setValueAtTime(0, 0)
      ganho.gain.linearRampToValueAtTime(baseGain, fadeInDur)
    } else {
      ganho.gain.setValueAtTime(baseGain, 0)
    }
    if (fadeOutDur > 0.005) {
      ganho.gain.setValueAtTime(baseGain, Math.max(fadeInDur, dur - fadeOutDur))
      ganho.gain.linearRampToValueAtTime(0, dur)
    }

    src.connect(hpf)
    hpf.connect(low)
    low.connect(mid)
    mid.connect(high)
    high.connect(ganho)
    ganho.connect(off.destination)

    src.start(0, ini, dur)
    const rendered = await off.startRendering()

    if (edicao.normalizar) {
      let maxVal = 0
      for (let ch = 0; ch < rendered.numberOfChannels; ch++) {
        const data = rendered.getChannelData(ch)
        for (let i = 0; i < data.length; i++) {
          const v = Math.abs(data[i])
          if (v > maxVal) maxVal = v
        }
      }
      if (maxVal > 0) {
        const fator = 0.95 / maxVal
        for (let ch = 0; ch < rendered.numberOfChannels; ch++) {
          const data = rendered.getChannelData(ch)
          for (let i = 0; i < data.length; i++) data[i] *= fator
        }
      }
    }
    return rendered
  }

  async function medirPico() {
    setProcessando(true)
    try {
      const buf = await renderizarEdicao()
      let maxVal = 0
      for (let ch = 0; ch < buf.numberOfChannels; ch++) {
        const data = buf.getChannelData(ch)
        for (let i = 0; i < data.length; i++) {
          const v = Math.abs(data[i])
          if (v > maxVal) maxVal = v
        }
      }
      setPicoDb(maxVal > 0 ? 20 * Math.log10(maxVal) : -96)
    } finally {
      setProcessando(false)
    }
  }

  async function aplicarNoTake() {
    setProcessando(true)
    pararPreview()
    try {
      const buf = await renderizarEdicao()
      const wav = await exportarWavMusical(buf, new AbortController().signal)
      const base = take.nome.replace(/\.[^/.]+$/, "") || "take"
      await audio.importar(new File([wav], `${base}-editado.wav`, { type: "audio/wav" }))
      onClose()
    } catch (err) {
      setMensagem(err instanceof Error ? err.message : "Erro ao aplicar edição ao take.")
    } finally {
      setProcessando(false)
    }
  }

  async function exportarWav() {
    setProcessando(true)
    try {
      const buf = await renderizarEdicao()
      const wav = await exportarWavMusical(buf, new AbortController().signal)
      const url = URL.createObjectURL(wav)
      const link = document.createElement("a")
      const base = take.nome.replace(/\.[^/.]+$/, "") || "take"
      link.href = url
      link.download = `${base}-editado.wav`
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      setMensagem("WAV editado exportado.")
    } finally {
      setProcessando(false)
    }
  }

  const duracaoCorte = Math.max(0, edicao.fim - edicao.inicio)
  const acordeAtual = acordeNoInstante(tempoAtual)

  return (
    <Dialogo
      wide
      title={`Panda · Editor do take (${take.nome})`}
      subtitle="Corte, fades, ganho e equalização de trilha única"
      onClose={onClose}
      footer={
        <>
          <span className="mixer-safe">
            {picoDb !== null
              ? `Pico ${picoDb.toFixed(1)} dBFS`
              : mensagem || `Corte: ${duracaoCorte.toFixed(2)} s`}
          </span>
          <B
            disabled={processando}
            onClick={() => void medirPico()}
          >
            Medir pico
          </B>
          <B
            disabled={processando}
            onClick={() => void exportarWav()}
          >
            Exportar WAV…
          </B>
          <B
            primary
            disabled={processando}
            onClick={() => void aplicarNoTake()}
          >
            {processando ? "Aplicando…" : "Aplicar ao take"}
          </B>
          <B onClick={onClose}>Fechar</B>
        </>
      }
    >
      <div className="mixer">
        <div className="mixer-toolbar">
          <B
            icon="play"
            primary
            disabled={processando}
            onClick={() => void ouvirEdicao()}
          >
            {tocando ? "Reiniciar prévia" : "Ouvir edição"}
          </B>
          <B
            icon="stop"
            disabled={!tocando}
            onClick={pararPreview}
          >
            Parar
          </B>
          <B
            disabled={!historico.length}
            onClick={desfazer}
          >
            Desfazer
          </B>
          <B
            disabled={!futuro.length}
            onClick={refazer}
          >
            Refazer
          </B>
          <B onClick={() => alterar(inicial)}>Resetar</B>
        </div>

        <div className="take-wave-bar">
          <div className="take-wave-controls">
            <F label={`Zoom (${zoom}x)`}>
              <div className="inline-control">
                <B onClick={() => setZoom((z) => Math.max(1, z - 1))}>−</B>
                <input
                  type="range"
                  min={1}
                  max={10}
                  step={1}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                />
                <B onClick={() => setZoom((z) => Math.min(10, z + 1))}>+</B>
              </div>
            </F>
            <F label="Clique na onda">
              <select
                value={modoClique}
                onChange={(e) => setModoClique(e.target.value as "auto" | "inicio" | "fim")}
              >
                <option value="auto">Ajustar borda mais próxima</option>
                <option value="inicio">Definir início</option>
                <option value="fim">Definir fim</option>
              </select>
            </F>
            {analises?.chords && (
              <label>
                <input
                  type="checkbox"
                  checked={mostrarHoverAcorde}
                  onChange={(e) => {
                    setMostrarHoverAcorde(e.target.checked)
                    if (!e.target.checked) setHoverInfo(null)
                  }}
                />{" "}
                Acorde no mouse
              </label>
            )}
          </div>
          <div className="take-wave-viewport">
            {hoverInfo && (
              <div
                className="take-wave-tooltip"
                style={{ left: `${Math.min(86, Math.max(4, hoverInfo.xPct))}%` }}
              >
                <strong>{hoverInfo.acorde}</strong> · {fmtSeg(hoverInfo.tempo)}
                {hoverInfo.chordino !== hoverInfo.acorde && ` (Chordino: ${hoverInfo.chordino})`}
              </div>
            )}
            <canvas
              ref={canvasRef}
              className="take-wave-canvas"
              style={{ width: `${zoom * 100}%` }}
              onClick={clicarNaOnda}
              onMouseMove={moverMouseNaOnda}
              onMouseLeave={() => setHoverInfo(null)}
              aria-label="Forma de onda do take para corte"
            />
          </div>
        </div>

        {analises?.chords && (
          <div
            className="take-chord-hero"
            aria-live="polite"
          >
            <div>
              <small>ACORDE NO PLAYER ({fmtSeg(tempoAtual)})</small>
              <strong>{acordeAtual.acorde}</strong>
              <span>Chordino: {acordeAtual.chordino}</span>
            </div>
            <div>
              <small>PRÓXIMO ACORDE</small>
              <strong>{acordeAtual.proximo}</strong>
              <span>Tonalidade: {analises.chords.tonalidade}</span>
            </div>
          </div>
        )}

        <div className="accordion-body parameter-grid">
          <F label={`Início (${edicao.inicio.toFixed(2)} s)`}>
            <input
              type="range"
              min={0}
              max={Math.max(0.1, take.duracao - 0.1)}
              step={0.05}
              value={edicao.inicio}
              onChange={(e) => {
                const v = Math.min(Number(e.target.value), edicao.fim - 0.1)
                alterar({ inicio: Math.max(0, v) })
              }}
            />
          </F>
          <F label={`Fim (${edicao.fim.toFixed(2)} s)`}>
            <input
              type="range"
              min={0.1}
              max={take.duracao}
              step={0.05}
              value={edicao.fim}
              onChange={(e) => {
                const v = Math.max(Number(e.target.value), edicao.inicio + 0.1)
                alterar({ fim: Math.min(take.duracao, v) })
              }}
            />
          </F>
          <F label={`Fade In (${edicao.fadeIn.toFixed(2)} s)`}>
            <input
              type="range"
              min={0}
              max={5}
              step={0.05}
              value={edicao.fadeIn}
              onChange={(e) => alterar({ fadeIn: Number(e.target.value) })}
            />
          </F>
          <F label={`Fade Out (${edicao.fadeOut.toFixed(2)} s)`}>
            <input
              type="range"
              min={0}
              max={5}
              step={0.05}
              value={edicao.fadeOut}
              onChange={(e) => alterar({ fadeOut: Number(e.target.value) })}
            />
          </F>
        </div>

        <div className="accordion-body parameter-grid">
          <F label={`Ganho (${edicao.ganhoDb >= 0 ? "+" : ""}${edicao.ganhoDb.toFixed(1)} dB)`}>
            <input
              type="range"
              min={-24}
              max={18}
              step={0.5}
              value={edicao.ganhoDb}
              onChange={(e) => alterar({ ganhoDb: Number(e.target.value) })}
            />
          </F>
          <F
            label={`Corte graves / HPF (${edicao.highpassHz === 0 ? "Off" : `${edicao.highpassHz} Hz`})`}
          >
            <input
              type="range"
              min={0}
              max={250}
              step={5}
              value={edicao.highpassHz}
              onChange={(e) => alterar({ highpassHz: Number(e.target.value) })}
            />
          </F>
          <F
            label={`Graves 120 Hz (${edicao.gravesDb >= 0 ? "+" : ""}${edicao.gravesDb.toFixed(1)} dB)`}
          >
            <input
              type="range"
              min={-12}
              max={12}
              step={0.5}
              value={edicao.gravesDb}
              onChange={(e) => alterar({ gravesDb: Number(e.target.value) })}
            />
          </F>
          <F
            label={`Médios 1 kHz (${edicao.mediosDb >= 0 ? "+" : ""}${edicao.mediosDb.toFixed(1)} dB)`}
          >
            <input
              type="range"
              min={-12}
              max={12}
              step={0.5}
              value={edicao.mediosDb}
              onChange={(e) => alterar({ mediosDb: Number(e.target.value) })}
            />
          </F>
          <F
            label={`Agudos 6 kHz (${edicao.agudosDb >= 0 ? "+" : ""}${edicao.agudosDb.toFixed(1)} dB)`}
          >
            <input
              type="range"
              min={-12}
              max={12}
              step={0.5}
              value={edicao.agudosDb}
              onChange={(e) => alterar({ agudosDb: Number(e.target.value) })}
            />
          </F>
          <label>
            <input
              type="checkbox"
              checked={edicao.normalizar}
              onChange={(e) => alterar({ normalizar: e.target.checked })}
            />{" "}
            Normalizar saída (0,95)
          </label>
        </div>

        {analises?.chords && analises.chords.comparativo.length > 0 && (
          <details className="t-accordion">
            <summary>
              Tabela de acordes (Chordino &amp; BTC){" "}
              <span>{analises.chords.comparativo.length} trechos · clique para posicionar</span>
            </summary>
            <div className="accordion-body">
              <table className="soft-table">
                <thead>
                  <tr>
                    <th>Trecho</th>
                    <th>Chordino</th>
                    <th>BTC</th>
                    <th>Acordo</th>
                  </tr>
                </thead>
                <tbody>
                  {analises.chords.comparativo.map((row, idx) => {
                    const ativo = tempoAtual >= row.inicio && tempoAtual < row.fim
                    return (
                      <tr
                        key={`${row.inicio}-${idx}`}
                        className={ativo ? "chord-row-active" : ""}
                        style={{ cursor: "pointer" }}
                        onClick={() => {
                          setTempoAtual(row.inicio)
                          if (tocando) void ouvirEdicao(row.inicio)
                        }}
                      >
                        <td>
                          {fmtSeg(row.inicio)}–{fmtSeg(row.fim)}
                        </td>
                        <td>{row.chordino}</td>
                        <td>{row.btc}</td>
                        <td>{row.acordoPct}%</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </details>
        )}

        <details className="t-accordion">
          <summary>
            Camadas de análise IA <span>Pronto para cortes por trecho</span>
          </summary>
          <div className="accordion-body">
            {!analises ||
            (!analises.chords &&
              !analises.structure &&
              !analises.rhythm &&
              !analises.loudness &&
              !analises.tuner) ? (
              <p>
                Nenhuma análise IA executada ainda para este take. Ao rodar Harmonia, Ritmo,
                Estrutura ou Loudness, os marcadores aparecerão aqui para corte rápido.
              </p>
            ) : (
              <div className="result-chips">
                {analises.loudness && (
                  <span>
                    Loudness: {analises.loudness.integratedLufs?.toFixed(1) ?? "—"} LUFS · Pico{" "}
                    {analises.loudness.samplePeakDbfs?.toFixed(1) ?? "—"} dBFS
                  </span>
                )}
                {analises.chords && (
                  <span>
                    Tonalidade: {analises.chords.tonalidade} ({analises.chords.acordesDistintos}{" "}
                    acordes)
                  </span>
                )}
                {analises.rhythm && (
                  <span>
                    Ritmo: {analises.rhythm.bpm} BPM ({analises.rhythm.compasso})
                  </span>
                )}
                {analises.structure?.secoes.map((sec) => (
                  <button
                    type="button"
                    key={sec.id}
                    onClick={() =>
                      alterar({ inicio: sec.inicio, fim: Math.min(take.duracao, sec.fim) })
                    }
                  >
                    Cortar {sec.rotulo} ({sec.inicio.toFixed(1)}s–{sec.fim.toFixed(1)}s)
                  </button>
                ))}
              </div>
            )}
          </div>
        </details>
      </div>
    </Dialogo>
  )
}

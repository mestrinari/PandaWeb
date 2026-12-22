import { useEffect, useRef, useState } from "react"

import { useTheme } from "styled-components"

function medirNivel(pcm: Float32Array) {
  let quadrados = 0,
    pico = 0
  for (const valor of pcm) {
    quadrados += valor * valor
    pico = Math.max(pico, Math.abs(valor))
  }
  const rms = pcm.length ? Math.sqrt(quadrados / pcm.length) : 0
  return { rms, pico, db: rms > 0 ? 20 * Math.log10(rms) : -Infinity }
}

export function Medidor({ no }: { no: AnalyserNode | null }) {
  const tema = useTheme()
  const canvas = useRef<HTMLCanvasElement>(null)
  const [db, setDb] = useState<number | null>(null)
  useEffect(() => {
    const elemento = canvas.current
    if (!elemento || !no) return
    const contexto = elemento.getContext("2d")
    const dados = new Float32Array(no.fftSize)
    const adaptar = () => {
      const area = elemento.getBoundingClientRect()
      const escala = Math.min(globalThis.devicePixelRatio || 1, 2)
      elemento.width = Math.max(1, Math.round(area.width * escala))
      elemento.height = Math.max(1, Math.round(area.height * escala))
    }
    adaptar()
    const observador = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(adaptar)
    observador?.observe(elemento)
    let quadro = 0,
      instante = -Infinity
    function desenhar(agora: number) {
      no!.getFloatTimeDomainData(dados)
      const nivel = medirNivel(dados)
      const escala = (n: number) => Math.max(0, Math.min(1, (20 * Math.log10(n) + 60) / 60))
      if (contexto) {
        const { width, height } = elemento!
        contexto.clearRect(0, 0, width, height)
        contexto.fillStyle = tema.sucesso
        contexto.fillRect(0, 0, width * escala(nivel.rms), height)
        contexto.fillStyle = nivel.pico >= 0.98 ? tema.erro : tema.alerta
        contexto.fillRect(Math.max(0, width * escala(nivel.pico) - 2), 0, 2, height)
      }
      if (agora - instante >= 240) {
        instante = agora
        setDb(Math.round(nivel.db))
      }
      quadro = requestAnimationFrame(desenhar)
    }
    quadro = requestAnimationFrame(desenhar)
    return () => {
      cancelAnimationFrame(quadro)
      observador?.disconnect()
    }
  }, [no, tema])
  return (
    <div className="audio-medidor">
      <canvas
        ref={canvas}
        aria-hidden="true"
        hidden={!no}
      />
      <span>
        Nível de entrada:{" "}
        {no && db !== null ? `${Number.isFinite(db) ? db : "−∞"} dBFS` : "sem sinal"}
      </span>
    </div>
  )
}

"use client"
import { useEffect, useRef, useState } from "react"

import "./Metronomo.css"
import { Tracker, note } from "./pitch.ts"

const empty = { hz: 0, db: -120, clarity: 0 }
export default function Afinador() {
  const [a, setA] = useState(440)
  const [signal, set] = useState(empty)
  const [error, report] = useState("")
  const [status, change] = useState("Ativar microfone")
  const cleanup = useRef<null | (() => void)>(null)
  useEffect(() => () => cleanup.current?.(), [])
  function stop() {
    cleanup.current?.()
    cleanup.current = null
    change("Ativar microfone")
    set(empty)
  }
  async function listen() {
    if (cleanup.current) {
      stop()
      return
    }
    report("")
    let ctx: AudioContext | undefined,
      stream: MediaStream | undefined,
      id = 0,
      cancelled = false
    cleanup.current = () => {
      cancelled = true
      clearInterval(id)
      stream?.getTracks().forEach((t) => t.stop())
      void ctx?.close()
    }
    change("Cancelar")
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Error("Abra em HTTPS ou localhost.")
      ctx = new AudioContext()
      await ctx.resume()
      if (cancelled) return
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 1,
        },
      })
      if (cancelled) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      stream.getAudioTracks()[0].onended = () => {
        if (!cancelled) stop()
      }
      const rate = ctx.sampleRate,
        analyser = ctx.createAnalyser()
      analyser.fftSize = rate > 50000 ? 16384 : 8192
      const filter = ctx.createBiquadFilter()
      filter.type = "highpass"
      filter.frequency.value = 22
      ctx.createMediaStreamSource(stream).connect(filter).connect(analyser)
      const buffer = new Float32Array(analyser.fftSize),
        tracker = new Tracker(buffer.length)
      id = window.setInterval(() => {
        analyser.getFloatTimeDomainData(buffer)
        set(tracker.read(buffer, rate))
      }, 35)
      change("Desligar microfone")
    } catch (e) {
      if (!cancelled) {
        stop()
        report("Confira a permissão e o dispositivo de entrada. " + String(e))
      }
    }
  }
  const n = signal.hz ? note(signal.hz, a) : null
  const aligned = n && Math.abs(n.cents) <= 2
  return (
    <section
      className="maestro tuner"
      aria-label="Afinador"
    >
      <header>
        <strong>Afinador cromático</strong>
        <label>
          Lá4{" "}
          <select
            value={a}
            onChange={(e) => setA(+e.target.value)}
          >
            {Array.from({ length: 51 }, (_, i) => (
              <option
                key={i}
                value={415 + i}
              >
                {415 + i} Hz
              </option>
            ))}
          </select>
        </label>
      </header>
      <div className="tempo">
        <b>{n?.name ?? "—"}</b>
        <div>
          {n ? signal.hz.toFixed(2) + " Hz" : "Toque uma nota isolada"}
          <br />
          {n ? (n.cents > 0 ? "+" : "") + n.cents.toFixed(1) + " cents" : "30–2.000 Hz"}
        </div>
      </div>
      <div className="scale">
        {n && (
          <i
            style={{
              left: 50 + n.cents + "%",
              background: aligned ? "var(--green)" : "var(--amber)",
            }}
          />
        )}
      </div>
      <header>
        <span>−50</span>
        <strong>
          {!n
            ? "Sem leitura"
            : aligned
              ? "Afinado"
              : n.cents < 0
                ? "Suba a afinação"
                : "Baixe a afinação"}
        </strong>
        <span>+50</span>
      </header>
      <div className="controls">
        <span>Entrada {signal.db < -99 ? "—" : Math.round(signal.db)} dBFS</span>
        <span>Clareza {Math.round(signal.clarity * 100)}%</span>
      </div>
      <footer>
        <button
          type="button"
          className="play"
          onClick={listen}
        >
          {status}
        </button>
      </footer>
      {error && <p role="alert">{error}</p>}
    </section>
  )
}

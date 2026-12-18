"use client"
import { useState, useEffect, useRef } from "react"
import "./Metronomo.css"

const sounds = ["Clique", "Grave", "Madeira", "Cowbell"]
const meters = { "2/4": 2, "3/4": 3, "4/4": 4, "6/8": 2, "9/8": 3, "12/8": 4 }
type Meter = keyof typeof meters
type Settings = {
  bpm: number
  divisions: number
  cells: number[]
  levels: number[]
}
function pattern(beats: number, d: number) {
  return Array.from({ length: beats * d }, (_, i) =>
    i === 0 ? 2 : i % d === 0 ? 1 : 0,
  )
}
class Session {
  ctx = new AudioContext({ latencyHint: "interactive" })
  node?: AudioWorkletNode
  frame = 0
  closed = false
  queue: { index: number; time: number }[] = []
  timer = 0
  async start(url: string, read: () => Settings, show: (i: number) => void) {
    const ctx = this.ctx
    await ctx.resume()
    let fallback = false
    try {
      await Promise.race([
        ctx.audioWorklet.addModule(url),
        new Promise((_, reject) => setTimeout(reject, 1800)),
      ])
      if (this.closed) return
      const node = (this.node = new AudioWorkletNode(ctx, "maestro-clock", {
        numberOfInputs: 0,
        numberOfOutputs: 1,
        outputChannelCount: [1],
      }))
      node.port.onmessage = ({ data }) => {
        if (this.closed || document.hidden) return
        if (this.queue.length >= 64) this.queue.shift()
        this.queue.push(data)
      }
      node.port.postMessage(read())
      node.connect(ctx.destination)
    } catch {
      if (this.closed) return
      fallback = true
      let next = ctx.currentTime + 0.05,
        index = 0
      const schedule = () => {
        const c = read(),
          period = 60 / c.bpm / c.divisions
        while (next < ctx.currentTime + 0.12) {
          if (next >= ctx.currentTime) {
            for (let s = 0; s < 4; s++)
              if (c.cells[index] & (1 << s)) {
                const osc = ctx.createOscillator(),
                  env = ctx.createGain()
                osc.frequency.value = [1780, 310, 860, 610][s]
                osc.type = s === 3 ? "triangle" : "sine"
                env.gain.setValueAtTime(0.23 * c.levels[s], next)
                env.gain.linearRampToValueAtTime(0, next + 0.042)
                osc.connect(env).connect(ctx.destination)
                osc.start(next)
                osc.stop(next + 0.044)
              }
            if (!document.hidden) this.queue.push({ time: next, index })
          }
          next += period
          index = (index + 1) % c.cells.length
        }
      }
      schedule()
      this.timer = window.setInterval(schedule, 25)
    }
    const draw = () => {
      if (this.closed) return
      const time = ctx.getOutputTimestamp?.().contextTime ?? ctx.currentTime
      let index = -1
      while (this.queue.length && this.queue[0].time <= time)
        index = this.queue.shift()!.index
      if (index >= 0) show(index)
      this.frame = requestAnimationFrame(draw)
    }
    draw()
    return fallback
  }
  close() {
    this.closed = true
    clearInterval(this.timer)
    cancelAnimationFrame(this.frame)
    this.node?.port.postMessage(null)
    this.node?.disconnect()
    this.node?.port.close()
    void this.ctx.close().catch(() => {})
  }
}
export default function Metronomo({
  workletUrl = `${import.meta.env.BASE_URL}maestro-clock.js`,
}: { workletUrl?: string } = {}) {
  const [meter, setMeter] = useState<Meter>("4/4")
  const [division, setDivision] = useState(2)
  const [enabled, setEnabled] = useState(true)
  const [bpm, setBpm] = useState(120)
  const [levels, setLevels] = useState([0.8, 1, 0.8, 0.7])
  const [patterns, save] = useState<Record<string, number[]>>({})
  const [active, highlight] = useState(-1)
  const [status, setStatus] = useState<"idle" | "starting" | "playing">("idle")
  const [error, report] = useState("")
  const session = useRef<Session | null>(null)
  const taps = useRef<number[]>([])
  const beats = meters[meter],
    compound = meter.endsWith("/8")
  const key = meter + "-" + division
  const cells = patterns[key] ?? pattern(beats, division)
  const d = enabled ? division : 1
  const config = {
    bpm,
    levels,
    divisions: d,
    cells: enabled ? cells : cells.filter((_, i) => i % division === 0),
  }
  const latest = useRef<Settings>(config)
  useEffect(() => {
    latest.current = config
    session.current?.node?.port.postMessage(config)
  }, [bpm, levels, patterns, meter, division, enabled])
  useEffect(
    () => () => {
      session.current?.close()
      session.current = null
    },
    [],
  )
  function stop() {
    session.current?.close()
    session.current = null
    setStatus("idle")
    highlight(-1)
  }
  async function start() {
    if (session.current) return
    report("")
    setStatus("starting")
    let current: Session | undefined
    try {
      current = new Session()
      session.current = current
      const fallback = await current.start(
        workletUrl,
        () => latest.current,
        highlight,
      )
      if (session.current === current) {
        if (fallback)
          report(
            "Modo alternativo ativo. Verifique o caminho de maestro-clock.js.",
          )
        if (current.node)
          current.node.onprocessorerror = () => {
            if (session.current === current) {
              stop()
              report("Falha no processamento do áudio.")
            }
          }
        setStatus("playing")
      }
    } catch (e) {
      if (current && session.current !== current) return
      stop()
      report(
        "Falha ao iniciar. Confira HTTPS ou localhost e o caminho do worklet. " +
          String(e),
      )
    }
  }
  async function testOutput() {
    let ctx: AudioContext | undefined
    try {
      ctx = new AudioContext()
      await ctx.resume()
      const osc = ctx.createOscillator(),
        gain = ctx.createGain(),
        now = ctx.currentTime
      osc.frequency.value = 660
      gain.gain.setValueAtTime(0, now)
      gain.gain.linearRampToValueAtTime(0.15, now + 0.03)
      gain.gain.linearRampToValueAtTime(0, now + 0.8)
      osc.connect(gain).connect(ctx.destination)
      osc.onended = () => void ctx?.close()
      osc.start(now)
      osc.stop(now + 0.81)
    } catch (e) {
      void ctx?.close()
      report(String(e))
    }
  }
  function tempo(n: number) {
    setBpm(Math.max(30, Math.min(260, Math.round(n))))
  }
  function tap() {
    const now = performance.now(),
      last = taps.current.at(-1)
    if (last !== undefined && now - last < 160) return
    if (last !== undefined && now - last > 2300) taps.current = []
    const times = (taps.current = [...taps.current, now].slice(-7))
    if (times.length < 2) return
    const gaps = times
      .slice(1)
      .map((t, i) => t - times[i])
      .sort((a, b) => a - b)
    const mid = Math.floor(gaps.length / 2)
    tempo(60000 / ((gaps[mid] + gaps[Math.floor((gaps.length - 1) / 2)]) / 2))
  }
  return (
    <section className="maestro" aria-label="Metrônomo">
      <header>
        <strong>Metrônomo</strong>
        <span>
          {meter} · {compound ? "Semínima pontuada" : "Semínima"}
        </span>
      </header>
      <div className="tempo">
        <button
          type="button"
          aria-label="Diminuir BPM"
          onClick={() => tempo(bpm - 1)}
        >
          −
        </button>
        <div>
          <b>{bpm}</b> BPM
        </div>
        <button
          type="button"
          aria-label="Aumentar BPM"
          onClick={() => tempo(bpm + 1)}
        >
          +
        </button>
      </div>
      <input
        aria-label="Andamento"
        type="range"
        min="30"
        max="260"
        value={bpm}
        onChange={(e) => tempo(+e.target.value)}
      />
      <div className="controls">
        <button type="button" onClick={tap}>
          Tap tempo
        </button>
        <label>
          Compasso{" "}
          <select
            value={meter}
            onChange={(e) => {
              stop()
              const m = e.target.value as Meter
              setMeter(m)
              setDivision(m.endsWith("/8") ? 3 : 2)
            }}
          >
            {Object.keys(meters).map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={enabled}
            onChange={() => {
              stop()
              setEnabled(!enabled)
            }}
          />{" "}
          Subdividir
        </label>
        <select
          aria-label="Divisões por pulso"
          disabled={!enabled}
          value={division}
          onChange={(e) => {
            stop()
            setDivision(+e.target.value)
          }}
        >
          {(compound
            ? ["Pulso", "Duína", "Colcheias", "4 iguais"]
            : ["Semínima", "Colcheias", "Tercina", "Semicolcheias"]
          ).map((v, i) => (
            <option key={i} value={i + 1}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <div className="roll">
        <div
          className="matrix"
          style={{
            gridTemplateColumns:
              "106px repeat(" + beats * d + ", minmax(34px,1fr))",
          }}
        >
          <small>Som / volume</small>
          {config.cells.map((_, i) => (
            <strong key={i} className={i === active ? "on" : ""}>
              {i % d === 0 ? 1 + Math.floor(i / d) : "·" + (1 + (i % d))}
            </strong>
          ))}
          {sounds.map((name, s) => (
            <div className="maestro-track" key={name}>
              <label>
                {name}
                <input
                  aria-label={"Volume " + name}
                  type="range"
                  min="0"
                  max="100"
                  value={Math.round(levels[s] * 100)}
                  onChange={(e) =>
                    setLevels(
                      levels.map((v, j) =>
                        s === j ? +e.target.value / 100 : v,
                      ),
                    )
                  }
                />
              </label>
              {config.cells.map((mask, i) => {
                const j = enabled ? i : i * division
                return (
                  <button
                    type="button"
                    key={i}
                    className={i === active ? "on" : ""}
                    aria-label={
                      name +
                      ", pulso " +
                      (Math.floor(i / d) + 1) +
                      ", divisão " +
                      ((i % d) + 1)
                    }
                    aria-pressed={!!(mask & (1 << s))}
                    onClick={() =>
                      save({
                        ...patterns,
                        [key]: cells.map((v, k) =>
                          k === j ? v ^ (1 << s) : v,
                        ),
                      })
                    }
                  >
                    {mask & (1 << s) ? "●" : "·"}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </div>
      {!config.cells.some((mask) =>
        levels.some((v, i) => v > 0 && mask & (1 << i)),
      ) && (
        <p role="alert">
          Grade silenciosa. Ative um som com volume ou restaure a grade.
        </p>
      )}
      <footer>
        <button type="button" onClick={testOutput}>
          Testar saída
        </button>
        <button
          type="button"
          onClick={() => {
            stop()
            save({ ...patterns, [key]: pattern(beats, division) })
          }}
        >
          Restaurar grade
        </button>
        <button
          type="button"
          className="play"
          onClick={status === "idle" ? start : stop}
        >
          {status === "idle"
            ? "▶ Iniciar"
            : status === "starting"
              ? "Cancelar"
              : "■ Parar"}
        </button>
      </footer>
      {error && <p role="alert">{error}</p>}
    </section>
  )
}

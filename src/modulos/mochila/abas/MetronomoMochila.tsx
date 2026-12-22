import { useEffect, useRef, useState } from "react"

import PainelMochila from "../PainelMochila"

export interface PresetTreinoMochila {
  bpm: number
  compasso?: number
  origem?: string
  seq: number
}

const COMPASSOS_VALIDOS = [2, 3, 4, 6]

export default function MetronomoMochila({
  preset,
  semPainel = false,
}: {
  preset?: PresetTreinoMochila | null
  semPainel?: boolean
}) {
  const [bpm, setBpm] = useState(() =>
    preset ? Math.max(35, Math.min(220, Math.round(preset.bpm))) : 88,
  )
  const [meter, setMeter] = useState(() =>
    preset?.compasso !== undefined && COMPASSOS_VALIDOS.includes(preset.compasso)
      ? preset.compasso
      : 4,
  )
  const [prevSeq, setPrevSeq] = useState<number | undefined>(preset?.seq)
  const [beat, setBeat] = useState(-1)
  const [playing, setPlaying] = useState(false)
  const audio = useRef<AudioContext | null>(null)
  const lastTap = useRef(0)

  if (preset && preset.seq !== prevSeq) {
    setPrevSeq(preset.seq)
    setBpm(Math.max(35, Math.min(220, Math.round(preset.bpm))))
    if (preset.compasso !== undefined)
      setMeter(COMPASSOS_VALIDOS.includes(preset.compasso) ? preset.compasso : 4)
  }

  useEffect(
    () => () => {
      if (audio.current) void audio.current.close()
    },
    [],
  )

  useEffect(() => {
    if (!playing || !audio.current) return
    const ctx = audio.current
    let cursor = ctx.currentTime + 0.03
    let count = 0
    const pending = new Set<number>()
    const active = new Set<OscillatorNode>()

    function schedule() {
      while (cursor < ctx.currentTime + 0.1) {
        const step = count++ % meter
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.frequency.value = step === 0 ? 1050 : 680
        gain.gain.setValueAtTime(0.19, cursor)
        gain.gain.exponentialRampToValueAtTime(0.001, cursor + 0.055)
        osc.connect(gain).connect(ctx.destination)
        osc.start(cursor)
        osc.stop(cursor + 0.06)
        active.add(osc)
        osc.onended = () => {
          active.delete(osc)
          osc.disconnect()
          gain.disconnect()
        }
        const id = window.setTimeout(
          () => {
            pending.delete(id)
            setBeat(step)
          },
          Math.max(0, (cursor - ctx.currentTime) * 1000),
        )
        pending.add(id)
        cursor += 60 / bpm
      }
    }

    schedule()
    const timer = window.setInterval(schedule, 25)
    return () => {
      clearInterval(timer)
      pending.forEach(clearTimeout)
      active.forEach((osc) => {
        try {
          osc.stop()
        } catch {
          /* already ended */
        }
      })
    }
  }, [playing, bpm, meter])

  const change = (n: number) => setBpm(Math.max(35, Math.min(220, n)))

  const conteudo = (
    <>
      {preset?.origem && (
        <p
          className="mochila-preset-badge"
          aria-live="polite"
        >
          Preset carregado: <strong>{preset.origem}</strong> · {preset.bpm} BPM{" "}
          {preset.compasso !== undefined ? `(${preset.compasso}/4)` : ""}
        </p>
      )}

      <div className="mochila-metro-box">
        <span className="mochila-eyebrow">Andamento</span>
        <div className="mochila-metro-controls">
          <button
            type="button"
            className="mochila-btn"
            aria-label="Diminuir BPM"
            onClick={() => change(bpm - 1)}
          >
            −
          </button>
          <div>
            <strong className="mochila-metro-value">{bpm}</strong>
            <p
              className="mochila-sub"
              style={{ marginTop: 2 }}
            >
              BPM
            </p>
          </div>
          <button
            type="button"
            className="mochila-btn"
            aria-label="Aumentar BPM"
            onClick={() => change(bpm + 1)}
          >
            +
          </button>
        </div>
        <input
          className="mochila-range"
          aria-label="Andamento em BPM"
          type="range"
          min="35"
          max="220"
          value={bpm}
          onChange={(e) => change(+e.target.value)}
        />
        <div
          className="mochila-beats"
          aria-label={`Pulso ${playing ? beat + 1 : 0} de ${meter}`}
        >
          {Array.from({ length: meter }, (_, i) => (
            <span
              key={i}
              className={`mochila-beat ${playing && i === beat ? "mochila-beat--ativo" : ""}`}
            />
          ))}
        </div>
      </div>

      <div
        className="mochila-row-wrap"
        style={{ alignItems: "flex-end" }}
      >
        <label
          className="mochila-label"
          style={{ minWidth: 112, flex: 1 }}
        >
          Compasso
          <select
            className="mochila-input"
            value={meter}
            onChange={(e) => setMeter(+e.target.value)}
          >
            {COMPASSOS_VALIDOS.map((x) => (
              <option
                value={x}
                key={x}
              >
                {x}/4
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="mochila-btn"
          onClick={() => {
            const now = performance.now()
            const gap = now - lastTap.current
            if (lastTap.current && gap >= 272 && gap <= 1715) change(Math.round(60000 / gap))
            lastTap.current = now
          }}
        >
          Marcar BPM
        </button>
      </div>

      <button
        type="button"
        className="mochila-btn mochila-btn--primario mochila-btn--full"
        onClick={async () => {
          if (playing) {
            setPlaying(false)
            setBeat(-1)
            return
          }
          audio.current ??= new AudioContext()
          await audio.current.resume()
          setPlaying(true)
        }}
      >
        {playing ? "■ Parar metrônomo" : "▶ Iniciar metrônomo"}
      </button>
    </>
  )

  if (semPainel) return conteudo
  return (
    <PainelMochila
      title="Metrônomo"
      detail="Um clique de cada vez. Até o bambu entra no ritmo."
      icon="rhythm"
    >
      {conteudo}
    </PainelMochila>
  )
}

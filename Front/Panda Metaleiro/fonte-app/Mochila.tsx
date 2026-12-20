import { type ReactNode, useEffect, useRef, useState } from "react"

const tabs = ["Treino", "Anotação", "Livro de teoria", "Exercícios", "Plano de estudo"] as const
const icons = [
  "M3 12h3l3-7 4 14 3-7h5",
  "M5 3h11l3 3v15H5zM8 10h8m-8 4h8m-8 4h5",
  "M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zm0 0v14",
  "M8 5v14M16 5v14M3 9v6m18-6v6M8 12h8M3 12h5m8 0h5",
  "M4 6h16v15H4zM8 3v6m8-6v6M4 11h16m-12 4h2m4 0h2",
  "M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M5 11v10h14V11a5 5 0 0 0-5-5h-4a5 5 0 0 0-5 5zm3 6h8m-6-5h4",
]

function Icon({ index, size = 19 }: { index: number; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={icons[index]} />
    </svg>
  )
}

const btn =
  "m-btn inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#cbd3ba] bg-[#f8faef] px-4 text-sm font-bold text-[#294334] transition-colors hover:bg-[#e9efd9] disabled:opacity-50"
const primary = `${btn} !border-[#284e3e] !bg-[#284e3e] !text-[#fffbed] hover:!bg-[#39634a]`
const label = "text-sm font-semibold text-[#475947]"
const eyebrow = "text-xs font-extrabold uppercase tracking-[.17em] text-[#536c48]"

function Panel({
  children,
  title,
  detail,
  icon,
}: {
  children: ReactNode
  title: string
  detail?: string
  icon: number
}) {
  return (
    <section className="min-w-0 rounded-[22px] border border-[#dce1cd] bg-[#fffdf5] p-5 shadow-[0_4px_15px_#203e2610] sm:p-6">
      <div className="mb-5 flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#e6edd6] text-[#355840]">
          <Icon index={icon} />
        </span>
        <div>
          <h2 className="font-serif text-2xl leading-tight font-bold">{title}</h2>
          {detail && <p className="mt-1 text-sm text-[#526652]">{detail}</p>}
        </div>
      </div>
      {children}
    </section>
  )
}

function ForestArt() {
  return (
    <svg
      viewBox="0 0 450 230"
      className="h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <pattern
          id="mochila-grain"
          width="8"
          height="8"
          patternUnits="userSpaceOnUse"
        >
          <circle
            cx="1"
            cy="2"
            r=".7"
            fill="#f7e6b4"
            opacity=".23"
          />
        </pattern>
        <linearGradient
          id="mochila-bag"
          x2="0%"
          y2="100%"
        >
          <stop stopColor="#e1aa63" />
          <stop
            offset="1"
            stopColor="#af693d"
          />
        </linearGradient>
      </defs>
      <circle
        cx="270"
        cy="112"
        r="92"
        fill="#e5c887"
        opacity=".92"
      />
      <circle
        cx="270"
        cy="112"
        r="92"
        fill="url(#mochila-grain)"
      />
      <path
        d="M0 217q59-68 129-32 40-86 87-56 40-58 114-25 54-23 120 1v125H0Z"
        fill="#668366"
        opacity=".66"
      />
      <path
        d="M0 229q140-59 242-21 108-47 208-15v37H0Z"
        fill="#183d31"
      />
      <g
        fill="none"
        stroke="#9db785"
        strokeWidth="6"
        strokeLinecap="round"
      >
        <path d="m55 214 24-124m4 128 41-96m272 95-25-169m42 173-8-112" />
        <path
          d="m64 165 6 1m2-38 7 1m23 42 7 2m273-60 6-1m1 38 5-2m14 15 6-1"
          stroke="#426a50"
          strokeWidth="3"
        />
      </g>
      <g fill="#abc28a">
        <path d="M76 119q-31 3-43-19 31-1 43 19m1-3q13-25 41-21-10 19-41 21m29 53q-23-1-30-19 22 1 30 19m3-6q14-20 33-13-12 14-33 13m268-74q-26-3-34-25 26 1 34 25m0 1q9-24 31-23-9 21-31 23m34 67q13-25 32-24-9 20-32 24m-9-12q-25-3-34-20 24-2 34 20" />
      </g>
      <ellipse
        cx="264"
        cy="207"
        rx="107"
        ry="13"
        fill="#102f25"
        opacity=".65"
      />
      <g
        transform="rotate(25 309 129)"
        stroke="#573b2e"
        strokeWidth="3"
      >
        <path
          d="M301 121V47h13v74c15-6 21 4 15 17-2 5 15 10 13 25-3 22-58 24-66 2-6-16 14-24 11-30-6-16 5-20 14-14Z"
          fill="#ce8752"
        />
        <path
          d="M300 50v-9q7-7 15 0v12"
          fill="#eed4a2"
        />
        <path
          d="M301 56h13v92h-13z"
          fill="#77513a"
        />
        <circle
          cx="308"
          cy="149"
          r="10"
          fill="#503729"
        />
        <path
          d="M304 52v113m7-113v113"
          stroke="#f2d5a2"
          strokeWidth="1.4"
        />
      </g>
      <g
        stroke="#503e2e"
        strokeWidth="3"
      >
        <path
          d="M202 93q-18 0-26 22l-14 62q-3 22 20 24h116q21-4 17-23l-14-62q-5-25-25-23z"
          fill="url(#mochila-bag)"
        />
        <path
          d="M218 94v-9q0-12 13-12h17q13 0 13 20"
          fill="none"
          strokeWidth="7"
        />
        <path
          d="M182 115q20-28 57-25 42-3 61 25l-9 24q-5 13-18 13h-67q-9 0-14-10z"
          fill="#ebbc79"
        />
        <path
          d="M191 163q0-8 11-8h75q11 0 11 8v27h-97z"
          fill="#c98a52"
        />
        <path
          d="M199 165h81m-86 22h89"
          fill="none"
          stroke="#f0be7c"
          strokeDasharray="3 4"
        />
        <path
          d="M229 132h20v38q-10 8-20 0z"
          fill="#684835"
        />
        <rect
          x="227"
          y="145"
          width="24"
          height="15"
          rx="4"
          fill="#e8d7a4"
        />
      </g>
      <g transform="rotate(-12 202 145)">
        <circle
          cx="202"
          cy="145"
          r="21"
          fill="#f2e7c8"
          stroke="#795838"
          strokeWidth="2"
        />
        <g fill="#3c4435">
          <circle
            cx="193"
            cy="137"
            r="4"
          />
          <circle
            cx="210"
            cy="137"
            r="4"
          />
          <ellipse
            cx="197"
            cy="145"
            rx="2.6"
            ry="4"
          />
          <ellipse
            cx="207"
            cy="145"
            rx="2.6"
            ry="4"
          />
          <path d="M199 151q3 5 7 0z" />
        </g>
      </g>
      <g fill="#ffe7a4">
        <path d="M147 67l3 9 9 3-9 3-3 9-3-9-9-3 9-3zM334 54l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" />
        <circle
          cx="148"
          cy="112"
          r="2"
        />
        <circle
          cx="346"
          cy="97"
          r="2"
        />
      </g>
    </svg>
  )
}

function useSession<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = sessionStorage.getItem(`mochila-${key}`)
      return saved ? (JSON.parse(saved) as T) : initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      sessionStorage.setItem(`mochila-${key}`, JSON.stringify(value))
    } catch {
      /* storage unavailable */
    }
  }, [key, value])
  return [value, setValue] as const
}

const strings = [
  ["E2", 82.41],
  ["A2", 110],
  ["D3", 146.83],
  ["G3", 196],
  ["B3", 246.94],
  ["E4", 329.63],
] as const

function estimatePitch(samples: Float32Array, rate: number) {
  const span = 1024
  let power = 0
  for (let i = 0; i < span; i++) power += samples[i] ** 2
  if (power / span < 0.00016) return null
  const min = Math.floor(rate / 375)
  const max = Math.min(samples.length - span, Math.ceil(rate / 65))
  if (min >= max) return null
  const scores = Array.from({ length: max + 1 }, (_, lag) => {
    if (lag < min - 1) return 0
    let cross = 0,
      other = 0
    for (let i = 0; i < span; i++) {
      const b = samples[i + lag]
      cross += samples[i] * b
      other += b * b
    }
    return cross / Math.sqrt(power * other || 1)
  })
  for (let lag = min; lag < max; lag++) {
    const [a, b, c] = scores.slice(lag - 1, lag + 2)
    if (b > 0.8 && b >= a && b > c) return rate / (lag + (0.5 * (a - c)) / (a - 2 * b + c))
  }
  return null
}

function Tuner() {
  const [target, setTarget] = useState("Auto")
  const [listening, setListening] = useState(false)
  const [hz, setHz] = useState<number | null>(null)
  const [error, setError] = useState("")
  useEffect(() => {
    if (!listening) return
    let disposed = false,
      stream: MediaStream | undefined,
      context: AudioContext | undefined,
      timer = 0
    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        })
        if (disposed) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        context = new AudioContext()
        await context.resume()
        if (disposed) return
        const node = context.createAnalyser()
        node.fftSize = 4096
        const samples = new Float32Array(node.fftSize)
        context.createMediaStreamSource(stream).connect(node)
        const sampleRate = context.sampleRate
        timer = window.setInterval(() => {
          node.getFloatTimeDomainData(samples)
          setHz(estimatePitch(samples, sampleRate))
        }, 130)
      } catch {
        if (!disposed) {
          setError("Microfone indisponível. Confira a permissão e tente novamente.")
          setListening(false)
        }
      }
    }
    void start()
    return () => {
      disposed = true
      clearInterval(timer)
      stream?.getTracks().forEach((t) => t.stop())
      if (context) void context.close()
    }
  }, [listening])
  const closest =
    strings.find((s) => s[0] === target) ??
    (hz
      ? strings.reduce((a, b) =>
          Math.abs(Math.log(hz / a[1])) < Math.abs(Math.log(hz / b[1])) ? a : b,
        )
      : null)
  const cents = hz && closest ? Math.round(1200 * Math.log2(hz / closest[1])) : null
  return (
    <Panel
      title="Afinador"
      detail="Afinação padrão do violão · E A D G B E"
      icon={0}
    >
      <div className="rounded-2xl border border-[#e1e6d3] bg-[#f1f4e6] px-5 py-4 text-center">
        <span className={eyebrow}>{listening ? "Microfone solicitado" : "Afinador em espera"}</span>
        <p className="mt-1 font-serif text-[54px] leading-none font-bold text-[#294938]">
          {closest?.[0] ?? "—"}
        </p>
        <p className="mt-2 text-sm font-semibold text-[#475947]">
          {hz
            ? `${hz.toFixed(2)} Hz · ${cents! > 0 ? "+" : ""}${cents} cents`
            : "Toque uma corda por vez"}
        </p>
        <div className="relative mt-5 h-2.5 rounded-full bg-[linear-gradient(90deg,#e3ba85_0_42%,#91af78_42%_58%,#e3ba85_58%)]">
          {cents !== null && (
            <span
              className="absolute -top-1 h-[18px] w-1 -translate-x-1/2 rounded bg-[#24513c]"
              style={{ left: `${Math.max(0, Math.min(100, 50 + cents))}%` }}
            />
          )}
        </div>
        <div className="mt-2 flex justify-between text-xs font-semibold text-[#526652]">
          <span>−50</span>
          <span>0 cents</span>
          <span>+50</span>
        </div>
        {cents !== null && (
          <p className="mt-2 text-sm font-bold">
            {Math.abs(cents) <= 5 ? "Afinado!" : cents < 0 ? "Aperte a corda" : "Afrouxe a corda"}
          </p>
        )}
      </div>
      <div
        className="mt-4 flex flex-wrap items-center gap-2"
        aria-label="Corda alvo"
      >
        {["Auto", ...strings.map((x) => x[0])].map((s) => (
          <button
            key={s}
            aria-pressed={target === s}
            className={`${target === s ? primary : btn} !px-3`}
            onClick={() => setTarget(s)}
          >
            {s}
          </button>
        ))}
      </div>
      <button
        className={`${primary} mt-4 w-full`}
        onClick={() => {
          setError("")
          setHz(null)
          setListening(!listening)
        }}
      >
        {listening ? "Desligar microfone" : "Ativar microfone"}
      </button>
      {error && (
        <p
          role="alert"
          className="mt-3 text-sm text-[#8e3d2e]"
        >
          {error}
        </p>
      )}
    </Panel>
  )
}

function Metronome() {
  const [bpm, setBpm] = useState(88)
  const [meter, setMeter] = useState(4)
  const [beat, setBeat] = useState(-1)
  const [playing, setPlaying] = useState(false)
  const audio = useRef<AudioContext | null>(null)
  const lastTap = useRef(0)
  useEffect(
    () => () => {
      if (audio.current) void audio.current.close()
    },
    [],
  )
  useEffect(() => {
    if (!playing || !audio.current) return
    const ctx = audio.current
    let cursor = ctx.currentTime + 0.03,
      count = 0
    const pending = new Set<number>()
    const active = new Set<OscillatorNode>()
    function schedule() {
      while (cursor < ctx.currentTime + 0.1) {
        const step = count++ % meter
        const osc = ctx.createOscillator(),
          gain = ctx.createGain()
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
  return (
    <Panel
      title="Metrônomo"
      detail="Um clique de cada vez. Até o bambu entra no ritmo."
      icon={3}
    >
      <div className="rounded-2xl border border-[#e7ddc2] bg-[#f7f0df] px-5 py-4 text-center">
        <span className={eyebrow}>Andamento</span>
        <div className="mt-1 flex items-center justify-between gap-2">
          <button
            className={btn}
            aria-label="Diminuir BPM"
            onClick={() => change(bpm - 1)}
          >
            −
          </button>
          <div>
            <strong className="font-serif text-[54px] leading-none text-[#5b4531]">{bpm}</strong>
            <p className="text-xs font-bold text-[#655747]">BPM</p>
          </div>
          <button
            className={btn}
            aria-label="Aumentar BPM"
            onClick={() => change(bpm + 1)}
          >
            +
          </button>
        </div>
        <input
          className="mt-4 min-h-8 !accent-[#486b45]"
          aria-label="Andamento em BPM"
          type="range"
          min="35"
          max="220"
          value={bpm}
          onChange={(e) => change(+e.target.value)}
        />
        <div
          className="mt-1 flex justify-center gap-2"
          aria-label={`Pulso ${playing ? beat + 1 : 0} de ${meter}`}
        >
          {Array.from({ length: meter }, (_, i) => (
            <span
              key={i}
              className={`size-3 rounded-full border border-[#849776] ${playing && i === beat ? "bg-[#355c41]" : "bg-[#fffdf0]"}`}
            />
          ))}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-2">
        <label className={`${label} min-w-28 flex-1`}>
          Compasso
          <select
            className="m-input mt-1"
            value={meter}
            onChange={(e) => setMeter(+e.target.value)}
          >
            {[2, 3, 4, 6].map((x) => (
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
          className={btn}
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
        className={`${primary} mt-4 w-full`}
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
    </Panel>
  )
}

const notes = ["Dó", "Dó♯", "Ré", "Ré♯", "Mi", "Fá", "Fá♯", "Sol", "Sol♯", "Lá", "Lá♯", "Si"]
const enharmonic: Record<string, number> = { Dó: 0, Ré: 2, Mi: 4, Fá: 5, Sol: 7, Lá: 9, Si: 11 }
const scales = {
  Maior: [0, 2, 4, 5, 7, 9, 11],
  "Menor natural": [0, 2, 3, 5, 7, 8, 10],
  "Pentatônica maior": [0, 2, 4, 7, 9],
  "Pentatônica menor": [0, 3, 5, 7, 10],
  "Menor harmônica": [0, 2, 3, 5, 7, 8, 11],
}
const chords = {
  Maior: [0, 4, 7],
  Menor: [0, 3, 7],
  "Dominante (7)": [0, 4, 7, 10],
  "Maior com sétima (maj7)": [0, 4, 7, 11],
  Diminuto: [0, 3, 6],
}
const intervals = [
  "Uníssono",
  "Segunda menor",
  "Segunda maior",
  "Terça menor",
  "Terça maior",
  "Quarta justa",
  "Trítono",
  "Quinta justa",
  "Sexta menor",
  "Sexta maior",
  "Sétima menor",
  "Sétima maior",
  "Oitava justa",
]
const diatonic = Object.keys(enharmonic)
function spell(root: string, offset: number, degree: number) {
  const note = diatonic[(diatonic.indexOf(root.replace("♯", "")) + degree) % 7]
  const delta = ((notes.indexOf(root) + offset - enharmonic[note] + 18) % 12) - 6
  return note + (delta > 0 ? "♯".repeat(delta) : "♭".repeat(-delta))
}
function Theory() {
  const [root, setRoot] = useSession("root", "Dó")
  const [scale, setScale] = useSession<keyof typeof scales>("scale", "Maior")
  const [chord, setChord] = useSession<keyof typeof chords>("chord", "Maior")
  const [interval, setIntervalChoice] = useSession("interval", "Quinta justa")
  const i = intervals.indexOf(interval)
  return (
    <Panel
      title="Livro de teoria"
      detail="Escolha a tônica e veja como as notas se encaixam."
      icon={2}
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { name: "Nota", options: notes, value: root, set: setRoot },
          {
            name: "Escala",
            options: Object.keys(scales),
            value: scale,
            set: (s: string) => setScale(s as keyof typeof scales),
          },
          {
            name: "Acorde",
            options: Object.keys(chords),
            value: chord,
            set: (s: string) => setChord(s as keyof typeof chords),
          },
          { name: "Intervalo", options: intervals, value: interval, set: setIntervalChoice },
        ].map((f) => (
          <label
            key={f.name}
            className={label}
          >
            {f.name}
            <select
              className="m-input mt-1"
              value={f.value}
              onChange={(e) => f.set(e.target.value)}
            >
              {f.options.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div
        className="mt-6 grid gap-4 lg:grid-cols-3"
        aria-live="polite"
      >
        {[
          [
            "Escala",
            `${root} · ${scale}`,
            scales[scale].map((n, j) =>
              spell(
                root,
                n,
                (scale === "Pentatônica maior"
                  ? [0, 1, 2, 4, 5]
                  : scale === "Pentatônica menor"
                    ? [0, 2, 3, 4, 6]
                    : [0, 1, 2, 3, 4, 5, 6])[j],
              ),
            ),
            "Toque em ordem, da tônica até a última nota.",
          ],
          [
            "Acorde",
            `${root} · ${chord}`,
            chords[chord].map((n, j) => spell(root, n, j * 2)),
            "Estas são as notas que formam o acorde.",
          ],
          [
            "Intervalo",
            interval,
            [root, spell(root, i, [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6, 7][i])],
            `Distância de ${i} ${i === 1 ? "semitom" : "semitons"} a partir de ${root}.`,
          ],
        ].map(([type, title, list, detail]) => (
          <article
            key={String(type)}
            className="rounded-2xl border border-[#dce1cb] bg-[#f1f4e5] p-4"
          >
            <span className={eyebrow}>{type}</span>
            <h3 className="mt-1 mb-3 font-serif text-xl font-bold">{title}</h3>
            <div className="flex flex-wrap gap-1.5">
              {(list as string[]).map((n, j) => (
                <span
                  key={j}
                  className={`${j === 0 ? "bg-[#335642] text-[#fffcef]" : "bg-[#fffdf4] text-[#294434]"} grid min-h-9 min-w-9 place-items-center rounded-lg px-2 text-sm font-bold`}
                >
                  {n}
                </span>
              ))}
            </div>
            <p className="mt-3 text-sm text-[#526652]">{detail}</p>
          </article>
        ))}
      </div>
    </Panel>
  )
}

const exercises = [
  {
    title: "Cromático 1–2–3–4",
    category: "Técnica",
    time: "8 min",
    intro: "Coordenação entre as duas mãos, com palhetada alternada.",
    example: "E grave: 5–6–7–8 | A: 5–6–7–8 | D: 5–6–7–8",
    steps: [
      "Comece a 60 BPM, com uma nota por pulso.",
      "Use um dedo por casa e alterne a palheta para baixo e para cima.",
      "Volte pelas mesmas cordas em ordem inversa. Suba 5 BPM após três voltas limpas.",
    ],
  },
  {
    title: "Trocas de acordes",
    category: "Harmonia",
    time: "10 min",
    intro: "Troque acordes abertos sem deixar o pulso cair.",
    example: "| G | D | Em | C |",
    steps: [
      "Ajuste o metrônomo para 72 BPM em 4/4.",
      "Toque quatro batidas para baixo por acorde.",
      "Repita o ciclo quatro vezes, mantendo o tempo mesmo se uma nota abafar.",
    ],
  },
  {
    title: "Batida em colcheias",
    category: "Ritmo",
    time: "7 min",
    intro: "Divida cada pulso em dois e mantenha a mão em movimento.",
    example: "1 e 2 e 3 e 4 e | ↓ ↑ ↓ ↑ ↓ ↑ ↓ ↑",
    steps: [
      "Abafe as cordas com a mão esquerda.",
      "Conte em voz alta a 64 BPM, tocando para baixo no número e para cima no 'e'.",
      "Acentue os tempos 2 e 4 sem acelerar.",
    ],
  },
  {
    title: "Pentatônica de Lá menor",
    category: "Escalas",
    time: "12 min",
    intro: "Explore a posição da quinta casa e crie frases curtas.",
    example: "E grave 5–8 | A 5–7 | D 5–7 | G 5–7 | B 5–8 | e 5–8",
    steps: [
      "Toque a sequência a 60 BPM, subindo e descendo.",
      "Identifique as notas Lá no padrão (E grave 5, D 7 e e 5).",
      "Improvise frases de quatro notas e termine em Lá.",
    ],
  },
  {
    title: "Ouvido: terça e quinta",
    category: "Percepção",
    time: "6 min",
    intro: "Reconheça a distância entre duas notas antes de conferir no instrumento.",
    example: "Dó–Mi (terça maior) | Dó–Sol (quinta justa)",
    steps: [
      "Toque a casa 3 da corda Lá para ouvir Dó.",
      "Para Mi, toque a casa 2 da corda Ré. Para Sol, toque a casa 5 da mesma corda.",
      "Cante a segunda nota de cada par e depois confira no violão.",
    ],
  },
]

function downloadPdf(ex: (typeof exercises)[number]) {
  const clean = (s: string) =>
    s
      .replaceAll("–", "-")
      .replaceAll("↓", "B")
      .replaceAll("↑", "C")
      .replace(/[^\u0020-\u00ff]/g, "")
      .replace(/[()\\]/g, "\\$&")
  const wrap = (s: string) =>
    s.split(" ").reduce<string[]>((lines, word) => {
      const last = lines.at(-1) ?? ""
      if (!lines.length || last.length + word.length > 75) lines.push(word)
      else lines[lines.length - 1] = `${last} ${word}`
      return lines
    }, [])
  const lines = [
    ex.title,
    `${ex.category} | ${ex.time}`,
    "",
    ...wrap(ex.intro),
    "",
    ...wrap(`Exemplo: ${ex.example}`),
    ...(ex.category === "Ritmo" ? ["B = para baixo; C = para cima."] : []),
    "",
    ...ex.steps.flatMap((s, j) => [...wrap(`${j + 1}. ${s}`), ""]),
  ]
  const stream = `BT /F1 13 Tf 18 TL 50 778 Td ${lines.map((s, j) => `${j ? "T* " : ""}(${clean(s)}) Tj`).join("\n")} ET`
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ]
  let pdf = "%PDF-1.4\n"
  const offsets = objects.map((obj, j) => {
    const at = pdf.length
    pdf += `${j + 1} 0 obj\n${obj}\nendobj\n`
    return at
  })
  const pointer = pdf.length
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets.map((n) => `${String(n).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${pointer}\n%%EOF\n`
  const url = URL.createObjectURL(
    new Blob([Uint8Array.from(pdf, (c) => c.charCodeAt(0))], { type: "application/pdf" }),
  )
  const a = document.createElement("a")
  a.href = url
  a.download = `${ex.title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/gi, "-")
    .toLowerCase()
    .replace(/-$/, "")}.pdf`
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 5000)
}

function Exercises() {
  const [selected, setSelected] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const ex = exercises[selected]
  return (
    <Panel
      title="Exercícios"
      detail="Escolha uma ficha para ver o passo a passo e baixar o PDF."
      icon={3}
    >
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {exercises.map((item, j) => (
          <button
            key={item.title}
            onClick={() => {
              setSelected(j)
              dialog.current?.showModal()
            }}
            className="rounded-2xl border border-[#d8dfc7] bg-[#f3f5e8] p-4 text-left hover:bg-[#e8efd9]"
          >
            <div className="flex flex-wrap justify-between gap-2">
              <span className={eyebrow}>{item.category}</span>
              <span className="text-sm text-[#526652]">{item.time}</span>
            </div>
            <strong className="mt-3 block font-serif text-xl">{item.title}</strong>
            <span className="mt-1 block text-sm text-[#526652]">{item.intro}</span>
            <span className="mt-3 block text-sm font-bold">Ver exercício →</span>
          </button>
        ))}
      </div>
      <dialog
        ref={dialog}
        aria-labelledby="ex-title"
        className="m-dialog fixed inset-0 m-auto max-h-[85dvh] w-[min(36rem,calc(100%-2rem))] overflow-auto rounded-3xl border border-[#afbfa3] bg-[#fffdf5] p-6 text-[#243e30] shadow-2xl backdrop:bg-[#193126]/65"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className={eyebrow}>
              {ex.category} · {ex.time}
            </span>
            <h3
              id="ex-title"
              className="mt-1 font-serif text-3xl font-bold"
            >
              {ex.title}
            </h3>
          </div>
          <button
            aria-label="Fechar exercício"
            className={btn}
            onClick={() => dialog.current?.close()}
          >
            ×
          </button>
        </div>
        <p className="mt-3 text-sm">{ex.intro}</p>
        <p className="my-4 rounded-xl bg-[#e9eedb] p-3 text-sm font-bold">{ex.example}</p>
        <ol className="mb-5 list-decimal space-y-2 pl-5 text-sm">
          {ex.steps.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ol>
        <button
          className={primary}
          onClick={() => downloadPdf(ex)}
        >
          Baixar PDF ↓
        </button>
      </dialog>
    </Panel>
  )
}

function Anotacao() {
  const [text, setText] = useSession("notes", "")
  const [title, setTitle] = useSession("title", "")
  return (
    <Panel
      title="Anotação"
      detail="Guarde ideias de riffs, dúvidas ou o que funcionou no último ensaio."
      icon={1}
    >
      <label className={label}>
        Título
        <input
          className="m-input mt-1 mb-4"
          placeholder="Ex.: Ideias para o próximo ensaio"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <label className={label}>
        Minhas anotações
        <textarea
          className="m-input mt-1 min-h-56 !resize-y"
          placeholder="O que descobri hoje no violão?"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <p className="mt-3 text-sm text-[#526652]">Rascunho salvo nesta sessão do navegador.</p>
    </Panel>
  )
}

function StudyPlan() {
  const [items, setItems] = useSession("plan", [
    { id: 1, name: "Afinar e aquecer · 5 min", done: false },
    { id: 2, name: "Praticar trocas de acordes · 10 min", done: false },
    { id: 3, name: "Tocar uma música do início ao fim · 10 min", done: false },
  ])
  const [draft, setDraft] = useState("")
  const done = items.filter((x) => x.done).length
  return (
    <Panel
      title="Plano de estudo"
      detail="Divida o treino em passos pequenos e marque o que já praticou."
      icon={4}
    >
      <div className="mb-4 rounded-xl bg-[#e9eedb] p-3">
        <label
          className={label}
          htmlFor="study-progress"
        >
          {done} de {items.length} atividades concluídas
        </label>
        <progress
          id="study-progress"
          className="mt-2 block h-2 w-full accent-[#416b48]"
          max={items.length || 1}
          value={done}
        />
      </div>
      <ul className="space-y-2">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex items-center gap-2 rounded-xl border border-[#dce1cb] bg-[#f7f7ec] px-3"
          >
            <label className="flex min-h-11 flex-1 cursor-pointer items-center gap-3 py-2 text-sm">
              <input
                type="checkbox"
                className="size-4 accent-[#416b48]"
                checked={item.done}
                onChange={() =>
                  setItems((old) =>
                    old.map((x) => (x.id === item.id ? { ...x, done: !x.done } : x)),
                  )
                }
              />
              <span className={item.done ? "line-through" : ""}>{item.name}</span>
            </label>
            <button
              className="min-h-11 min-w-11 rounded text-lg font-bold"
              aria-label={`Remover ${item.name}`}
              onClick={() => setItems((old) => old.filter((x) => x.id !== item.id))}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <form
        className="mt-4 flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!draft.trim()) return
          setItems((old) => [...old, { id: Date.now(), name: draft.trim(), done: false }])
          setDraft("")
        }}
      >
        <label className={`${label} min-w-44 flex-1`}>
          Nova atividade
          <input
            className="m-input mt-1"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Ex.: Praticar pentatônica · 8 min"
            required
          />
        </label>
        <button
          className={primary}
          disabled={!draft.trim()}
        >
          Adicionar
        </button>
      </form>
      <p className="mt-3 text-sm text-[#526652]">Plano salvo nesta sessão do navegador.</p>
    </Panel>
  )
}

export default function Mochila({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState(0)
  const tabList = useRef<HTMLDivElement>(null)
  return (
    <main className="mochila fixed inset-0 z-10 overflow-y-auto bg-[#f5f4e9] text-[#233f31]">
      <header className="border-b border-[#dbe0cb] bg-[#fffdf4]">
        <div className="mx-auto flex max-w-[1300px] flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="grid size-11 place-items-center rounded-[14px] bg-[#294e3e] text-[#f5eccf]">
              <Icon
                index={5}
                size={22}
              />
            </div>
            <div>
              <strong className="block font-serif text-xl leading-tight">Mochila</strong>
              <span className="text-sm text-[#526652]">Estudo musical</span>
            </div>
          </div>
          <button
            className={btn}
            onClick={onClose}
          >
            ← Voltar à clareira
          </button>
        </div>
      </header>
      <div className="mx-auto max-w-[1300px] px-5 pt-5 pb-8 sm:px-8 sm:pt-7">
        <section className="relative isolate grid min-h-[205px] overflow-hidden rounded-[26px] bg-[linear-gradient(112deg,#193b2f,#345941)] text-[#fffbea] sm:grid-cols-[1.2fr_1fr]">
          <div className="z-10 self-center p-6 sm:px-9 sm:py-7">
            <span className="text-xs font-extrabold tracking-[.22em] text-[#e1e9c3] uppercase">
              ◆ &nbsp; Clareira de estudo
            </span>
            <h1 className="my-2 font-serif text-5xl font-bold tracking-tight sm:text-6xl">
              Mochila
            </h1>
            <p className="max-w-sm text-sm leading-relaxed text-[#f1eddb] sm:text-base">
              Afine o violão, tire um riff do papel e organize seu próximo treino.
            </p>
          </div>
          <div className="pointer-events-none relative h-32 sm:h-full sm:min-h-[200px]">
            <div className="absolute inset-0 sm:-right-3">
              <ForestArt />
            </div>
          </div>
        </section>
        <div
          ref={tabList}
          role="tablist"
          aria-label="Ferramentas da Mochila"
          className="my-5 flex flex-wrap gap-2 rounded-xl border border-[#dce1ce] bg-[#fffdf4] p-2"
        >
          {tabs.map((name, i) => (
            <button
              key={name}
              id={`mochila-tab-${i}`}
              role="tab"
              aria-selected={tab === i}
              aria-controls="mochila-panel"
              tabIndex={tab === i ? 0 : -1}
              className={`${tab === i ? primary : btn} ${tab === i ? "" : "!border-transparent !bg-transparent hover:!bg-[#e9efd9]"}`}
              onClick={() => setTab(i)}
              onKeyDown={(e) => {
                const next =
                  e.key === "ArrowRight"
                    ? (i + 1) % tabs.length
                    : e.key === "ArrowLeft"
                      ? (i + tabs.length - 1) % tabs.length
                      : e.key === "Home"
                        ? 0
                        : e.key === "End"
                          ? tabs.length - 1
                          : null
                if (next !== null) {
                  e.preventDefault()
                  setTab(next)
                  tabList.current?.querySelectorAll("button")[next]?.focus()
                }
              }}
            >
              <Icon index={i} />
              {name}
            </button>
          ))}
        </div>
        <section
          id="mochila-panel"
          role="tabpanel"
          aria-labelledby={`mochila-tab-${tab}`}
          tabIndex={0}
        >
          {tab === 0 && (
            <div className="grid gap-4 md:grid-cols-2">
              <Tuner />
              <Metronome />
            </div>
          )}
          {tab === 1 && <Anotacao />}
          {tab === 2 && <Theory />}
          {tab === 3 && <Exercises />}
          {tab === 4 && <StudyPlan />}
        </section>
      </div>
    </main>
  )
}

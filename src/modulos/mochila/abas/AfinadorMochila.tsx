import { useEffect, useState } from "react"

import { useMaestroConfigStore } from "../../../api/maestro/useMaestroSessao"
import { detectarFrequenciaAutocorrelacao } from "../../../componentes/afinador/afinador.ts"
import { useAfinadorMaestro } from "../../../componentes/afinador/useAfinadorMaestro"
import PainelMochila from "../PainelMochila"

const CORDAS = [
  ["E2", 82.41],
  ["A2", 110],
  ["D3", 146.83],
  ["G3", 196],
  ["B3", 246.94],
  ["E4", 329.63],
] as const

export default function AfinadorMochila({ semPainel = false }: { semPainel?: boolean } = {}) {
  const [target, setTarget] = useState("Auto")
  const [listening, setListening] = useState(false)
  const [hz, setHz] = useState<number | null>(null)
  const [confianca, setConfianca] = useState<number>(0)
  const [error, setError] = useState("")
  const [modoMaestro, setModoMaestro] = useState(false)
  const [modoSimulado, setModoSimulado] = useState(true)
  const [hzManual, setHzManual] = useState("261.63")
  const referenciaHz = useMaestroConfigStore((s) => s.referenciaHz)

  const maestro = useAfinadorMaestro({
    ativo: modoMaestro && listening,
    hzDetectado: hz,
    referenciaHz,
    modoSimulado,
  })

  useEffect(() => {
    if (!listening) return
    let disposed = false
    let stream: MediaStream | undefined
    let context: AudioContext | undefined
    let timer = 0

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
          const leitura = detectarFrequenciaAutocorrelacao(samples, sampleRate, 65, 375, 0.012)
          setHz(leitura?.frequencia ?? null)
          setConfianca(leitura?.confianca ?? 0)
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
    CORDAS.find((s) => s[0] === target) ??
    (hz
      ? CORDAS.reduce((a, b) =>
          Math.abs(Math.log(hz / a[1])) < Math.abs(Math.log(hz / b[1])) ? a : b,
        )
      : null)
  const cents = hz && closest ? Math.round(1200 * Math.log2(hz / closest[1])) : null

  const conteudo = (
    <>
      <div className="mochila-tuner-box">
        <span className="mochila-eyebrow">
          {listening ? "Microfone solicitado" : "Afinador em espera"}
        </span>
        <p className="mochila-big-value">{closest?.[0] ?? "—"}</p>
        <p className="mochila-sub">
          {hz
            ? `${hz.toFixed(2)} Hz · ${cents! > 0 ? "+" : ""}${cents} cents · ${Math.round(confianca * 100)}%`
            : "Toque uma corda por vez"}
        </p>
        <div className="mochila-meter">
          {cents !== null && (
            <span
              className="mochila-meter-needle"
              style={{ left: `${Math.max(0, Math.min(100, 50 + cents))}%` }}
            />
          )}
        </div>
        <div className="mochila-meter-scale">
          <span>−50</span>
          <span>0 cents</span>
          <span>+50</span>
        </div>
        {cents !== null && (
          <p className="mochila-sub">
            {Math.abs(cents) <= 5 ? "Afinado!" : cents < 0 ? "Aperte a corda" : "Afrouxe a corda"}
          </p>
        )}
      </div>

      <div
        className="mochila-row-wrap"
        aria-label="Corda alvo"
      >
        {["Auto", ...CORDAS.map((x) => x[0])].map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={target === s}
            className={`mochila-btn mochila-btn--compacto ${
              target === s ? "mochila-btn--primario" : ""
            }`}
            onClick={() => setTarget(s)}
          >
            {s}
          </button>
        ))}
      </div>

      <button
        type="button"
        className="mochila-btn mochila-btn--primario mochila-btn--full"
        onClick={() => {
          setError("")
          setHz(null)
          setConfianca(0)
          setListening(!listening)
        }}
      >
        {listening ? "Desligar microfone" : "Ativar microfone"}
      </button>
      {error && (
        <p
          role="alert"
          className="mochila-alerta"
        >
          {error}
        </p>
      )}

      <div
        className="mochila-modo-bar"
        style={{ marginTop: 14 }}
        role="group"
        aria-label="Modo do afinador Mochila"
      >
        <button
          type="button"
          aria-pressed={!modoMaestro}
          className={`mochila-chip-modo ${!modoMaestro ? "mochila-chip-modo--ativo" : ""}`}
          onClick={() => setModoMaestro(false)}
        >
          Modo offline
        </button>
        <button
          type="button"
          aria-pressed={modoMaestro}
          className={`mochila-chip-modo ${modoMaestro ? "mochila-chip-modo--ativo" : ""}`}
          onClick={() => setModoMaestro(true)}
        >
          Precisão Maestro (N15)
        </button>
      </div>

      {modoMaestro && (
        <section
          className="mochila-kubb-box"
          style={{ marginTop: 12 }}
          aria-label="Painel Maestro N15"
        >
          <div
            className="mochila-row-wrap"
            style={{ marginTop: 0, justifyContent: "space-between" }}
          >
            <span className="mochila-eyebrow">N15 · Afinador Maestro (A4 = {referenciaHz} Hz)</span>
            <button
              type="button"
              className="mochila-chip-modo"
              onClick={() => setModoSimulado((v) => !v)}
            >
              {modoSimulado ? "Simulado" : "API Real"}
            </button>
          </div>

          <form
            className="mochila-row-wrap"
            style={{ alignItems: "flex-end" }}
            onSubmit={(e) => {
              e.preventDefault()
              void maestro.consultarFrequenciaManual(Number(hzManual))
            }}
          >
            <label
              className="mochila-label"
              style={{ width: 130 }}
            >
              Frequência (Hz)
              <input
                type="number"
                step="0.01"
                className="mochila-input"
                aria-label="Frequência manual para N15"
                value={hzManual}
                onChange={(e) => setHzManual(e.target.value)}
              />
            </label>
            <button
              type="submit"
              className="mochila-btn mochila-btn--compacto"
            >
              Identificar (N15)
            </button>
            {maestro.leituraMaestro && (
              <button
                type="button"
                className="mochila-btn mochila-btn--compacto"
                onClick={() => void maestro.consultarVizinhas(2)}
              >
                Ver vizinhas (N12)
              </button>
            )}
          </form>

          {maestro.erroMaestro && (
            <p
              role="alert"
              className="mochila-alerta"
            >
              {maestro.erroMaestro.message}
            </p>
          )}

          {maestro.leituraMaestro && (
            <div style={{ marginTop: 10 }}>
              <p
                className="mochila-sub"
                style={{ marginTop: 0 }}
              >
                <strong>
                  {maestro.leituraMaestro.notaPrincipal.cifra}
                  {maestro.leituraMaestro.notaPrincipal.oitava}
                </strong>{" "}
                · MIDI real {Number(maestro.leituraMaestro.midiReal).toFixed(3)} · Desvio{" "}
                {Number(maestro.leituraMaestro.desvioCents).toFixed(1)} cents (
                {Number(maestro.leituraMaestro.desvioHz).toFixed(2)} Hz)
              </p>
              {maestro.leituraMaestro.enarmonias.length > 0 && (
                <p className="mochila-sub">
                  Enarmonias:{" "}
                  {maestro.leituraMaestro.enarmonias.map((e) => `${e.cifra}${e.oitava}`).join(", ")}
                </p>
              )}
            </div>
          )}

          {maestro.vizinhas && (
            <p
              className="mochila-sub"
              style={{ marginTop: 8 }}
            >
              Vizinhas (N12):{" "}
              {[
                ...maestro.vizinhas.abaixo.map(
                  (v) =>
                    `${v.notaPrincipal.cifra}${v.notaPrincipal.oitava} (−${v.distanciaSemitons})`,
                ),
                ...maestro.vizinhas.acima.map(
                  (v) =>
                    `${v.notaPrincipal.cifra}${v.notaPrincipal.oitava} (+${v.distanciaSemitons})`,
                ),
              ].join(" · ")}
            </p>
          )}
        </section>
      )}
    </>
  )

  if (semPainel) return conteudo
  return (
    <PainelMochila
      title="Afinador"
      detail="Afinação padrão do violão · E A D G B E"
      icon="tuner"
    >
      {conteudo}
    </PainelMochila>
  )
}

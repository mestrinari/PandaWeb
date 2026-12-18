import { useEffect, useState } from "react";
import { detectarFrequenciaAutocorrelacao } from "../../../componentes/afinador/afinador.ts";
import PainelMochila from "../PainelMochila";

const CORDAS = [
  ["E2", 82.41],
  ["A2", 110],
  ["D3", 146.83],
  ["G3", 196],
  ["B3", 246.94],
  ["E4", 329.63],
] as const;

export default function AfinadorMochila() {
  const [target, setTarget] = useState("Auto");
  const [listening, setListening] = useState(false);
  const [hz, setHz] = useState<number | null>(null);
  const [confianca, setConfianca] = useState<number>(0);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!listening) return;
    let disposed = false;
    let stream: MediaStream | undefined;
    let context: AudioContext | undefined;
    let timer = 0;

    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        });
        if (disposed) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        context = new AudioContext();
        await context.resume();
        if (disposed) return;
        const node = context.createAnalyser();
        node.fftSize = 4096;
        const samples = new Float32Array(node.fftSize);
        context.createMediaStreamSource(stream).connect(node);
        const sampleRate = context.sampleRate;
        timer = window.setInterval(() => {
          node.getFloatTimeDomainData(samples);
          const leitura = detectarFrequenciaAutocorrelacao(samples, sampleRate, 65, 375, 0.012);
          setHz(leitura?.frequencia ?? null);
          setConfianca(leitura?.confianca ?? 0);
        }, 130);
      } catch {
        if (!disposed) {
          setError("Microfone indisponível. Confira a permissão e tente novamente.");
          setListening(false);
        }
      }
    }

    void start();
    return () => {
      disposed = true;
      clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
      if (context) void context.close();
    };
  }, [listening]);

  const closest =
    CORDAS.find((s) => s[0] === target) ??
    (hz
      ? CORDAS.reduce((a, b) =>
          Math.abs(Math.log(hz / a[1])) < Math.abs(Math.log(hz / b[1])) ? a : b,
        )
      : null);
  const cents = hz && closest ? Math.round(1200 * Math.log2(hz / closest[1])) : null;

  return (
    <PainelMochila title="Afinador" detail="Afinação padrão do violão · E A D G B E" icon="tuner">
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
            {Math.abs(cents) <= 5
              ? "Afinado!"
              : cents < 0
                ? "Aperte a corda"
                : "Afrouxe a corda"}
          </p>
        )}
      </div>

      <div className="mochila-row-wrap" aria-label="Corda alvo">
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
          setError("");
          setHz(null);
          setConfianca(0);
          setListening(!listening);
        }}
      >
        {listening ? "Desligar microfone" : "Ativar microfone"}
      </button>
      {error && (
        <p role="alert" className="mochila-alerta">
          {error}
        </p>
      )}
    </PainelMochila>
  );
}

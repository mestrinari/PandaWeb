import { useEffect, useRef, useState } from "react";
import { Abas, Icon, useFocoDoModulo, type Aba } from "../../compartilhado/ui";
import ForestArt from "./ForestArt";
import PainelMochila from "./PainelMochila";
import "./mochila.css";

const ABAS_MOCHILA: readonly Aba[] = [
  { nome: "Treino", icon: "tuner", meta: "Afinador e metrônomo" },
  { nome: "Anotação", icon: "file", meta: "Rascunho de sessão" },
  { nome: "Livro de teoria", icon: "notes", meta: "Escalas, acordes e intervalos" },
  { nome: "Exercícios", icon: "lab", meta: "Fichas e PDF" },
  { nome: "Plano de estudo", icon: "list", meta: "Checklist de treino" },
];

function useSession<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = sessionStorage.getItem(`mochila-${key}`);
      return saved ? (JSON.parse(saved) as T) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem(`mochila-${key}`, JSON.stringify(value));
    } catch {
      /* storage unavailable */
    }
  }, [key, value]);
  return [value, setValue] as const;
}

const strings = [
  ["E2", 82.41],
  ["A2", 110],
  ["D3", 146.83],
  ["G3", 196],
  ["B3", 246.94],
  ["E4", 329.63],
] as const;

function estimatePitch(samples: Float32Array, rate: number) {
  const span = 1024;
  let power = 0;
  for (let i = 0; i < span; i++) power += samples[i] ** 2;
  if (power / span < 0.00016) return null;
  const min = Math.floor(rate / 375);
  const max = Math.min(samples.length - span, Math.ceil(rate / 65));
  if (min >= max) return null;
  const scores = Array.from({ length: max + 1 }, (_, lag) => {
    if (lag < min - 1) return 0;
    let cross = 0;
    let other = 0;
    for (let i = 0; i < span; i++) {
      const b = samples[i + lag];
      cross += samples[i] * b;
      other += b * b;
    }
    return cross / Math.sqrt(power * other || 1);
  });
  for (let lag = min; lag < max; lag++) {
    const [a, b, c] = scores.slice(lag - 1, lag + 2);
    if (b > 0.8 && b >= a && b > c) {
      return rate / (lag + (0.5 * (a - c)) / (a - 2 * b + c));
    }
  }
  return null;
}

function Tuner() {
  const [target, setTarget] = useState("Auto");
  const [listening, setListening] = useState(false);
  const [hz, setHz] = useState<number | null>(null);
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
          setHz(estimatePitch(samples, sampleRate));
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
    strings.find((s) => s[0] === target) ??
    (hz
      ? strings.reduce((a, b) =>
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
            ? `${hz.toFixed(2)} Hz · ${cents! > 0 ? "+" : ""}${cents} cents`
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
        {["Auto", ...strings.map((x) => x[0])].map((s) => (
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

function Metronome() {
  const [bpm, setBpm] = useState(88);
  const [meter, setMeter] = useState(4);
  const [beat, setBeat] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const lastTap = useRef(0);

  useEffect(() => () => {
    if (audio.current) void audio.current.close();
  }, []);

  useEffect(() => {
    if (!playing || !audio.current) return;
    const ctx = audio.current;
    let cursor = ctx.currentTime + 0.03;
    let count = 0;
    const pending = new Set<number>();
    const active = new Set<OscillatorNode>();

    function schedule() {
      while (cursor < ctx.currentTime + 0.1) {
        const step = count++ % meter;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = step === 0 ? 1050 : 680;
        gain.gain.setValueAtTime(0.19, cursor);
        gain.gain.exponentialRampToValueAtTime(0.001, cursor + 0.055);
        osc.connect(gain).connect(ctx.destination);
        osc.start(cursor);
        osc.stop(cursor + 0.06);
        active.add(osc);
        osc.onended = () => {
          active.delete(osc);
          osc.disconnect();
          gain.disconnect();
        };
        const id = window.setTimeout(() => {
          pending.delete(id);
          setBeat(step);
        }, Math.max(0, (cursor - ctx.currentTime) * 1000));
        pending.add(id);
        cursor += 60 / bpm;
      }
    }

    schedule();
    const timer = window.setInterval(schedule, 25);
    return () => {
      clearInterval(timer);
      pending.forEach(clearTimeout);
      active.forEach((osc) => {
        try {
          osc.stop();
        } catch {
          /* already ended */
        }
      });
    };
  }, [playing, bpm, meter]);

  const change = (n: number) => setBpm(Math.max(35, Math.min(220, n)));

  return (
    <PainelMochila
      title="Metrônomo"
      detail="Um clique de cada vez. Até o bambu entra no ritmo."
      icon="rhythm"
    >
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
            <p className="mochila-sub" style={{ marginTop: 2 }}>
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
        <div className="mochila-beats" aria-label={`Pulso ${playing ? beat + 1 : 0} de ${meter}`}>
          {Array.from({ length: meter }, (_, i) => (
            <span
              key={i}
              className={`mochila-beat ${playing && i === beat ? "mochila-beat--ativo" : ""}`}
            />
          ))}
        </div>
      </div>

      <div className="mochila-row-wrap" style={{ alignItems: "flex-end" }}>
        <label className="mochila-label" style={{ minWidth: 112, flex: 1 }}>
          Compasso
          <select
            className="mochila-input"
            value={meter}
            onChange={(e) => setMeter(+e.target.value)}
          >
            {[2, 3, 4, 6].map((x) => (
              <option value={x} key={x}>
                {x}/4
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="mochila-btn"
          onClick={() => {
            const now = performance.now();
            const gap = now - lastTap.current;
            if (lastTap.current && gap >= 272 && gap <= 1715) change(Math.round(60000 / gap));
            lastTap.current = now;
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
            setPlaying(false);
            setBeat(-1);
            return;
          }
          audio.current ??= new AudioContext();
          await audio.current.resume();
          setPlaying(true);
        }}
      >
        {playing ? "■ Parar metrônomo" : "▶ Iniciar metrônomo"}
      </button>
    </PainelMochila>
  );
}

const notes = ["Dó", "Dó♯", "Ré", "Ré♯", "Mi", "Fá", "Fá♯", "Sol", "Sol♯", "Lá", "Lá♯", "Si"];
const enharmonic: Record<string, number> = {
  Dó: 0,
  Ré: 2,
  Mi: 4,
  Fá: 5,
  Sol: 7,
  Lá: 9,
  Si: 11,
};
const scales = {
  Maior: [0, 2, 4, 5, 7, 9, 11],
  "Menor natural": [0, 2, 3, 5, 7, 8, 10],
  "Pentatônica maior": [0, 2, 4, 7, 9],
  "Pentatônica menor": [0, 3, 5, 7, 10],
  "Menor harmônica": [0, 2, 3, 5, 7, 8, 11],
};
const chords = {
  Maior: [0, 4, 7],
  Menor: [0, 3, 7],
  "Dominante (7)": [0, 4, 7, 10],
  "Maior com sétima (maj7)": [0, 4, 7, 11],
  Diminuto: [0, 3, 6],
};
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
];
const diatonic = Object.keys(enharmonic);

function spell(root: string, offset: number, degree: number) {
  const note = diatonic[(diatonic.indexOf(root.replace("♯", "")) + degree) % 7];
  const delta = ((notes.indexOf(root) + offset - enharmonic[note] + 18) % 12) - 6;
  return note + (delta > 0 ? "♯".repeat(delta) : "♭".repeat(-delta));
}

function Theory() {
  const [root, setRoot] = useSession("root", "Dó");
  const [scale, setScale] = useSession<keyof typeof scales>("scale", "Maior");
  const [chord, setChord] = useSession<keyof typeof chords>("chord", "Maior");
  const [interval, setIntervalChoice] = useSession("interval", "Quinta justa");
  const i = intervals.indexOf(interval);

  const cards = [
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
  ] as const;

  return (
    <PainelMochila
      title="Livro de teoria"
      detail="Escolha a tônica e veja como as notas se encaixam."
      icon="notes"
    >
      <div className="mochila-grid-4">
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
          <label key={f.name} className="mochila-label">
            {f.name}
            <select
              className="mochila-input"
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

      <div className="mochila-grid-3" aria-live="polite">
        {cards.map(([type, title, list, detail]) => (
          <article key={type} className="mochila-card">
            <span className="mochila-eyebrow">{type}</span>
            <h3>{title}</h3>
            <div className="mochila-notes-row">
              {list.map((n, j) => (
                <span
                  key={j}
                  className={`mochila-note-pill ${j === 0 ? "mochila-note-pill--root" : ""}`}
                >
                  {n}
                </span>
              ))}
            </div>
            <p className="mochila-nota-rodape">{detail}</p>
          </article>
        ))}
      </div>
    </PainelMochila>
  );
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
];

function downloadPdf(ex: (typeof exercises)[number]) {
  const clean = (s: string) =>
    s
      .replaceAll("–", "-")
      .replaceAll("↓", "B")
      .replaceAll("↑", "C")
      .replace(/[^\u0020-\u00ff]/g, "")
      .replace(/[()\\]/g, "\\$&");
  const wrap = (s: string) =>
    s.split(" ").reduce<string[]>((lines, word) => {
      const last = lines.at(-1) ?? "";
      if (!lines.length || last.length + word.length > 75) lines.push(word);
      else lines[lines.length - 1] = `${last} ${word}`;
      return lines;
    }, []);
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
  ];
  const stream = `BT /F1 13 Tf 18 TL 50 778 Td ${lines
    .map((s, j) => `${j ? "T* " : ""}(${clean(s)}) Tj`)
    .join("\n")} ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((obj, j) => {
    const at = pdf.length;
    pdf += `${j + 1} 0 obj\n${obj}\nendobj\n`;
    return at;
  });
  const pointer = pdf.length;
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets
    .map((n) => `${String(n).padStart(10, "0")} 00000 n \n`)
    .join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${pointer}\n%%EOF\n`;
  const url = URL.createObjectURL(
    new Blob([Uint8Array.from(pdf, (c) => c.charCodeAt(0))], { type: "application/pdf" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `${ex.title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/gi, "-")
    .toLowerCase()
    .replace(/-$/, "")}.pdf`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function Exercises() {
  const [selected, setSelected] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const ex = exercises[selected];

  return (
    <PainelMochila
      title="Exercícios"
      detail="Escolha uma ficha para ver o passo a passo e baixar o PDF."
      icon="lab"
    >
      <div className="mochila-grid-3" style={{ marginTop: 0 }}>
        {exercises.map((item, j) => (
          <button
            key={item.title}
            type="button"
            onClick={() => {
              setSelected(j);
              dialog.current?.showModal();
            }}
            className="mochila-ex-card"
          >
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8 }}>
              <span className="mochila-eyebrow">{item.category}</span>
              <span style={{ fontSize: "0.875rem", color: "#526652" }}>{item.time}</span>
            </div>
            <strong>{item.title}</strong>
            <span style={{ display: "block", marginTop: 4, fontSize: "0.875rem", color: "#526652" }}>
              {item.intro}
            </span>
            <span style={{ display: "block", marginTop: 12, fontSize: "0.875rem", fontWeight: 700 }}>
              Ver exercício →
            </span>
          </button>
        ))}
      </div>

      <dialog ref={dialog} aria-labelledby="ex-title" className="mochila-dialog">
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16 }}>
          <div>
            <span className="mochila-eyebrow">
              {ex.category} · {ex.time}
            </span>
            <h3 id="ex-title" style={{ margin: "4px 0 0", fontFamily: "Georgia, serif", fontSize: "1.75rem" }}>
              {ex.title}
            </h3>
          </div>
          <button
            type="button"
            aria-label="Fechar exercício"
            className="mochila-btn"
            onClick={() => dialog.current?.close()}
          >
            ×
          </button>
        </div>
        <p style={{ marginTop: 12, fontSize: "0.9rem" }}>{ex.intro}</p>
        <p style={{ margin: "16px 0", borderRadius: 12, background: "#e9eedb", padding: 12, fontSize: "0.9rem", fontWeight: 700 }}>
          {ex.example}
        </p>
        <ol style={{ marginBottom: 20, paddingLeft: 20, fontSize: "0.9rem", display: "grid", gap: 8 }}>
          {ex.steps.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ol>
        <button
          type="button"
          className="mochila-btn mochila-btn--primario"
          onClick={() => downloadPdf(ex)}
        >
          Baixar PDF ↓
        </button>
      </dialog>
    </PainelMochila>
  );
}

function Anotacao() {
  const [text, setText] = useSession("notes", "");
  const [title, setTitle] = useSession("title", "");

  return (
    <PainelMochila
      title="Anotação"
      detail="Guarde ideias de riffs, dúvidas ou o que funcionou no último ensaio."
      icon="file"
    >
      <label className="mochila-label" style={{ marginBottom: 16 }}>
        Título
        <input
          className="mochila-input"
          placeholder="Ex.: Ideias para o próximo ensaio"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <label className="mochila-label">
        Minhas anotações
        <textarea
          className="mochila-textarea"
          placeholder="O que descobri hoje no violão?"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <p className="mochila-nota-rodape">Rascunho salvo nesta sessão do navegador.</p>
    </PainelMochila>
  );
}

function StudyPlan() {
  const [items, setItems] = useSession("plan", [
    { id: 1, name: "Afinar e aquecer · 5 min", done: false },
    { id: 2, name: "Praticar trocas de acordes · 10 min", done: false },
    { id: 3, name: "Tocar uma música do início ao fim · 10 min", done: false },
  ]);
  const [draft, setDraft] = useState("");
  const done = items.filter((x) => x.done).length;

  return (
    <PainelMochila
      title="Plano de estudo"
      detail="Divida o treino em passos pequenos e marque o que já praticou."
      icon="list"
    >
      <div className="mochila-progress-box">
        <label className="mochila-label" htmlFor="study-progress">
          {done} de {items.length} atividades concluídas
        </label>
        <progress
          id="study-progress"
          className="mochila-progress"
          max={items.length || 1}
          value={done}
        />
      </div>

      <ul className="mochila-plan-list">
        {items.map((item) => (
          <li key={item.id} className="mochila-plan-item">
            <label className="mochila-plan-label">
              <input
                type="checkbox"
                checked={item.done}
                onChange={() =>
                  setItems((old) =>
                    old.map((x) => (x.id === item.id ? { ...x, done: !x.done } : x)),
                  )
                }
              />
              <span className={item.done ? "mochila-plan-done" : ""}>{item.name}</span>
            </label>
            <button
              type="button"
              className="mochila-btn mochila-btn--compacto"
              aria-label={`Remover ${item.name}`}
              onClick={() => setItems((old) => old.filter((x) => x.id !== item.id))}
            >
              ×
            </button>
          </li>
        ))}
      </ul>

      <form
        className="mochila-row-wrap"
        style={{ alignItems: "flex-end" }}
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          setItems((old) => [...old, { id: Date.now(), name: draft.trim(), done: false }]);
          setDraft("");
        }}
      >
        <label className="mochila-label" style={{ minWidth: 180, flex: 1 }}>
          Nova atividade
          <input
            className="mochila-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Ex.: Praticar pentatônica · 8 min"
            required
          />
        </label>
        <button
          type="submit"
          className="mochila-btn mochila-btn--primario"
          disabled={!draft.trim()}
        >
          Adicionar
        </button>
      </form>
      <p className="mochila-nota-rodape">Plano salvo nesta sessão do navegador.</p>
    </PainelMochila>
  );
}

export default function Mochila({ onClose }: { onClose: () => void }) {
  const focoRef = useFocoDoModulo();
  const [abaAtiva, setAbaAtiva] = useState<string>("Treino");

  return (
    <main ref={focoRef} className="mochila-shell" aria-label="Mochila" tabIndex={-1}>
      <header className="mochila-header">
        <div className="mochila-header-inner">
          <div className="mochila-brand">
            <div className="mochila-brand-icon" aria-hidden>
              <Icon name="folder" size={22} />
            </div>
            <div>
              <strong>Mochila</strong>
              <span>Estudo musical</span>
            </div>
          </div>
          <button
            type="button"
            className="mochila-btn"
            aria-label="Voltar à clareira"
            onClick={onClose}
          >
            ← Voltar à clareira
          </button>
        </div>
      </header>

      <div className="mochila-container">
        <section className="mochila-hero">
          <div className="mochila-hero-copy">
            <span className="mochila-hero-kicker">◆ &nbsp; Clareira de estudo</span>
            <h1>Mochila</h1>
            <p>Afine o violão, tire um riff do papel e organize seu próximo treino.</p>
          </div>
          <div className="mochila-hero-art">
            <ForestArt />
          </div>
        </section>

        <Abas
          id="mochila-abas"
          nome="Ferramentas da Mochila"
          classe="mochila-abas"
          ativa={abaAtiva}
          mudar={setAbaAtiva}
          itens={ABAS_MOCHILA}
        />

        <section role="tabpanel" aria-label={abaAtiva}>
          {abaAtiva === "Treino" && (
            <div className="mochila-grid-2">
              <Tuner />
              <Metronome />
            </div>
          )}
          {abaAtiva === "Anotação" && <Anotacao />}
          {abaAtiva === "Livro de teoria" && <Theory />}
          {abaAtiva === "Exercícios" && <Exercises />}
          {abaAtiva === "Plano de estudo" && <StudyPlan />}
        </section>
      </div>
    </main>
  );
}

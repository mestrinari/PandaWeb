import { useState } from "react";
import { createFetch, type Transport } from "../../../api/kubb/.kubb/client";
import { getApiV1NotasPorNome } from "../../../api/kubb/clients/getApiV1NotasPorNome";
import type { RespostaListaNotasDto } from "../../../api/kubb/types/RespostaListaNotasDto";
import PainelMochila from "../PainelMochila";
import {
  ACORDES,
  ESCALAS,
  INTERVALOS,
  NOTAS,
  NOTAS_PARA_CIFRA,
  construirAcorde,
  construirEscala,
  construirIntervalo,
  frequenciaPorMidi,
  notaParaSemitom,
  tocarSequenciaWebAudio,
  type NomeAcorde,
  type NomeEscala,
} from "../dados/teoria";
import { TEORIA_INICIAL, esquemaTeoriaMochila } from "../persistencia/esquemas";
import { usePersistenciaMochila } from "../persistencia/usePersistenciaMochila";
import { NOMES_NOTAS, NOMES_NOTAS_PT } from "@/componentes/afinador/afinador";

function criarTransporteSimuladoNotas(notaPt: string): Transport {
  const semitom = notaParaSemitom(notaPt);
  const cifra = NOTAS_PARA_CIFRA[notaPt] ?? "C";
  const oitavas = [3, 4, 5];

  return async (request) => {
    const payload: RespostaListaNotasDto = {
      referenciaHz: 440,
      itens: oitavas.map((oitava, indice) => {
        const midi = (oitava + 1) * 12 + semitom;
        return {
          id: indice + 1,
          nome: `${notaPt}${oitava}`,
          cifra: `${cifra}${oitava}`,
          midi,
          hz: frequenciaPorMidi(midi, 440),
          oitava,
        };
      }),
    };
    const nativeRequest = new Request(request.url, { method: request.method });
    const response = new Response(JSON.stringify(payload), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
    return { webResponse: response, request: nativeRequest, response };
  };
}

export default function TeoriaTab() {
  const { valor: teoria, atualizar: atualizarTeoria } = usePersistenciaMochila(
    "mochila/teoria",
    esquemaTeoriaMochila,
    TEORIA_INICIAL,
  );
  const [modoKubb, setModoKubb] = useState<"simulado" | "real">("simulado");
  const [urlApi, setUrlApi] = useState("https://localhost:7174");
  const [consultandoKubb, setConsultandoKubb] = useState(false);
  const [resultadoKubb, setResultadoKubb] = useState<RespostaListaNotasDto | null>(null);
  const [erroKubb, setErroKubb] = useState("");

  const root = (NOTAS as readonly string[]).includes(teoria.root) ? teoria.root : "DO";
  const scale = (teoria.scale in ESCALAS ? teoria.scale : "Maior") as NomeEscala;
  const chord = (teoria.chord in ACORDES ? teoria.chord : "Maior") as NomeAcorde;
  const interval = (INTERVALOS as readonly string[]).includes(teoria.interval)
    ? teoria.interval
    : "Quinta justa";

  const notasEscala = construirEscala(root, scale);
  const notasAcorde = construirAcorde(root, chord);
  const { notas: notasIntervalo, semitons } = construirIntervalo(root, interval);

  const cards = [
    {
      type: "Escala",
      title: `${root} · ${scale}`,
      list: notasEscala,
      detail: "Toque em ordem, da tônica até a última nota.",
      modoAudio: "sequencial" as const,
    },
    {
      type: "Acorde",
      title: `${root} · ${chord}`,
      list: notasAcorde,
      detail: "Estas são as notas que formam o acorde.",
      modoAudio: "simultaneo" as const,
    },
    {
      type: "Intervalo",
      title: interval,
      list: notasIntervalo,
      detail: `Distância de ${semitons} ${semitons === 1 ? "semitom" : "semitons"} a partir de ${root}.`,
      modoAudio: "sequencial" as const,
    },
  ];

  async function consultarNotaKubb() {
    setConsultandoKubb(true);
    setErroKubb("");
    try {
      const client =
        modoKubb === "simulado"
          ? createFetch({
              baseURL: "https://simulado.local",
              transport: criarTransporteSimuladoNotas(root),
            })
          : createFetch({ baseURL: urlApi.trim() || "https://localhost:7174" });

      const resposta = await getApiV1NotasPorNome({
        client,
        query: {
          nome: root.toUpperCase() as keyof typeof NOMES_NOTAS_PT,
        },
      });

      const dados = resposta.data;
      if (typeof dados === "string") {
        setErroKubb(dados || "Resposta textual inesperada da API.");
        setResultadoKubb(null);
      } else {
        setResultadoKubb(dados);
      }
    } catch (erro) {
      setResultadoKubb(null);
      setErroKubb(
        erro instanceof Error
          ? erro.message
          : "Não foi possível consultar a API de notas.",
      );
    } finally {
      setConsultandoKubb(false);
    }
  }

  return (
    <PainelMochila
      title="Livro de teoria"
      detail="Escolha a tônica, ouça as notas e consulte frequências via Kubb."
      icon="notes"
    >
      <div className="mochila-grid-4">
        {[
          {
            name: "Nota",
            options: [...NOTAS],
            value: root,
            set: (v: string) => atualizarTeoria((ant) => ({ ...ant, root: v })),
          },
          {
            name: "Escala",
            options: Object.keys(ESCALAS),
            value: scale,
            set: (s: string) => atualizarTeoria((ant) => ({ ...ant, scale: s })),
          },
          {
            name: "Acorde",
            options: Object.keys(ACORDES),
            value: chord,
            set: (s: string) => atualizarTeoria((ant) => ({ ...ant, chord: s })),
          },
          {
            name: "Intervalo",
            options: [...INTERVALOS],
            value: interval,
            set: (v: string) => atualizarTeoria((ant) => ({ ...ant, interval: v })),
          },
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
        {cards.map((card) => (
          <article key={card.type} className="mochila-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <span className="mochila-eyebrow">{card.type}</span>
              <button
                type="button"
                className="mochila-btn mochila-btn--compacto"
                aria-label={`Ouvir ${card.type}: ${card.title}`}
                onClick={() => void tocarSequenciaWebAudio(card.list, card.modoAudio)}
              >
                ▶ Ouvir
              </button>
            </div>
            <h3>{card.title}</h3>
            <div className="mochila-notes-row">
              {card.list.map((n, j) => (
                <span
                  key={j}
                  className={`mochila-note-pill ${j === 0 ? "mochila-note-pill--root" : ""}`}
                >
                  {n}
                </span>
              ))}
            </div>
            <p className="mochila-nota-rodape">{card.detail}</p>
          </article>
        ))}
      </div>

      <section className="mochila-kubb-box" aria-label="Consulta de notas via Kubb">
        <div className="mochila-row-wrap" style={{ marginTop: 0, justifyContent: "space-between" }}>
          <div>
            <span className="mochila-eyebrow">Integração Kubb + Zod</span>
            <p className="mochila-sub" style={{ marginTop: 4 }}>
              Consultar frequências e MIDI para <strong>{root}</strong> ({NOTAS_PARA_CIFRA[root]}) em{" "}
              <code>GET /api/v1/notas/por-nome</code>
            </p>
          </div>
          <div className="mochila-modo-bar" style={{ marginBottom: 0 }}>
            <button
              type="button"
              aria-pressed={modoKubb === "simulado"}
              className={`mochila-chip-modo ${
                modoKubb === "simulado" ? "mochila-chip-modo--ativo" : ""
              }`}
              onClick={() => setModoKubb("simulado")}
            >
              Simulado (Kubb + Zod)
            </button>
            <button
              type="button"
              aria-pressed={modoKubb === "real"}
              className={`mochila-chip-modo ${
                modoKubb === "real" ? "mochila-chip-modo--ativo" : ""
              }`}
              onClick={() => setModoKubb("real")}
            >
              API Real
            </button>
          </div>
        </div>

        <div className="mochila-row-wrap" style={{ alignItems: "flex-end" }}>
          {modoKubb === "real" && (
            <label className="mochila-label" style={{ minWidth: 220, flex: 1 }}>
              URL base da API
              <input
                className="mochila-input"
                value={urlApi}
                onChange={(e) => setUrlApi(e.target.value)}
                placeholder="https://localhost:7174"
              />
            </label>
          )}
          <button
            type="button"
            className="mochila-btn mochila-btn--primario"
            disabled={consultandoKubb}
            onClick={() => void consultarNotaKubb()}
          >
            {consultandoKubb ? "Consultando..." : "Consultar nota na API (Kubb)"}
          </button>
        </div>

        {erroKubb && (
          <p role="alert" className="mochila-alerta">
            {erroKubb}
          </p>
        )}

        {resultadoKubb && (
          <div className="mochila-kubb-grid" aria-live="polite">
            {resultadoKubb.itens.map((item) => (
              <div key={`${item.id}-${item.cifra}`} className="mochila-kubb-item">
                <strong>{item.cifra}</strong>
                <span>{item.nome}</span>
                <small>
                  MIDI {item.midi} · {item.hz} Hz · Oitava {item.oitava}
                </small>
              </div>
            ))}
          </div>
        )}
      </section>
    </PainelMochila>
  );
}

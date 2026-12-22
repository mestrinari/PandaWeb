import { useEffect, useState } from "react"

import type {
  AnaliseMusicalResponse,
  BlocoBasicPitch,
  BlocoChordino,
} from "../../api/harmonia/contrato"
import { Dialogo } from "../../compartilhado/Dialogo"
import { BotaoTutor as B } from "../../compartilhado/ui"
import { Section } from "./Paineis"

type AbaModal = "chordino" | "btc" | "basicPitch" | "comparacao" | "json"

function fmtTempo(segundos: number): string {
  const mins = Math.floor(segundos / 60)
  const secs = (segundos % 60).toFixed(2).padStart(5, "0")
  return `${String(mins).padStart(2, "0")}:${secs}`
}

function PainelSegmentos({ titulo, bloco }: { titulo: string; bloco?: BlocoChordino | null }) {
  if (!bloco) {
    return (
      <Section title={titulo}>
        <p className="harmonia-api-vazio">Bloco não retornado pela API.</p>
      </Section>
    )
  }

  return (
    <>
      <Section
        title={`Segmentos ${titulo}`}
        note={`${bloco.segmentos.length} segmento(s) · estado: ${bloco.estado}`}
      >
        {bloco.erro && (
          <p
            role="alert"
            className="harmonia-api-status erro"
          >
            {bloco.erro}
          </p>
        )}
        {bloco.segmentos.length === 0 ? (
          <p className="harmonia-api-vazio">Nenhum segmento retornado pelo {titulo}.</p>
        ) : (
          <div className="harmonia-api-tabela-wrap">
            <table className="soft-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Trecho</th>
                  <th>Rótulo original</th>
                  <th>Notas transcritas</th>
                </tr>
              </thead>
              <tbody>
                {bloco.segmentos.map((seg, idx) => (
                  <tr key={`${seg.inicio}-${seg.fim}-${idx}`}>
                    <td>{idx + 1}</td>
                    <td>
                      {fmtTempo(seg.inicio)}–{fmtTempo(seg.fim)}
                    </td>
                    <td>
                      <strong>{seg.rotuloOriginal}</strong>
                    </td>
                    <td>
                      {seg.notasTranscritas.length === 0 ? (
                        <span className="harmonia-api-vazio">Sem notas transcritas</span>
                      ) : (
                        <div className="harmonia-api-notas">
                          {seg.notasTranscritas.map((nota, nIdx) => (
                            <span
                              className="harmonia-api-nota-chip"
                              key={`${nota.notaOriginal}-${nota.midi}-${nota.inicio}-${nIdx}`}
                            >
                              <strong>{nota.notaOriginal}</strong>
                              <small>
                                MIDI {nota.midi} · oct {nota.oitava} · {fmtTempo(nota.inicio)}–
                                {fmtTempo(nota.fim)}
                              </small>
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
      {bloco.bruto !== null && bloco.bruto !== undefined && (
        <details className="t-accordion">
          <summary>Dados brutos ({titulo})</summary>
          <div className="accordion-body">
            <pre className="harmonia-api-json">
              {typeof bloco.bruto === "string" ? bloco.bruto : JSON.stringify(bloco.bruto, null, 2)}
            </pre>
          </div>
        </details>
      )}
    </>
  )
}

function PainelBasicPitch({ bloco }: { bloco?: BlocoBasicPitch | null }) {
  if (!bloco) {
    return (
      <Section title="Basic Pitch">
        <p className="harmonia-api-vazio">Bloco Basic Pitch não retornado pela API.</p>
      </Section>
    )
  }

  return (
    <>
      <Section
        title="Notas Basic Pitch"
        note={`${bloco.notas.length} nota(s) · estado: ${bloco.estado}`}
      >
        {bloco.erro && (
          <p
            role="alert"
            className="harmonia-api-status erro"
          >
            {bloco.erro}
          </p>
        )}
        {bloco.notas.length === 0 ? (
          <p className="harmonia-api-vazio">Nenhuma nota retornada pelo Basic Pitch.</p>
        ) : (
          <div className="harmonia-api-tabela-wrap">
            <table className="soft-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Nota</th>
                  <th>MIDI</th>
                  <th>Oitava</th>
                  <th>Trecho</th>
                </tr>
              </thead>
              <tbody>
                {bloco.notas.map((nota, idx) => (
                  <tr key={`${nota.notaOriginal}-${nota.midi}-${nota.inicio}-${idx}`}>
                    <td>{idx + 1}</td>
                    <td>
                      <strong>{nota.notaOriginal}</strong>
                    </td>
                    <td>{nota.midi}</td>
                    <td>{nota.oitava}</td>
                    <td>
                      {fmtTempo(nota.inicio)}–{fmtTempo(nota.fim)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
      {bloco.bruto !== null && bloco.bruto !== undefined && (
        <details className="t-accordion">
          <summary>Dados brutos (Basic Pitch)</summary>
          <div className="accordion-body">
            <pre className="harmonia-api-json">
              {typeof bloco.bruto === "string" ? bloco.bruto : JSON.stringify(bloco.bruto, null, 2)}
            </pre>
          </div>
        </details>
      )}
    </>
  )
}

export default function HarmoniaApiModal({
  resultado,
  nomeTake,
  onClose,
}: {
  resultado: AnaliseMusicalResponse
  nomeTake?: string
  onClose: () => void
}) {
  const [aba, setAba] = useState<AbaModal>("chordino")
  const [copiado, setCopiado] = useState(false)

  useEffect(() => {
    if (!copiado) return
    const timer = setTimeout(() => setCopiado(false), 2000)
    return () => clearTimeout(timer)
  }, [copiado])

  async function copiarJson() {
    if (!navigator.clipboard?.writeText) return
    try {
      await navigator.clipboard.writeText(JSON.stringify(resultado, null, 2))
      setCopiado(true)
    } catch {
      // Clipboard indisponível no contexto atual.
    }
  }

  const abas: { id: AbaModal; rotulo: string }[] = [
    { id: "chordino", rotulo: "Chordino" },
    { id: "btc", rotulo: "BTC" },
    { id: "basicPitch", rotulo: "Basic Pitch" },
    { id: "comparacao", rotulo: "Comparação" },
    { id: "json", rotulo: "JSON" },
  ]

  return (
    <Dialogo
      tema="bambu"
      wide
      title="Análise de Harmonia (API)"
      subtitle={nomeTake ? `${nomeTake} · ID ${resultado.analiseId}` : `ID ${resultado.analiseId}`}
      onClose={onClose}
      footer={
        <>
          <B onClick={() => void copiarJson()}>{copiado ? "JSON copiado" : "Copiar JSON"}</B>
          <span />
          <B
            primary
            onClick={onClose}
          >
            Fechar
          </B>
        </>
      }
    >
      <div className="harmonia-api-modal">
        <div className="summary-strip harmonia-api-resumo">
          <div>
            <small>REFERÊNCIA</small>
            <strong>{resultado.referencia.tonalidade || "—"}</strong>
            <span>Versão {resultado.referencia.versao}</span>
          </div>
          <div>
            <small>ANÁLISE</small>
            <strong>{resultado.estado}</strong>
            <span className="harmonia-api-id">{resultado.analiseId}</span>
          </div>
          <div>
            <small>CHORDINO</small>
            <strong>{resultado.chordino.estado}</strong>
            <span>
              {resultado.chordino.erro
                ? `Erro: ${resultado.chordino.erro}`
                : `${resultado.chordino.segmentos.length} segmento(s)`}
            </span>
          </div>
          <div>
            <small>BTC</small>
            <strong>{resultado.btc?.estado ?? "—"}</strong>
            <span>
              {resultado.btc?.erro
                ? `Erro: ${resultado.btc.erro}`
                : `${resultado.btc?.segmentos.length ?? 0} segmento(s)`}
            </span>
          </div>
          <div>
            <small>BASIC PITCH</small>
            <strong>{resultado.basicPitch?.estado ?? "—"}</strong>
            <span>
              {resultado.basicPitch?.erro
                ? `Erro: ${resultado.basicPitch.erro}`
                : `${resultado.basicPitch?.notas.length ?? 0} nota(s)`}
            </span>
          </div>
        </div>

        <div
          className="harmonia-api-tabs"
          role="tablist"
          aria-label="Blocos da resposta da API"
        >
          {abas.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={aba === item.id}
              className={aba === item.id ? "active" : ""}
              onClick={() => setAba(item.id)}
            >
              {item.rotulo}
            </button>
          ))}
        </div>

        {aba === "chordino" && (
          <PainelSegmentos
            titulo="Chordino"
            bloco={resultado.chordino}
          />
        )}
        {aba === "btc" && (
          <PainelSegmentos
            titulo="BTC"
            bloco={resultado.btc}
          />
        )}
        {aba === "basicPitch" && <PainelBasicPitch bloco={resultado.basicPitch} />}
        {aba === "comparacao" && (
          <Section title="Comparação entre motores">
            {typeof resultado.comparacao === "string" && resultado.comparacao.trim() ? (
              <pre className="harmonia-api-texto">{resultado.comparacao}</pre>
            ) : resultado.comparacao && typeof resultado.comparacao === "object" ? (
              <pre className="harmonia-api-json">
                {JSON.stringify(resultado.comparacao, null, 2)}
              </pre>
            ) : (
              <p className="harmonia-api-vazio">Nenhuma comparação retornada.</p>
            )}
          </Section>
        )}
        {aba === "json" && (
          <Section
            title="JSON bruto da resposta"
            note={resultado.analiseId}
          >
            <pre className="harmonia-api-json">{JSON.stringify(resultado, null, 2)}</pre>
          </Section>
        )}
      </div>
    </Dialogo>
  )
}

import { useEffect, useState } from "react";
import type { AnaliseMusicalResponse } from "../../api/harmonia/contrato";
import { Dialogo } from "../../compartilhado/Dialogo";
import { BotaoTutor as B } from "../../compartilhado/ui";
import { Section } from "./Paineis";

function fmtTempo(segundos: number): string {
  const mins = Math.floor(segundos / 60);
  const secs = (segundos % 60).toFixed(2).padStart(5, "0");
  return `${String(mins).padStart(2, "0")}:${secs}`;
}

export default function HarmoniaApiModal({
  resultado,
  nomeTake,
  onClose,
}: {
  resultado: AnaliseMusicalResponse;
  nomeTake?: string;
  onClose: () => void;
}) {
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    if (!copiado) return;
    const timer = setTimeout(() => setCopiado(false), 2000);
    return () => clearTimeout(timer);
  }, [copiado]);

  async function copiarJson() {
    if (!navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(resultado, null, 2));
      setCopiado(true);
    } catch {
      // Clipboard indisponível no contexto atual.
    }
  }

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
          <B primary onClick={onClose}>
            Fechar
          </B>
        </>
      }
    >
      <div className="harmonia-api-modal">
        <div className="summary-strip">
          <div>
            <small>REFERÊNCIA</small>
            <strong>{resultado.referencia.tonalidade}</strong>
            <span>Versão {resultado.referencia.versao}</span>
          </div>
          <div>
            <small>ESTADO DA ANÁLISE</small>
            <strong>{resultado.estado}</strong>
            <span className="harmonia-api-id">{resultado.analiseId}</span>
          </div>
          <div>
            <small>CHORDINO</small>
            <strong>{resultado.chordino.estado}</strong>
            <span>{resultado.chordino.segmentos.length} segmento(s)</span>
          </div>
        </div>

        <Section
          title="Segmentos Chordino"
          note={`${resultado.chordino.segmentos.length} segmento(s) com notas transcritas`}
        >
          {resultado.chordino.segmentos.length === 0 ? (
            <p className="harmonia-api-vazio">Nenhum segmento retornado pelo Chordino.</p>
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
                  {resultado.chordino.segmentos.map((seg, idx) => (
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
                                  MIDI {nota.midi} · oct {nota.oitava} · {fmtTempo(nota.inicio)}–{fmtTempo(nota.fim)}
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

        <details className="t-accordion">
          <summary>
            JSON bruto da resposta <span>{resultado.analiseId}</span>
          </summary>
          <div className="accordion-body">
            <pre className="harmonia-api-json">{JSON.stringify(resultado, null, 2)}</pre>
          </div>
        </details>
      </div>
    </Dialogo>
  );
}

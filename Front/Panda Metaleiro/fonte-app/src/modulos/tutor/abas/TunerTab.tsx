import { useState } from "react"

import { jobMusicaTerminal } from "../../../api/musica/contrato"
import { cordas, medirAfinacao, nomeNota } from "../../../audio/afinador/pitch"
import { useAfinador } from "../../../audio/afinador/useAfinador"
import { type SessaoAudio } from "../../../audio/sessao/SessaoAudio"
import { useEstadoAudio } from "../../../audio/sessao/useSessaoAudio"
import { Medidor } from "../../../audio/visualizacao/Medidor"
import { BotaoTutor as B, CampoTutor as F, Icon as G } from "../../../compartilhado/ui"
import { Section } from "../Paineis"
import type { useAnaliseMusical } from "../useAnaliseMusical"

export default function TunerTab({
  sessao,
  dispositivo,
  analise,
}: {
  sessao: SessaoAudio
  dispositivo: string
  analise?: ReturnType<typeof useAnaliseMusical>
}) {
  const take = useEstadoAudio(sessao).take
  const jobTuner = analise?.jobsAtivos.tuner
  const rodandoTuner = Boolean(jobTuner && !jobMusicaTerminal(jobTuner))
  const resultadoNeural = analise?.resultados?.tuner
  const erroNeural = analise?.erros.tuner
  const afinador = useAfinador(sessao)
  const [corda, setCorda] = useState("")
  const [referencia, setReferencia] = useState("440")
  const valor = Number(referencia)
  const valida = valor >= 415 && valor <= 466
  const medicao = afinador.amostra
    ? medirAfinacao(afinador.amostra, valida ? valor : 440, corda ? Number(corda) : null)
    : null
  const cents = medicao ? Math.round(medicao.cents) : null
  const ativo = afinador.fase === "ativo"
  const aguardando = afinador.fase === "permissao"
  const orientacao =
    cents === null
      ? ativo
        ? "Aguardando nota estável"
        : "Afinador desligado"
      : Math.abs(cents) <= 5
        ? "Corda afinada"
        : cents < 0
          ? "Suba a afinação"
          : "Baixe a afinação"
  return (
    <div className="tab-grid tuner-grid">
      <Section
        title="Afinador ao vivo"
        note="Estimador monofônico local"
        className="tuner-stage"
      >
        <div className="live-actions">
          <B
            primary
            icon={ativo ? "stop" : "play"}
            onClick={
              ativo || aguardando ? afinador.parar : () => void afinador.iniciar(dispositivo)
            }
          >
            {ativo
              ? "Parar afinador"
              : aguardando
                ? "Cancelar acesso ao microfone"
                : "Iniciar afinador ao vivo"}
          </B>
          <F label="Corda">
            <select
              value={corda}
              onChange={(e) => setCorda(e.target.value)}
            >
              <option value="">Automática</option>
              {cordas.map((midi) => (
                <option
                  key={midi}
                  value={midi}
                >
                  {nomeNota(midi)}
                </option>
              ))}
            </select>
          </F>
          <F label="Referência A4 (Hz)">
            <input
              type="number"
              min={415}
              max={466}
              step={1}
              value={referencia}
              aria-invalid={!valida}
              onChange={(e) => setReferencia(e.target.value)}
              onBlur={() => {
                if (!valida) setReferencia("440")
              }}
            />
          </F>
        </div>
        {afinador.mensagem && (
          <p role={afinador.fase === "erro" ? "alert" : "status"}>{afinador.mensagem}</p>
        )}
        <div className="note-orbit">
          <span className="note-string">CORDA</span>
          <strong>{medicao?.nota || "—"}</strong>
          <em>{orientacao}</em>
          <i className="orbit-leaf left" />
          <i className="orbit-leaf right" />
        </div>
        <div className="pitch-reading">
          <strong>
            {medicao ? medicao.hz.toFixed(2) : "—"} <small>Hz</small>
          </strong>
          <span className="cent-value">
            {cents ?? "—"} <small>cents</small>
          </span>
        </div>
        <div
          className="cent-meter"
          aria-hidden="true"
        >
          <div className="cent-labels">
            <span>−50</span>
            <span>−25</span>
            <b>AFINADO</b>
            <span>+25</span>
            <span>+50</span>
          </div>
          <div className="cent-track">
            <i className="flat-zone" />
            <i className="sweet-zone" />
            <i className="sharp-zone" />
            {cents !== null && <b style={{ left: `${Math.max(0, Math.min(100, 50 + cents))}%` }} />}
          </div>
        </div>
      </Section>
      <div className="side-stack">
        <Section title="Sinal do microfone">
          <Medidor no={afinador.no} />
          <div className="engine-result">
            <span>Confiança</span>
            <strong>{medicao ? `${Math.round(medicao.confianca * 100)}%` : "—"}</strong>
          </div>
        </Section>
        <Section title="Ajuste da corda">
          <div className="tuning-advice">
            <G name="leaf" />
            <p>{orientacao}. Abafe as outras cordas durante a leitura.</p>
          </div>
        </Section>
        <Section
          title="Análise neural do take"
          note="SwiftF0 + PESTO (pós-take)"
        >
          <div className="live-actions">
            <B
              primary
              disabled={!analise?.disponivel || !take || rodandoTuner}
              onClick={() => void analise?.executar("tuner")}
            >
              {rodandoTuner ? "Analisando take…" : "Analisar take (SwiftF0 + PESTO)"}
            </B>
            {rodandoTuner && <B onClick={() => void analise?.cancelar("tuner")}>Cancelar</B>}
          </div>
          {erroNeural && <p role="alert">{erroNeural}</p>}
          {resultadoNeural ? (
            <div className="engine-result">
              {Object.entries(resultadoNeural.motores).map(([nome, m]) => (
                <div key={nome}>
                  <span>{nome.toUpperCase()}</span>{" "}
                  <strong>
                    {m.nota} ({m.medianaHz.toFixed(1)} Hz · {m.cents >= 0 ? `+${m.cents}` : m.cents}{" "}
                    cents)
                  </strong>{" "}
                  <small>conf. {Math.round(m.confiancaMedia * 100)}%</small>
                </div>
              ))}
              {resultadoNeural.diferencaCents !== null && (
                <small>Diferença entre motores: {resultadoNeural.diferencaCents} cents</small>
              )}
            </div>
          ) : (
            <p>
              {take
                ? "Pronto para analisar o take carregado."
                : "Importe ou grave um take para comparar SwiftF0 e PESTO."}
            </p>
          )}
        </Section>
      </div>
    </div>
  )
}

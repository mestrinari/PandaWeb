import { useState } from "react";
import { BotaoTutor as B, CampoTutor as F, Icon as G } from "../../../compartilhado/ui";
import { type SessaoAudio } from "../../../audio/sessao/SessaoAudio";
import { cordas, medirAfinacao, nomeNota } from "../../../audio/afinador/pitch";
import { useAfinador } from "../../../audio/afinador/useAfinador";
import { Medidor } from "../../../audio/visualizacao/Medidor";
import { Section } from "../Paineis";

export default function TunerTab({ sessao, dispositivo }: { sessao: SessaoAudio; dispositivo: string }) {
  const afinador = useAfinador(sessao);
  const [corda, setCorda] = useState("");
  const [referencia, setReferencia] = useState("440");
  const valor = Number(referencia);
  const valida = valor >= 415 && valor <= 466;
  const medicao = afinador.amostra ? medirAfinacao(afinador.amostra, valida ? valor : 440, corda ? Number(corda) : null) : null;
  const cents = medicao ? Math.round(medicao.cents) : null;
  const ativo = afinador.fase === "ativo";
  const aguardando = afinador.fase === "permissao";
  const orientacao = cents === null ? (ativo ? "Aguardando nota estável" : "Afinador desligado")
    : Math.abs(cents) <= 5 ? "Corda afinada" : cents < 0 ? "Suba a afinação" : "Baixe a afinação";
  return <div className="tab-grid tuner-grid">
    <Section title="Afinador ao vivo" note="Estimador monofônico local" className="tuner-stage">
      <div className="live-actions">
        <B primary icon={ativo ? "stop" : "play"} onClick={ativo || aguardando ? afinador.parar : () => void afinador.iniciar(dispositivo)}>
          {ativo ? "Parar afinador" : aguardando ? "Cancelar acesso ao microfone" : "Iniciar afinador ao vivo"}
        </B>
        <F label="Corda"><select value={corda} onChange={e => setCorda(e.target.value)}>
          <option value="">Automática</option>
          {cordas.map(midi => <option key={midi} value={midi}>{nomeNota(midi)}</option>)}
        </select></F>
        <F label="Referência A4 (Hz)">
          <input type="number" min={415} max={466} step={1} value={referencia}
            aria-invalid={!valida} onChange={e => setReferencia(e.target.value)} onBlur={() => { if (!valida) setReferencia("440"); }} />
        </F>
      </div>
      {afinador.mensagem && <p role={afinador.fase === "erro" ? "alert" : "status"}>{afinador.mensagem}</p>}
      <div className="note-orbit">
        <span className="note-string">CORDA</span>
        <strong>{medicao?.nota || "—"}</strong>
        <em>{orientacao}</em>
        <i className="orbit-leaf left" /><i className="orbit-leaf right" />
      </div>
      <div className="pitch-reading">
        <strong>{medicao ? medicao.hz.toFixed(2) : "—"} <small>Hz</small></strong>
        <span className="cent-value">{cents ?? "—"} <small>cents</small></span>
      </div>
      <div className="cent-meter" aria-hidden="true">
        <div className="cent-labels"><span>−50</span><span>−25</span><b>AFINADO</b><span>+25</span><span>+50</span></div>
        <div className="cent-track"><i className="flat-zone" /><i className="sweet-zone" /><i className="sharp-zone" />
          {cents !== null && <b style={{ left: `${Math.max(0, Math.min(100, 50 + cents))}%` }} />}
        </div>
      </div>
    </Section>
    <div className="side-stack">
      <Section title="Sinal do microfone">
        <Medidor no={afinador.no} />
        <div className="engine-result"><span>Confiança</span><strong>{medicao ? `${Math.round(medicao.confianca * 100)}%` : "—"}</strong></div>
      </Section>
      <Section title="Ajuste da corda">
        <div className="tuning-advice"><G name="leaf" /><p>{orientacao}. Abafe as outras cordas durante a leitura.</p></div>
      </Section>
    </div>
  </div>;
}

import { BotaoTutor as B, CampoTutor as F, Icon as G } from "../../compartilhado/ui";
import type { SessaoAudio } from "../../audio/sessao/SessaoAudio";
import { CapturaAudio, SeletorMicrofone } from "../../audio/visualizacao/Controles";

export default function TutorGlobalHeader({
  audio, dispositivo, setDispositivo, openRag,
}: {
  audio: SessaoAudio;
  dispositivo: string;
  setDispositivo: (id: string) => void;
  openRag: () => void;
}) {
  return (
    <section className="tutor-global">
      <div className="global-block input-block">
        <div className="block-title">
          <G name="mic" />
          <span>
            <strong>Entrada de áudio</strong>
            <small>Microfone local</small>
          </span>
        </div>
        <SeletorMicrofone id={dispositivo} selecionar={setDispositivo} />
      </div>
      <div className="global-block capture-block">
        <div className="block-title">
          <G name="guitar" />
          <span><strong>Captura de violão</strong><small>Take temporário no navegador</small></span>
        </div>
        <CapturaAudio sessao={audio} dispositivo={dispositivo} instrumento />
      </div>
      <div className="global-block systems-block">
        <div className="block-title">
          <G name="rhythm" />
          <span>
            <strong>Quantização & sistemas</strong>
            <small>Arrumando as notas na estante</small>
          </span>
        </div>
        <div className="global-row">
          <F label="Quantização">
            <select>
              <option>Auto · piano 1/16</option>
              <option>Desativada</option>
              {["1/1", "1/2", "1/4", "1/8", "1/16", "1/32", "1/64"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </F>
          <F label="Total de sistemas">
            <input defaultValue="12" />
          </F>
        </div>
      </div>
      <div className="global-block profile-block">
        <div className="block-title">
          <G name="leaf" />
          <span>
            <strong>Perfil IA & RAG</strong>
            <small>Memória musical do Panda</small>
          </span>
        </div>
        <div className="global-row">
          <select>
            <option>Meu violão aço · Sala</option>
            <option>Violão nylon · Quarto</option>
          </select>
          <input placeholder="Nome do novo perfil IA" />
        </div>
        <div className="global-actions">
          <B icon="save">Salvar perfil</B>
          <B>Padrões IA</B>
          <B primary onClick={openRag}>
            Base de Conhecimento (RAG)…
          </B>
        </div>
      </div>
    </section>
  );
}

import { Dialogo } from "../../compartilhado/Dialogo";
import { useState } from "react";
import {
  BotaoTutor as B,
  CampoTutor as F,
  Icon as G,
  Abas,
  BarraStatus,
  type IconName,
} from "../../compartilhado/ui";
import { Waveform } from "./Paineis";
export default function MixerModal({ onClose }: { onClose: () => void }) {
  const tracks = ["Voz", "Bateria", "Baixo", "Guitarra", "Piano", "Outros"];
  const [wave, setWave] = useState("Guitarra");
  return (
    <Dialogo
      tema="bambu"
      wide
      title="Panda · Mesa de stems"
      subtitle="Misture sem derrubar os bambus"
      onClose={onClose}
      footer={
        <>
          <span className="mixer-safe">Pico −1.2 dB · sem saturação</span>
          <B>Medir pico</B>
          <B primary>Exportar WAV…</B>
          <B onClick={onClose}>Fechar</B>
        </>
      }
    >
      <div className="mixer">
        <div className="mixer-toolbar">
          <B icon="play" primary>
            Ouvir mixagem
          </B>
          <B icon="stop">Parar</B>
          <B icon="save">Salvar sessão…</B>
          <B>Desfazer</B>
          <B>Refazer</B>
          <span />
          <F label="Saída">
            <select>
              <option>Speakers · Realtek</option>
            </select>
          </F>
          <F label="Reserva">
            <select>
              <option>512 samples</option>
            </select>
          </F>
          <F label="Latência">
            <input defaultValue="24 ms" />
          </F>
        </div>
        <div className="master-strip">
          <div>
            <span>VOLUME MASTER</span>
            <input type="range" defaultValue="82" />
            <strong>−1.4 dB</strong>
          </div>
          <div className="peak-meter">
            <i>
              <b style={{ width: "78%" }} />
            </i>
            <span>Pico −1.2 dB</span>
          </div>
          <label>
            <input type="checkbox" defaultChecked /> Normalizar
          </label>
          <select>
            <option>WAV · 24 bits</option>
            <option>32 bits</option>
            <option>16 bits</option>
          </select>
        </div>
        <div className="mixer-timeline">
          <span>00:00</span>
          <Waveform />
          <span>03:18</span>
        </div>
        {wave && (
          <div className="interactive-wave">
            <header>
              <strong>Forma de onda · {wave}</strong>
              <span>Arraste para selecionar, cortar ou aplicar fade</span>
              <button onClick={() => setWave("")}>×</button>
            </header>
            <Waveform />
            <div>
              <B>Cortar início</B>
              <B>Cortar fim</B>
              <B>Fade in</B>
              <B>Fade out</B>
            </div>
          </div>
        )}
        <div className="tracks">
          {tracks.map((t, i) => (
            <div className="track" key={t}>
              <label>
                <input type="checkbox" defaultChecked /> Ativar
              </label>
              <span className="track-color" />
              <div className="track-name">
                <strong>{t}</strong>
                <small>stem_{t.toLowerCase()}.wav</small>
              </div>
              <button>M</button>
              <button>S</button>
              <F label="Volume dB">
                <input type="range" defaultValue={80 - i * 5} />
              </F>
              <em>{-i}.0</em>
              <F label="Pan">
                <input type="range" defaultValue="50" />
              </F>
              <div className="vertical-peak">
                <i style={{ height: `${72 - i * 6}%` }} />
              </div>
              <details>
                <summary>Posição, cortes e fades</summary>
              </details>
              <B onClick={() => setWave(t)}>Forma de onda…</B>
            </div>
          ))}
        </div>
      </div>
    </Dialogo>
  );
}

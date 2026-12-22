import { useState } from "react"

import type { ServicoMusica } from "../../api/musica/contrato"
import type { SessaoAudio, Take } from "../../audio/sessao/SessaoAudio"
import { CapturaAudio, SeletorMicrofone } from "../../audio/visualizacao/Controles"
import { BotaoTutor as B, CampoTutor as F, Icon as G } from "../../compartilhado/ui"
import { useYoutubeCaptura } from "./YoutubeCaptura"

export default function TutorGlobalHeader({
  audio,
  dispositivo,
  setDispositivo,
  // openRag,
  servicoMusica = null,
  take = null,
  aoCapturarParaStems,
}: {
  audio: SessaoAudio
  dispositivo: string
  setDispositivo: (id: string) => void
  // openRag: () => void
  servicoMusica?: ServicoMusica | null
  take?: Take | null
  aoCapturarParaStems?: () => void
}) {
  const [fonte, setFonte] = useState<"microfone" | "youtube">("microfone")
  const yt = useYoutubeCaptura({ audio, servico: servicoMusica, take, aoCapturarParaStems })

  return (
    <section className="tutor-global">
      <div className="global-block input-block">
        <div className="block-title">
          <G name={fonte === "youtube" ? "wave" : "mic"} />
          <span>
            <strong>Entrada de áudio</strong>
            <small>
              {fonte === "youtube"
                ? yt.titulo
                  ? yt.titulo.slice(0, 26)
                  : "YouTube Stream"
                : "Microfone local"}
            </small>
          </span>
        </div>
        {servicoMusica && (
          <select
            aria-label="Fonte de entrada de áudio"
            value={fonte}
            disabled={yt.fase !== "parado"}
            onChange={(e) => setFonte(e.target.value as "microfone" | "youtube")}
          >
            <option value="microfone">Microfone local</option>
            <option value="youtube">YouTube (sem mic)</option>
          </select>
        )}
        {fonte === "microfone" ? (
          <SeletorMicrofone
            id={dispositivo}
            selecionar={setDispositivo}
          />
        ) : (
          <input
            type="url"
            aria-label="Link do YouTube"
            placeholder="https://youtube.com/..."
            value={yt.url}
            disabled={yt.fase !== "parado"}
            onChange={(e) => yt.setUrl(e.target.value)}
          />
        )}
      </div>

      <div className="capture-block global-block">
        <div className="block-title">
          <G name="guitar" />
          <span>
            <strong>{fonte === "youtube" ? "Captura do YouTube" : "Captura de violão"}</strong>
            <small>
              {fonte === "youtube"
                ? yt.status || "Grava saída interna em WAV"
                : "Take temporário no navegador"}
            </small>
          </span>
        </div>
        {fonte === "microfone" ? (
          <CapturaAudio
            sessao={audio}
            dispositivo={dispositivo}
            instrumento
          />
        ) : (
          <div className="yt-capture-box">
            <div className="yt-inline-checks">
              <label>
                <input
                  type="checkbox"
                  checked={yt.segundoPlano}
                  onChange={(e) => yt.setSegundoPlano(e.target.checked)}
                />{" "}
                Segundo plano
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={yt.separarStemsAoConcluir}
                  onChange={(e) => yt.setSepararStemsAoConcluir(e.target.checked)}
                />{" "}
                Já separar Stems
              </label>
            </div>
            <div className="global-actions">
              {yt.fase === "parado" ? (
                <>
                  <B
                    primary
                    icon="play"
                    disabled={!yt.url.trim() || Boolean(yt.baixandoFormato)}
                    onClick={() => void yt.iniciar()}
                  >
                    Tocar e gravar
                  </B>
                  <B
                    icon="save"
                    disabled={!yt.url.trim() || Boolean(yt.baixandoFormato)}
                    onClick={() => void yt.baixarDireto("mp3")}
                  >
                    {yt.baixandoFormato === "mp3" ? "Baixando…" : "Direto .MP3"}
                  </B>
                  <B
                    icon="save"
                    disabled={!yt.url.trim() || Boolean(yt.baixandoFormato)}
                    onClick={() => void yt.baixarDireto("wav")}
                  >
                    {yt.baixandoFormato === "wav" ? "Baixando…" : "Direto .WAV"}
                  </B>
                  {take && (
                    <B
                      disabled={yt.baixandoWav}
                      onClick={() => void yt.baixarWav()}
                    >
                      {yt.baixandoWav ? "Exportando…" : "WAV do take"}
                    </B>
                  )}
                </>
              ) : (
                <>
                  <B
                    primary
                    icon="stop"
                    disabled={yt.fase !== "capturando"}
                    onClick={yt.pararEUsar}
                  >
                    Parar e usar take
                  </B>
                  <B onClick={yt.cancelar}>Cancelar</B>
                </>
              )}
            </div>
          </div>
        )}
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
          <B
            primary
            // onClick={openRag}
          >
            Base de Conhecimento (RAG)…
          </B>
        </div>
      </div>
    </section>
  )
}

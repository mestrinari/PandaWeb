import { useState } from "react"

import { Dialogo } from "../../compartilhado/Dialogo"
import {
  Abas,
  BotaoTutor as B,
  BarraStatus,
  CampoTutor as F,
  Icon as G,
  type IconName,
} from "../../compartilhado/ui"
import { Waveform } from "./Paineis"

export default function RagModal({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState("Música & Experimentos")
  const songs = ["Riff da Clareira", "Estudo em Mi menor", "Balada do Bambu", "Take sem nome 04"]
  return (
    <Dialogo
      tema="bambu"
      wide
      title="Panda · Base de Conhecimento Musical"
      subtitle="RAG por música · memória de elefante, cara de panda"
      onClose={onClose}
      footer={
        <>
          <B>Reindexar Chunks</B>
          <F label="Modelo Embedding">
            <select>
              <option>nomic-embed-text</option>
            </select>
          </F>
          <B>Gerar Embeddings</B>
          <span />
          <B>Exportar Música…</B>
          <B>Excluir Música</B>
          <B
            primary
            onClick={onClose}
          >
            Fechar
          </B>
        </>
      }
    >
      <div className="rag-modal-layout">
        <aside>
          <div className="song-search">
            <G name="search" />
            <input placeholder="Buscar música…" />
          </div>
          <small>4 MÚSICAS NA FLORESTA</small>
          {songs.map((s, i) => (
            <button
              className={i === 0 ? "active" : ""}
              key={s}
            >
              <span className="song-thumb">
                <G name="notes" />
              </span>
              <div>
                <strong>{s}</strong>
                <small>
                  {[42, 28, 35, 12][i]} chunks · {i === 0 ? "agora" : "ontem"}
                </small>
              </div>
            </button>
          ))}
        </aside>
        <section>
          <nav>
            {["Música & Experimentos", "Chunks & Vetores", "Simulador de Busca RAG Top-K"].map(
              (x) => (
                <button
                  className={tab === x ? "active" : ""}
                  onClick={() => setTab(x)}
                  key={x}
                >
                  {x}
                </button>
              ),
            )}
          </nav>
          {tab === "Música & Experimentos" && (
            <div className="rag-inner">
              <div className="music-hero">
                <span>
                  <G
                    name="guitar"
                    size={28}
                  />
                </span>
                <div>
                  <small>MÚSICA ATIVA</small>
                  <h3>Riff da Clareira</h3>
                  <p>take_07.wav · 01:42 · 96 BPM · Sol maior</p>
                </div>
                <B>Abrir no Tutor</B>
              </div>
              <div className="experiment-grid">
                {["Afinação · 96%", "Harmonia · 87%", "Ritmo · 94%", "Transcrição · 91%"].map(
                  (x, i) => (
                    <div key={x}>
                      <span>RUN #{12 - i}</span>
                      <strong>{x}</strong>
                      <small>{18 + i * 6} chunks vinculados</small>
                    </div>
                  ),
                )}
              </div>
            </div>
          )}
          {tab === "Chunks & Vetores" && (
            <div className="chunk-list">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i}>
                  <span>#{String(i + 1).padStart(3, "0")}</span>
                  <div>
                    <strong>
                      {
                        [
                          "Resumo harmônico",
                          "Troca G para D",
                          "Desvio rítmico no refrão",
                          "Notas da transcrição",
                          "Feedback do Tutor",
                          "Configuração do take",
                        ][i]
                      }
                    </strong>
                    <p>Conteúdo musical indexado com metadados de trecho e execução...</p>
                  </div>
                  <em>0.{92 - i * 3}</em>
                </div>
              ))}
            </div>
          )}
          {tab === "Simulador de Busca RAG Top-K" && (
            <div className="rag-simulator">
              <F label="Pergunta de teste">
                <textarea defaultValue="Como melhorar a troca de acordes no refrão?" />
              </F>
              <div className="global-row">
                <F label="Top-K">
                  <input defaultValue="5" />
                </F>
                <F label="Limiar">
                  <input defaultValue="0.72" />
                </F>
                <B primary>Simular busca</B>
              </div>
              <div className="sim-result">
                <strong>5 folhas encontradas</strong>
                <span>Melhor similaridade: 0.92</span>
              </div>
            </div>
          )}
        </section>
      </div>
    </Dialogo>
  )
}

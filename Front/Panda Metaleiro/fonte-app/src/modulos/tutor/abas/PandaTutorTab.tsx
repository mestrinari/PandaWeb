import { useMemo, useState } from "react"

import { BotaoTutor as B, CampoTutor as F, Icon as G } from "../../../compartilhado/ui"
import { Section, Waveform } from "../Paineis"

export default function PandaTutorTab({ panda }: { panda: string }) {
  return (
    <div className="tutor-panda-layout">
      <div className="side-stack">
        <Section
          title="Tutor Panda"
          note="Feedback honesto, porém fofo"
        >
          <div className="panda-coach">
            <img
              src={panda}
              alt="Panda tutor"
            />
            <div>
              <strong>Ouvi seu take!</strong>
              <p>Tem coisa boa brotando aí. Vamos lapidar?</p>
            </div>
          </div>
          <B
            primary
            className="full"
          >
            Pedir Feedback ao Panda
          </B>
          <div className="global-row">
            <F label="Região Piper">
              <select>
                <option>pt_BR</option>
              </select>
            </F>
            <F label="Modelo">
              <select>
                <option>faber-medium</option>
              </select>
            </F>
          </div>
          <div className="global-actions">
            <B icon="play">Ouvir Panda</B>
            <B icon="stop">Parar Voz</B>
          </div>
        </Section>
        <Section title="RAG Musical">
          <F label="Modelo LLM">
            <select>
              <option>qwen3:4b</option>
            </select>
          </F>
          <F label="Embedding">
            <select>
              <option>nomic-embed-text</option>
            </select>
          </F>
          <div className="global-actions">
            <B>Listar Ollama</B>
            <B>Indexar Vetores</B>
          </div>
          <label className="check-line">
            <input
              type="checkbox"
              defaultChecked
            />{" "}
            Isolar na música atual
          </label>
        </Section>
      </div>
      <div className="side-stack">
        <Section title="Pergunte à base musical">
          <textarea
            className="rag-question"
            defaultValue="Como posso deixar a troca de G para D mais limpa sem perder o ritmo?"
          />
          <B primary>Perguntar à Base (RAG)</B>
        </Section>
        <Section
          title="Feedback / Resposta do Panda"
          className="feedback-card"
        >
          <div className="coach-answer">
            <p>
              <strong>Seu ritmo está firme em 92% do trecho.</strong> A troca de G para D atrasa
              cerca de 80 ms porque o dedo anelar chega por último.
            </p>
            <p>
              Experimente praticar apenas esses dois acordes a 70% da velocidade, mantendo o dedo
              indicador próximo da terceira corda. Faça quatro repetições e volte ao trecho
              completo.
            </p>
          </div>
        </Section>
        <Section title="Fontes RAG Recuperadas">
          <div className="source-row">
            <span>01</span>
            <div>
              <strong>Trocas econômicas entre acordes abertos</strong>
              <small>Guia pessoal · chunk 12 · similaridade 0.89</small>
            </div>
            <B>Ir ao trecho</B>
          </div>
          <div className="source-row">
            <span>02</span>
            <div>
              <strong>Exercícios de precisão rítmica</strong>
              <small>Rotina de estudo · chunk 04 · similaridade 0.81</small>
            </div>
            <B>Ir ao trecho</B>
          </div>
        </Section>
      </div>
    </div>
  )
}

import styled from "styled-components"

import { abasPet, abasTutor } from "./catalogo-dados"

const Area = styled.section`
  position: relative;
  z-index: 4;
  width: min(1080px, calc(100% - 32px));
  margin: 0 auto 28px;
  background: ${(p) => p.theme.painel};
  border: 1px solid ${(p) => p.theme.borda};
  border-radius: 16px;
  padding: 20px;
  > p {
    color: ${(p) => p.theme.discreto};
  }
  > div {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 20px;
    margin-top: 14px;
  }
  li {
    margin-block: 3px;
  }
  @media (max-width: 620px) {
    > div {
      grid-template-columns: 1fr;
    }
  }
`
export default function Catalogo() {
  return (
    <Area aria-labelledby="catalogo-fluxos">
      <h2 id="catalogo-fluxos">Catálogo de fluxos</h2>
      <p>
        Captura, reprodução e afinador locais.{" "}
        {import.meta.env.MODE === "transcricao"
          ? "Transcrição pelo serviço local."
          : "Editor de transcrição local."}
      </p>
      <div>
        <section>
          <h3>Pet AI</h3>
          <ul>
            {abasPet.map((aba) => (
              <li key={aba.nome}>{aba.nome}</li>
            ))}
          </ul>
          <p>
            Configurações em Transcrever e Voz &amp; Pet. Confirmação de tarefa em Campo Vivo.
            Diagnóstico na barra do módulo.
          </p>
        </section>
        <section>
          <h3>Tutor de Violão</h3>
          <ul>
            {abasTutor.map((aba) => (
              <li key={aba.nome}>{aba.nome}</li>
            ))}
          </ul>
          <p>
            Base de Conhecimento no cabeçalho. Renomear ajuste em Ritmo. Mesa de Stems em Stems
            (Demucs).
          </p>
        </section>
      </div>
    </Area>
  )
}

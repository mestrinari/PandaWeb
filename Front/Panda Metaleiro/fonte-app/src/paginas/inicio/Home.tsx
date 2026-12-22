import { AudioLines, Backpack, FlaskConical, Music } from "lucide-react"

import pandaMetal from "../../assets/panda-metal.png"
import Catalogo from "./Catalogo"
import "./home.css"
import { PUBLICACAO_EQUIPE } from "../../compartilhado/publicacaoEquipe"
import ContaEquipe from "../../compartilhado/ContaEquipe"
import { useSessaoSite } from "../../compartilhado/useSessaoSite"

function BambooSprig({ side = "left" }: { side?: "left" | "right" }) {
  return (
    <div
      className={`bamboo-sprig ${side}`}
      aria-hidden="true"
    >
      <i />
      <i />
      <i />
      <span />
      <span />
      <span />
    </div>
  )
}

export default function Home({
  openModule,
}: {
  openModule: (module: "pet" | "tutor" | "kubb" | "mochila" | "partitura") => void
}) {
  const estadoConta = useSessaoSite()
  const mostrarTodos = !PUBLICACAO_EQUIPE || estadoConta === "autenticado"
  return (
    <main className="forest-home">
      <div className="mist mist-one" />
      <div className="mist mist-two" />
      <div className="mountains back" />
      <div className="mountains front" />
      <BambooSprig />
      <BambooSprig side="right" />
      <header className="home-topbar">
        <div className="home-brand">
          <span className="panda-face">
            <i />
            <i />
            <b>Panda</b>
          </span>
          <div>
            <strong>Panda Metaleiro</strong>
            <small>Minha clareira de utilidades</small>
          </div>
        </div>
        <div className="home-header-actions">
          <div className="home-weather">
            <span className="leaf-mark">⌁</span>
            <div>
              <strong>Tudo tranquilo na floresta</strong>
              <small>{PUBLICACAO_EQUIPE ? "Mochila e partituras para estudar." : "5 módulos prontos para você se virar! Kkkkk"}</small>
            </div>
          </div>
          <ContaEquipe estado={estadoConta} />
        </div>
      </header>
      <section className="home-stage">
        <div className="home-panda">
          <div className="speech-leaf">
            <strong>Bem vindo a minha toca!</strong>
            <span>Vamos aprontar o que hoje?</span>
          </div>
          <img
            src={pandaMetal}
            alt="Panda Metaleiro na floresta de bambu"
          />
          <div className="panda-shadow" />
        </div>
        <div className="launcher-panel">
          <span className="kicker">CLAREIRA PRINCIPAL</span>
          <h1>Utilidades do Panda</h1>
          <p>{PUBLICACAO_EQUIPE ? "Bem vindo à clareira! Encontre suas ferramentas de estudo, se achar no meio da minha bagunça." : "Ferramentas locais, bambu fresquinho, uma bagunça da porra e nenhum instrumento desafinado."}</p>
          <div className="module-list">
            {mostrarTodos && <>
            {/* <button
              id="abrir-pet"
              className="module-card voice-module"
              onClick={() => openModule("pet")}
            >
              <span className="module-illustration">
                <AudioLines
                  aria-hidden
                  size={28}
                />
                <i className="paw one" />
                <i className="paw two" />
              </span>
              <span className="module-copy">
                <small>VOZ, TEXTO & OLLAMA</small>
                <strong>Pet AI · Voz e transcrição</strong>
                <em>Grave ideias, revise textos e converse com o Panda.</em>
                <b>
                  Abrir clareira <span>→</span>
                </b>
              </span>
              <span className="module-status">
                <i
                  aria-hidden
                  className="status-dot green"
                />{" "}
                {PUBLICACAO_EQUIPE ? "IA DESATIVADA" : "PRONTO"}
              </span>
            </button> */}
            <button
              id="abrir-tutor"
              className="module-card guitar-module"
              onClick={() => openModule("tutor")}
            >
              <span className="module-illustration guitar-glyph">
                <span>♩</span>
                <i className="string s1" />
                <i className="string s2" />
                <i className="string s3" />
              </span>
              <span className="module-copy">
                <small>OUVIDO MUSICAL & PRÁTICA</small>
                <strong>Panda · Tutor de Violão</strong>
                <em>Afinação, acordes, ritmo, partitura e umas broncas carinhosas.</em>
                <b>
                  Abrir o estúdio <span>→</span>
                </b>
              </span>
              <span className="module-status new">NOVO BROTO</span>
            </button>
            {/* <button
              id="abrir-kubb"
              type="button"
              className="module-card"
              onClick={() => openModule("kubb")}
            >
              <span className="module-illustration bamboo-plus">
                <FlaskConical
                  aria-hidden
                  size={24}
                />
              </span>
              <span className="module-copy">
                <small>CONTRATO OPENAPI · ETAPA 1</small>
                <strong>Laboratório Kubb</strong>
                <em>Status das 12 libs, mocks Faker, Zod e Fetch.</em>
              </span>
            </button> */}

            </>}
            <button
              id="abrir-mochila"
              type="button"
              className="module-card"
              onClick={() => openModule("mochila")}
            >
              <span className="module-illustration bamboo-plus">
                <Backpack
                  aria-hidden
                  size={24}
                />
              </span>
              <span className="module-copy">
                <small>CLAREIRA DE ESTUDO</small>
                <strong>Mochila</strong>
                <em>
                  Veja o que tenho aqui na mochila hoje para estudar hoje.
                </em>
              </span>
            </button>

            <button
              id="abrir-partitura"
              type="button"
              className="module-card"
              onClick={() => openModule("partitura")}
            >
              <span className="module-illustration bamboo-plus">
                <Music
                  aria-hidden
                  size={24}
                />
              </span>
              <span className="module-copy">
                <small>NOTAÇÃO &amp; Musical</small>
                <strong>Partitura </strong>
                <em>Escreva sua partitura, renderize MusicXML/MXL, escalas enarmônicas e controle zoom.</em>
              </span>
            </button>
          </div>
        </div>
      </section>
      {/* {mostrarTodos && <Catalogo />} */}
      <footer className="home-footer">
        <span>{PUBLICACAO_EQUIPE ? "Panda Metaleiro · Bora fumar um?" : "Panda Metaleiro tá preparando coisas..."}</span>
      </footer>
    </main>
  )
}

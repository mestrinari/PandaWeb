import { Backpack, Music } from "lucide-react"

import pandaMetal from "../../assets/panda-metal.png"
import "./home.css"
import { PUBLICACAO_EQUIPE } from "../../compartilhado/publicacaoEquipe"
import { useSessaoSite } from "../../compartilhado/useSessaoSite"
import ContaEquipe from "../../compartilhado/ContaEquipe/ContaEquipe"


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

export default function Home({openModule}: {
  
  openModule: (module: "mochila" | "partitura") => void}) {

  const estadoConta = useSessaoSite()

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
            <b className="panda-head">?</b>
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
              <strong>Tudo tranquilo na floresta.</strong>
              <small>Se precisar de ajuda só me chamar!</small>
            </div>
          </div>
          <ContaEquipe estado={estadoConta} />
        </div>
      </header>
      <section className="home-container">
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
        <div className="paniel-utilidades">
          <span className="kicker">CLAREIRA PRINCIPAL</span>
          <h1>Utilidades do Panda</h1>
          <p>{PUBLICACAO_EQUIPE ? "Bem vindo à clareira! Encontre suas ferramentas de estudo, se achar no meio da minha bagunça." : "Ferramentas locais, bambu fresquinho, uma bagunça da porra e nenhum instrumento desafinado."}</p>
          <div className="module-list">
           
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

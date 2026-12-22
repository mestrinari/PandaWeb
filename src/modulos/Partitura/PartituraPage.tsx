

import { Icon } from "../../compartilhado/ui"
import "./partituraPage.css"
import ScoreView from "./ScoreView"
// import type { FontePartitura } from "./dist/Partitura"



export default function PartituraPage({ onClose }: { onClose: () => void }) {



  return (
    <main className="partitura-page"

    >
         <header className="page-header">
        <div className="page-header-inner">
          <div className="page-brand">
            <div
              className="page-brand-icon"
              aria-hidden
            >
              <Icon
                name="notes"
                size={22}
              />
            </div>
            <div>
              <strong>Partitura </strong>
              <span>MaestroPartitura · MusicXML &amp; MXL</span>
            </div>
          </div>
          <button
            type="button"
            className="btn btn--cabecalho"
            aria-label="Voltar à clareira"
            onClick={onClose}
          >
            ← Voltar à clareira
          </button>
        </div>
      </header>
     <div className="page-container">
        <div className="page-grid">
          <aside
            className="panel"
            aria-label="Fontes e opções da partitura"
          >
            <h2 className="section-title">Exemplos prontos</h2>
            <div className="preset-list">
          
            </div>

            <h2
              className="section-title"
              style={{ marginTop: 18 }}
            >
              Carregar por URL
            </h2>
            <form
              className="row"
           
            >
              <input
                className="input"
                aria-label="URL de arquivo MusicXML ou MXL"
                placeholder="/partituras/escala.musicxml"
              />
              <button
                type="submit"
                className="btn btn--ativo"
              >
                Carregar URL
              </button>
            </form>

            <h2
              className="section-title"
              style={{ marginTop: 18 }}
            >
              MusicXML bruto
            </h2>
            <textarea
              className="textarea"
              aria-label="Código MusicXML bruto"
      
              placeholder="<score-partwise>...</score-partwise>"
            />
            <div
              className="row"
              style={{ marginTop: 8 }}
            >
              <button
                type="button"
                className="btn btn--ativo"
             
              >
                Aplicar XML
              </button>
              <button
                type="button"
                className="btn"
              >
                Limpar
              </button>
            </div>

            <h2
              className="section-title"
              style={{ marginTop: 18 }}
            >
              Opções visuais
            </h2>
            <div className="options-grid">
              <label className="check">
                <input
                  type="checkbox"
                />
                Exibir título
              </label>
            
           
            </div>
          </aside>

          <section
            className="panel"
            aria-label="Visualizador de partitura"
          >
           <ScoreView
              // source={""}
              tituloDownload={"partitura"}
              showTitle={false}
              showComposer={false}
              showPartNames={false}
              showMeasureNumbers={false}
            />
          </section>
        </div>
      </div>
    </main>
  )
}

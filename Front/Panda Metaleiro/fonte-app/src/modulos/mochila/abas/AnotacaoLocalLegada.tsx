import { baixarPdfTexto } from "../../../compartilhado/pdf"
import PainelMochila from "../PainelMochila"
import { ANOTACAO_INICIAL, esquemaAnotacaoMochila } from "../persistencia/esquemas"
import { usePersistenciaMochila } from "../persistencia/usePersistenciaMochila"

export default function AnotacaoTab() {
  const {
    valor: anotacao,
    atualizar: atualizarAnotacao,
    statusTexto,
  } = usePersistenciaMochila("mochila/anotacao", esquemaAnotacaoMochila, ANOTACAO_INICIAL)

  return (
    <PainelMochila
      title="Anotação"
      detail="Guarde ideias de riffs, dúvidas ou o que funcionou no último ensaio."
      icon="file"
    >
      <label
        className="mochila-label"
        style={{ marginBottom: 16 }}
      >
        Título
        <input
          className="mochila-input"
          placeholder="Ex.: Ideias para o próximo ensaio"
          value={anotacao.titulo}
          onChange={(e) => atualizarAnotacao((ant) => ({ ...ant, titulo: e.target.value }))}
        />
      </label>
      <label className="mochila-label">
        Minhas anotações
        <textarea
          className="mochila-textarea"
          placeholder="O que descobri hoje no violão?"
          value={anotacao.texto}
          onChange={(e) => atualizarAnotacao((ant) => ({ ...ant, texto: e.target.value }))}
        />
      </label>
      <div
        className="mochila-row-wrap"
        style={{ justifyContent: "space-between" }}
      >
        <p
          className="mochila-nota-rodape"
          style={{ marginTop: 0 }}
        >
          {statusTexto}
        </p>
        <button
          type="button"
          className="mochila-btn"
          disabled={!anotacao.titulo.trim() && !anotacao.texto.trim()}
          onClick={() =>
            baixarPdfTexto({
              titulo: anotacao.titulo.trim() || "Anotacao Mochila",
              subtitulo: "Panda Metaleiro · Mochila",
              blocos: [anotacao.texto || "(Sem texto)"],
            })
          }
        >
          Baixar PDF ↓
        </button>
      </div>
    </PainelMochila>
  )
}

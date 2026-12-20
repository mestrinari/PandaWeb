import { useEffect } from "react"

import { createPortal } from "react-dom"

import "../anotacoes/anotacoes.css"
import type { Plano } from "../planos/api"
import type { SessaoExecucao } from "../sessoes/api"

export type DocumentoEstudo =
  { tipo: "plano"; valor: Plano } | { tipo: "sessao"; valor: SessaoExecucao }
export default function ImpressaoEstudo({
  documento,
  fechar,
}: {
  documento: DocumentoEstudo
  fechar: () => void
}) {
  useEffect(() => {
    const limpar = () => fechar()
    window.addEventListener("afterprint", limpar)
    const t = setTimeout(() => window.print(), 100)
    return () => {
      clearTimeout(t)
      window.removeEventListener("afterprint", limpar)
    }
  }, [documento, fechar])
  return createPortal(
    <article
      className="anotacoes-impressao"
      aria-label="Documento de estudo"
    >
      {documento.tipo === "plano" ? (
        <>
          <h1>{documento.valor.plano.titulo}</h1>
          <h2>Definição do plano</h2>
          <p>{documento.valor.objetivo}</p>
          <p>{documento.valor.descricao}</p>
          <p>
            Duração prevista conhecida: {documento.valor.plano.duracaoPrevistaSegundos} s.
            Atividades sem duração:{" "}
            {documento.valor.atividades.filter((a) => a.duracaoSegundos === null).length}.
          </p>
          <ol>
            {documento.valor.atividades.map((a) => (
              <li key={a.publicId}>
                <h3>{a.titulo}</h3>
                <p>{a.descricao}</p>
                <p>
                  {a.bpm === null ? "BPM não definido" : a.bpm + " BPM"} ·{" "}
                  {a.duracaoSegundos === null
                    ? "Duração não definida"
                    : a.duracaoSegundos + " s previstos"}
                </p>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <>
          <h1>Relatório da execução · {documento.valor.sessao.dataReferencia}</h1>
          <p>Título atual do plano: {documento.valor.sessao.tituloAtualPlano}</p>
          <p>
            {documento.valor.sessao.fusoHorario} ·{" "}
            {documento.valor.sessao.horarioPrevisto || "Horário livre"}
          </p>
          <p>
            {documento.valor.sessao.progresso.concluidas}/{documento.valor.sessao.progresso.total}{" "}
            concluídas. Tempo real conhecido:{" "}
            {documento.valor.sessao.progresso.duracaoRealConhecidaSegundos ?? "Não medido"}. Itens
            sem medição: {documento.valor.sessao.progresso.itensSemMedicao}.
          </p>
          <ol>
            {documento.valor.atividades.map((a) => (
              <li key={a.publicId}>
                <h3>{a.titulo}</h3>
                <p>{a.descricao}</p>
                <p>
                  Planejado: {a.bpmPlanejado ?? "Sem meta"} BPM ·{" "}
                  {a.duracaoPlanejadaSegundos ?? "Não informado"} s. Realizado:{" "}
                  {a.bpmRealizado ?? "Não medido"} BPM · {a.duracaoRealSegundos ?? "Não medido"} s.
                </p>
                <p>{a.concluidoEm ? "Concluída em " + a.concluidoEm : "Pendente"}</p>
                <p>{a.observacao}</p>
              </li>
            ))}
          </ol>
        </>
      )}
      <button
        type="button"
        onClick={fechar}
      >
        Fechar documento
      </button>
    </article>,
    document.body,
  )
}

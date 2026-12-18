import { useState } from "react"

import type { ClientInstance } from "../../../../api/kubb/.kubb/client"
import { getApiV1EscalasFormasFormaidPertence } from "../../../../api/kubb/clients/getApiV1EscalasFormasFormaidPertence"
import { postApiV1EscalasComparar } from "../../../../api/kubb/clients/postApiV1EscalasComparar"
import type { EscalaComparacaoDto } from "../../../../api/kubb/types/EscalaComparacaoDto"
import type { EscalaInicializacaoDto } from "../../../../api/kubb/types/EscalaInicializacaoDto"
import type { PertencimentoDto } from "../../../../api/kubb/types/PertencimentoDto"
import { validarNumerosFinitos } from "../../../../api/maestro/cliente"
import { MaestroError, normalizarErroMaestro } from "../../../../api/maestro/erros"

export interface PainelAnaliseEscalasMaestroProps {
  cliente: ClientInstance
  escalas: EscalaInicializacaoDto[]
}

export default function PainelAnaliseEscalasMaestro({
  cliente,
  escalas,
}: PainelAnaliseEscalasMaestroProps) {
  const formasLista = escalas.flatMap((esc) =>
    esc.formas.map((f) => ({
      formaId: Number(f.id),
      rotulo: `${esc.nome} (Forma ${f.id})`,
    })),
  )

  const [formaPertenceId, setFormaPertenceId] = useState<number>(formasLista[0]?.formaId ?? 1)
  const [tonicaPertenceId, setTonicaPertenceId] = useState<number>(60)
  const [notaConsultaId, setNotaConsultaId] = useState<number>(67)
  const [pertenceResp, setPertenceResp] = useState<PertencimentoDto | null>(null)
  const [erroPertence, setErroPertence] = useState<MaestroError | null>(null)

  const [formaAId, setFormaAId] = useState<number>(formasLista[0]?.formaId ?? 1)
  const [formaBId, setFormaBId] = useState<number>(formasLista[1]?.formaId ?? 2)
  const [incluirTonicas, setIncluirTonicas] = useState<boolean>(false)
  const [tonicaAId, setTonicaAId] = useState<number>(60)
  const [tonicaBId, setTonicaBId] = useState<number>(69)
  const [comparacaoResp, setComparacaoResp] = useState<EscalaComparacaoDto | null>(null)
  const [erroComp, setErroComp] = useState<MaestroError | null>(null)

  async function verificarPertencimento(notaAlvo = notaConsultaId) {
    setErroPertence(null)
    try {
      const resp = await getApiV1EscalasFormasFormaidPertence({
        client: cliente,
        path: { formaId: formaPertenceId },
        query: { tonicaId: tonicaPertenceId, notaId: notaAlvo },
      })
      if (typeof resp.data === "string") {
        throw new MaestroError(500, { mensagem: resp.data || "Resposta textual inesperada." })
      }
      setPertenceResp(resp.data)
    } catch (erro) {
      setPertenceResp(null)
      setErroPertence(normalizarErroMaestro(erro))
    }
  }

  async function compararEscalas() {
    setErroComp(null)
    try {
      const body = validarNumerosFinitos({
        formaAId,
        formaBId,
        tonicaAId: incluirTonicas ? tonicaAId : null,
        tonicaBId: incluirTonicas ? tonicaBId : null,
      })
      const resp = await postApiV1EscalasComparar({
        client: cliente,
        body,
      })
      if (typeof resp.data === "string") {
        throw new MaestroError(500, { mensagem: resp.data || "Resposta textual inesperada." })
      }
      setComparacaoResp(resp.data)
    } catch (erro) {
      setComparacaoResp(null)
      setErroComp(normalizarErroMaestro(erro))
    }
  }

  return (
    <div style={{ display: "grid", gap: 16, marginTop: 14 }}>
      {/* E13: Pertencimento */}
      <article className="mochila-card">
        <div
          className="mochila-row-wrap"
          style={{ marginTop: 0, justifyContent: "space-between" }}
        >
          <span className="mochila-eyebrow">E13 · Pertencimento sonoro e escrito</span>
          <small
            className="mochila-sub"
            style={{ marginTop: 0 }}
          >
            Referência fixa: 440 Hz
          </small>
        </div>

        <div
          className="mochila-row-wrap"
          style={{ alignItems: "flex-end" }}
        >
          <label
            className="mochila-label"
            style={{ minWidth: 160, flex: 1 }}
          >
            Forma
            <select
              className="mochila-input"
              aria-label="Forma da escala (E13)"
              value={formaPertenceId}
              onChange={(e) => setFormaPertenceId(Number(e.target.value))}
            >
              {formasLista.map((f) => (
                <option
                  key={f.formaId}
                  value={f.formaId}
                >
                  {f.rotulo}
                </option>
              ))}
            </select>
          </label>
          <label
            className="mochila-label"
            style={{ width: 110 }}
          >
            Tônica ID
            <input
              type="number"
              className="mochila-input"
              aria-label="Tônica ID (E13)"
              value={tonicaPertenceId}
              onChange={(e) => setTonicaPertenceId(Number(e.target.value))}
            />
          </label>
          <label
            className="mochila-label"
            style={{ width: 110 }}
          >
            Nota ID
            <input
              type="number"
              className="mochila-input"
              aria-label="Nota consultada ID (E13)"
              value={notaConsultaId}
              onChange={(e) => setNotaConsultaId(Number(e.target.value))}
            />
          </label>
          <button
            type="button"
            className="mochila-btn mochila-btn--primario"
            onClick={() => void verificarPertencimento()}
          >
            Verificar pertencimento (E13)
          </button>
          <button
            type="button"
            className="mochila-btn"
            onClick={() => {
              setNotaConsultaId(160)
              void verificarPertencimento(160)
            }}
          >
            Testar B#3 (enarmonia)
          </button>
          <button
            type="button"
            className="mochila-btn"
            onClick={() => {
              setNotaConsultaId(165)
              void verificarPertencimento(165)
            }}
          >
            Testar E#4 (grafia null)
          </button>
        </div>

        {erroPertence && (
          <p
            role="alert"
            className="mochila-alerta"
          >
            {erroPertence.codigo}: {erroPertence.message}
          </p>
        )}

        {pertenceResp && (
          <div
            className="mochila-kubb-box"
            style={{ marginTop: 12 }}
          >
            <p
              className="mochila-sub"
              style={{ marginTop: 0 }}
            >
              Estado: <strong>{pertenceResp.estado}</strong> · Sonoramente:{" "}
              <strong>{pertenceResp.pertenceSonoramente ? "Sim" : "Não"}</strong> · Na escrita:{" "}
              <strong>
                {pertenceResp.pertenceNaEscrita === null
                  ? "Limitação de grafia (null)"
                  : pertenceResp.pertenceNaEscrita
                    ? "Sim"
                    : "Não pertence na escrita"}
              </strong>
              {pertenceResp.grafiaEsperada
                ? ` · Grafia esperada: ${pertenceResp.grafiaEsperada}`
                : ""}
            </p>
          </div>
        )}
      </article>

      {/* E16: Comparação de escalas */}
      <article className="mochila-card">
        <span className="mochila-eyebrow">E16 · Comparação estrutural e de classes sonoras</span>
        <div
          className="mochila-row-wrap"
          style={{ alignItems: "flex-end" }}
        >
          <label
            className="mochila-label"
            style={{ minWidth: 160, flex: 1 }}
          >
            Forma A
            <select
              className="mochila-input"
              aria-label="Forma A (E16)"
              value={formaAId}
              onChange={(e) => setFormaAId(Number(e.target.value))}
            >
              {formasLista.map((f) => (
                <option
                  key={f.formaId}
                  value={f.formaId}
                >
                  {f.rotulo}
                </option>
              ))}
            </select>
          </label>
          <label
            className="mochila-label"
            style={{ minWidth: 160, flex: 1 }}
          >
            Forma B
            <select
              className="mochila-input"
              aria-label="Forma B (E16)"
              value={formaBId}
              onChange={(e) => setFormaBId(Number(e.target.value))}
            >
              {formasLista.map((f) => (
                <option
                  key={f.formaId}
                  value={f.formaId}
                >
                  {f.rotulo}
                </option>
              ))}
            </select>
          </label>
          <label className="mochila-check-inline">
            <input
              type="checkbox"
              checked={incluirTonicas}
              onChange={(e) => setIncluirTonicas(e.target.checked)}
            />
            Incluir tônicas (modo classesSonoras)
          </label>
        </div>

        {incluirTonicas && (
          <div
            className="mochila-row-wrap"
            style={{ alignItems: "flex-end" }}
          >
            <label
              className="mochila-label"
              style={{ width: 120 }}
            >
              Tônica A ID
              <input
                type="number"
                className="mochila-input"
                aria-label="Tônica A ID (E16)"
                value={tonicaAId}
                onChange={(e) => setTonicaAId(Number(e.target.value))}
              />
            </label>
            <label
              className="mochila-label"
              style={{ width: 120 }}
            >
              Tônica B ID
              <input
                type="number"
                className="mochila-input"
                aria-label="Tônica B ID (E16)"
                value={tonicaBId}
                onChange={(e) => setTonicaBId(Number(e.target.value))}
              />
            </label>
          </div>
        )}

        <div className="mochila-row-wrap">
          <button
            type="button"
            className="mochila-btn mochila-btn--primario"
            onClick={() => void compararEscalas()}
          >
            Comparar escalas (E16)
          </button>
        </div>

        {erroComp && (
          <p
            role="alert"
            className="mochila-alerta"
          >
            {erroComp.codigo}: {erroComp.message}
          </p>
        )}

        {comparacaoResp && (
          <div
            className="mochila-kubb-box"
            style={{ marginTop: 12 }}
          >
            <p
              className="mochila-sub"
              style={{ marginTop: 0 }}
            >
              Modo: <strong>{comparacaoResp.modo}</strong> · Mesma estrutura cromática:{" "}
              <strong>{comparacaoResp.mesmaEstruturaCromatica ? "Sim" : "Não"}</strong> · Mesma
              estrutura intervalar:{" "}
              <strong>{comparacaoResp.mesmaEstruturaIntervalar ? "Sim" : "Não"}</strong>
            </p>
            {comparacaoResp.comparacaoAbsoluta && (
              <p className="mochila-sub">
                Mesmas classes sonoras:{" "}
                <strong>
                  {comparacaoResp.comparacaoAbsoluta.mesmasClassesSonoras ? "Sim" : "Não"}
                </strong>{" "}
                · Classes em comum: {comparacaoResp.comparacaoAbsoluta.classesEmComum.join(", ")}
              </p>
            )}
          </div>
        )}
      </article>
    </div>
  )
}

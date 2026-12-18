import { useState } from "react"

import type { ClientInstance } from "../../../../api/kubb/.kubb/client"
import { getApiV1IntervalosComparar } from "../../../../api/kubb/clients/getApiV1IntervalosComparar"
import { getApiV1IntervalosIdAplicar } from "../../../../api/kubb/clients/getApiV1IntervalosIdAplicar"
import { getApiV1IntervalosIdExpandir } from "../../../../api/kubb/clients/getApiV1IntervalosIdExpandir"
import { getApiV1IntervalosIdInversao } from "../../../../api/kubb/clients/getApiV1IntervalosIdInversao"
import { getApiV1IntervalosIdReduzir } from "../../../../api/kubb/clients/getApiV1IntervalosIdReduzir"
import { postApiV1IntervalosCompararLote } from "../../../../api/kubb/clients/postApiV1IntervalosCompararLote"
import type { IntervaloAplicacaoDto } from "../../../../api/kubb/types/IntervaloAplicacaoDto"
import type { IntervaloComparacaoDto } from "../../../../api/kubb/types/IntervaloComparacaoDto"
import type { IntervaloDto } from "../../../../api/kubb/types/IntervaloDto"
import type { IntervaloTransformacaoDto } from "../../../../api/kubb/types/IntervaloTransformacaoDto"
import type { RespostaLoteIntervalosDto } from "../../../../api/kubb/types/RespostaLoteIntervalosDto"
import { tocarFrequenciasMaestro } from "../../../../api/maestro/audio"
import { validarNumerosFinitos } from "../../../../api/maestro/cliente"
import { MaestroError, normalizarErroMaestro } from "../../../../api/maestro/erros"

export interface PainelIntervalosMaestroProps {
  cliente: ClientInstance
  referenciaHz: number
  intervalos: IntervaloDto[]
}

export default function PainelIntervalosMaestro({
  cliente,
  referenciaHz,
  intervalos,
}: PainelIntervalosMaestroProps) {
  const intervaloPadrao = intervalos.find((i) => i.simbolo === "5J") ?? intervalos[0] ?? null

  const [intervaloId, setIntervaloId] = useState<number>(
    intervaloPadrao ? Number(intervaloPadrao.id) : 9,
  )
  const [notaAplicarId, setNotaAplicarId] = useState<number>(66)
  const [direcaoId, setDirecaoId] = useState<number>(1)
  const [aplicacao, setAplicacao] = useState<IntervaloAplicacaoDto | null>(null)
  const [erroAplicacao, setErroAplicacao] = useState<MaestroError | null>(null)

  const [notaIniId, setNotaIniId] = useState<number>(60)
  const [notaFimId, setNotaFimId] = useState<number>(67)
  const [comparacao, setComparacao] = useState<IntervaloComparacaoDto | null>(null)
  const [loteResp, setLoteResp] = useState<RespostaLoteIntervalosDto | null>(null)
  const [erroComparacao, setErroComparacao] = useState<MaestroError | null>(null)

  const [oitavasAdicionais, setOitavasAdicionais] = useState<number>(1)
  const [transformacao, setTransformacao] = useState<IntervaloTransformacaoDto | null>(null)
  const [erroTransf, setErroTransf] = useState<MaestroError | null>(null)

  const intervaloSelecionado =
    intervalos.find((i) => Number(i.id) === intervaloId) ?? intervaloPadrao
  const ehUnissono = intervaloSelecionado?.simbolo === "1J"

  async function executarAplicar() {
    setErroAplicacao(null)
    try {
      const resp = await getApiV1IntervalosIdAplicar({
        client: cliente,
        path: { id: intervaloId },
        query: {
          notaId: notaAplicarId,
          ...(ehUnissono ? {} : { direcaoId }),
          referenciaHz,
        },
      })
      if (typeof resp.data === "string") {
        throw new MaestroError(500, { mensagem: resp.data || "Resposta textual inesperada." })
      }
      setAplicacao(resp.data)
    } catch (erro) {
      setAplicacao(null)
      setErroAplicacao(normalizarErroMaestro(erro))
    }
  }

  async function executarComparar(ini = notaIniId, fim = notaFimId) {
    setErroComparacao(null)
    try {
      const resp = await getApiV1IntervalosComparar({
        client: cliente,
        query: {
          notaInicialId: ini,
          notaFinalId: fim,
          referenciaHz,
        },
      })
      if (typeof resp.data === "string") {
        throw new MaestroError(500, { mensagem: resp.data || "Resposta textual inesperada." })
      }
      setComparacao(resp.data)
    } catch (erro) {
      setComparacao(null)
      setErroComparacao(normalizarErroMaestro(erro))
    }
  }

  async function executarLote() {
    setErroComparacao(null)
    try {
      const body = validarNumerosFinitos({
        pares: [
          { notaInicialId: 60, notaFinalId: 64 },
          { notaInicialId: 60, notaFinalId: 99999 },
        ],
        referenciaHz,
      })
      const resp = await postApiV1IntervalosCompararLote({
        client: cliente,
        body,
      })
      if (typeof resp.data === "string") {
        throw new MaestroError(500, { mensagem: resp.data || "Resposta textual inesperada." })
      }
      setLoteResp(resp.data)
    } catch (erro) {
      setLoteResp(null)
      setErroComparacao(normalizarErroMaestro(erro))
    }
  }

  async function executarTransformacao(tipo: "inversao" | "reduzir" | "expandir") {
    setErroTransf(null)
    try {
      const resp =
        tipo === "inversao"
          ? await getApiV1IntervalosIdInversao({ client: cliente, path: { id: intervaloId } })
          : tipo === "reduzir"
            ? await getApiV1IntervalosIdReduzir({ client: cliente, path: { id: intervaloId } })
            : await getApiV1IntervalosIdExpandir({
                client: cliente,
                path: { id: intervaloId },
                query: { oitavasAdicionais },
              })
      if (typeof resp.data === "string") {
        throw new MaestroError(500, { mensagem: resp.data || "Resposta textual inesperada." })
      }
      setTransformacao(resp.data)
    } catch (erro) {
      setTransformacao(null)
      setErroTransf(normalizarErroMaestro(erro))
    }
  }

  return (
    <div style={{ display: "grid", gap: 16, marginTop: 14 }}>
      {/* I11: Aplicar intervalo */}
      <article className="mochila-card">
        <span className="mochila-eyebrow">I11 · Aplicar intervalo preservando grafia</span>
        <div
          className="mochila-row-wrap"
          style={{ alignItems: "flex-end" }}
        >
          <label
            className="mochila-label"
            style={{ minWidth: 150, flex: 1 }}
          >
            Intervalo
            <select
              className="mochila-input"
              aria-label="Intervalo para aplicar ou transformar"
              value={intervaloId}
              onChange={(e) => setIntervaloId(Number(e.target.value))}
            >
              {intervalos.map((int) => (
                <option
                  key={Number(int.id)}
                  value={Number(int.id)}
                >
                  {int.simbolo} · {int.nome}
                </option>
              ))}
            </select>
          </label>
          <label
            className="mochila-label"
            style={{ width: 110 }}
          >
            Nota ID
            <input
              type="number"
              className="mochila-input"
              aria-label="ID da nota base (I11)"
              value={notaAplicarId}
              onChange={(e) => setNotaAplicarId(Number(e.target.value))}
            />
          </label>
          <label
            className="mochila-label"
            style={{ minWidth: 130 }}
          >
            Direção
            <select
              className="mochila-input"
              aria-label="Direção do intervalo (I11)"
              disabled={ehUnissono}
              value={direcaoId}
              onChange={(e) => setDirecaoId(Number(e.target.value))}
            >
              <option value={1}>Ascendente</option>
              <option value={2}>Descendente</option>
            </select>
          </label>
          <button
            type="button"
            className="mochila-btn mochila-btn--primario"
            onClick={() => void executarAplicar()}
          >
            Aplicar intervalo (I11)
          </button>
        </div>

        {erroAplicacao && (
          <p
            role="alert"
            className="mochila-alerta"
          >
            {erroAplicacao.codigo}: {erroAplicacao.message}
          </p>
        )}

        {aplicacao && (
          <div
            className="mochila-aviso-banner"
            style={{ marginTop: 12, marginBottom: 0 }}
          >
            <span>
              <strong>
                {aplicacao.notaInicial.cifra}
                {aplicacao.notaInicial.oitava}
              </strong>{" "}
              + {aplicacao.intervalo.simbolo} →{" "}
              <strong>
                {aplicacao.notaResultante.cifra}
                {aplicacao.notaResultante.oitava}
              </strong>{" "}
              ({Number(aplicacao.notaResultante.hz).toFixed(2)} Hz)
            </span>
            <button
              type="button"
              className="mochila-btn mochila-btn--compacto"
              style={{ marginLeft: 10 }}
              onClick={() =>
                void tocarFrequenciasMaestro([
                  Number(aplicacao.notaInicial.hz),
                  Number(aplicacao.notaResultante.hz),
                ])
              }
            >
              ▶ Ouvir par
            </button>
          </div>
        )}
      </article>

      {/* I10 & I15: Comparar notas e lote */}
      <article className="mochila-card">
        <span className="mochila-eyebrow">I10 &amp; I15 · Comparação e Lote</span>
        <div
          className="mochila-row-wrap"
          style={{ alignItems: "flex-end" }}
        >
          <label
            className="mochila-label"
            style={{ width: 120 }}
          >
            Nota inicial ID
            <input
              type="number"
              className="mochila-input"
              aria-label="Nota inicial ID (I10)"
              value={notaIniId}
              onChange={(e) => setNotaIniId(Number(e.target.value))}
            />
          </label>
          <label
            className="mochila-label"
            style={{ width: 120 }}
          >
            Nota final ID
            <input
              type="number"
              className="mochila-input"
              aria-label="Nota final ID (I10)"
              value={notaFimId}
              onChange={(e) => setNotaFimId(Number(e.target.value))}
            />
          </label>
          <button
            type="button"
            className="mochila-btn mochila-btn--primario"
            onClick={() => void executarComparar()}
          >
            Comparar (I10)
          </button>
          <button
            type="button"
            className="mochila-btn"
            onClick={() => {
              setNotaIniId(63)
              setNotaFimId(64)
              void executarComparar(63, 64)
            }}
          >
            Testar não catalogado (Eb4 → E4)
          </button>
          <button
            type="button"
            className="mochila-btn"
            onClick={() => void executarLote()}
          >
            Comparar lote exemplo (I15)
          </button>
        </div>

        {erroComparacao && (
          <p
            role="alert"
            className="mochila-alerta"
          >
            {erroComparacao.codigo}: {erroComparacao.message}
          </p>
        )}

        {comparacao && (
          <div
            className="mochila-kubb-box"
            style={{ marginTop: 12 }}
          >
            <p
              className="mochila-sub"
              style={{ marginTop: 0 }}
            >
              Estado: <strong>{comparacao.estado}</strong> · Grau {comparacao.grau} ·{" "}
              {comparacao.semitons} semitom(ns) ·{" "}
              {comparacao.intervalo
                ? `${comparacao.intervalo.simbolo} (${comparacao.intervalo.nome})`
                : "Sem intervalo catalogado (null)"}
            </p>
          </div>
        )}

        {loteResp && (
          <ul
            className="mochila-plan-list"
            style={{ marginTop: 12 }}
            aria-label="Resultado do lote I15"
          >
            {loteResp.itens.map((item, idx) => (
              <li
                key={idx}
                className="mochila-plan-item"
                style={{ padding: "8px 12px" }}
              >
                <span>
                  Par {item.notaInicialId} → {item.notaFinalId}: <strong>HTTP {item.status}</strong>{" "}
                  ({item.codigo}){" "}
                  {item.resultado?.intervalo
                    ? `· ${item.resultado.intervalo.simbolo}`
                    : item.mensagem
                      ? `· ${item.mensagem}`
                      : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </article>

      {/* I12, I13, I14: Transformações */}
      <article className="mochila-card">
        <span className="mochila-eyebrow">I12 / I13 / I14 · Inversão, Redução e Expansão</span>
        <div
          className="mochila-row-wrap"
          style={{ alignItems: "flex-end" }}
        >
          <button
            type="button"
            className="mochila-btn"
            onClick={() => void executarTransformacao("inversao")}
          >
            Inverter (I12)
          </button>
          <button
            type="button"
            className="mochila-btn"
            onClick={() => void executarTransformacao("reduzir")}
          >
            Reduzir (I13)
          </button>
          <label
            className="mochila-label"
            style={{ width: 130 }}
          >
            Oitavas adicionais
            <input
              type="number"
              className="mochila-input"
              aria-label="Oitavas adicionais (I14)"
              min={0}
              max={6}
              value={oitavasAdicionais}
              onChange={(e) => setOitavasAdicionais(Number(e.target.value))}
            />
          </label>
          <button
            type="button"
            className="mochila-btn"
            onClick={() => void executarTransformacao("expandir")}
          >
            Expandir (I14)
          </button>
        </div>

        {erroTransf && (
          <p
            role="alert"
            className="mochila-alerta"
          >
            {erroTransf.codigo}: {erroTransf.message}
          </p>
        )}

        {transformacao && (
          <div
            className="mochila-kubb-box"
            style={{ marginTop: 12 }}
          >
            <p
              className="mochila-sub"
              style={{ marginTop: 0 }}
            >
              Operação: <strong>{transformacao.operacao}</strong> · Estado:{" "}
              <strong>{transformacao.estado}</strong> · Resultado:{" "}
              {transformacao.intervaloResultado
                ? `${transformacao.intervaloResultado.simbolo} (${transformacao.intervaloResultado.nome})`
                : "Não catalogado (null)"}{" "}
              · Grau {String(transformacao.grauResultado)} /{" "}
              {String(transformacao.semitonsResultado)} st
            </p>
          </div>
        )}
      </article>
    </div>
  )
}

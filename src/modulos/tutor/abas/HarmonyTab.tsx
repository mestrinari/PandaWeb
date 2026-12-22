import { useEffect, useRef, useState } from "react"

import type { AnaliseMusicalResponse } from "../../../api/harmonia/contrato"
import {
  ENDPOINT_HARMONIA_DIRETO,
  type ResultadoTesteConexao,
  enviarAnaliseHarmonia,
  normalizarEndpointAnaliseHarmonia,
  resolverEndpointAnaliseHarmonia,
  testarConexaoHarmonia,
} from "../../../api/harmonia/http"
import { jobMusicaTerminal } from "../../../api/musica/contrato"
import type { SessaoAudio, Take } from "../../../audio/sessao/SessaoAudio"
import { BotaoTutor as B, CampoTutor as F } from "../../../compartilhado/ui"
import HarmoniaApiModal from "../HarmoniaApiModal"
import { Section } from "../Paineis"
import type { useAnaliseMusical } from "../useAnaliseMusical"

const CHAVE_URL_API = "panda.harmonia.apiUrl"

function lerUrlSalva(): string {
  try {
    return localStorage.getItem(CHAVE_URL_API)?.trim() || ""
  } catch {
    return ""
  }
}

function salvarUrl(valor: string) {
  try {
    const limpa = valor.trim()
    if (limpa) localStorage.setItem(CHAVE_URL_API, limpa)
    else localStorage.removeItem(CHAVE_URL_API)
  } catch {
    // localStorage indisponível no contexto atual.
  }
}

function fmtIntervalo(inicio: number, fim: number) {
  const f = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`
  return `${f(inicio)}–${f(fim)}`
}

export default function HarmonyTab({
  audio,
  take,
  analise,
}: {
  audio?: SessaoAudio
  take?: Take | null
  analise?: ReturnType<typeof useAnaliseMusical>
}) {
  const [vocabulario, setVocabulario] = useState("auto")
  const [unificar, setUnificar] = useState(true)
  const [urlApi, setUrlApi] = useState(() => lerUrlSalva() || resolverEndpointAnaliseHarmonia())
  const [testandoConexao, setTestandoConexao] = useState(false)
  const [statusConexao, setStatusConexao] = useState<ResultadoTesteConexao | null>(null)
  const [enviandoApi, setEnviandoApi] = useState(false)
  const [erroApi, setErroApi] = useState<string | null>(null)
  const [resultadoApi, setResultadoApi] = useState<AnaliseMusicalResponse | null>(null)
  const [modalApiAberto, setModalApiAberto] = useState(false)
  const abortApiRef = useRef<AbortController | null>(null)
  const abortTesteRef = useRef<AbortController | null>(null)

  useEffect(() => {
    return () => {
      abortTesteRef.current?.abort()
      abortTesteRef.current = null
    }
  }, [])

  useEffect(() => {
    abortApiRef.current?.abort()
    abortApiRef.current = null
    // setEnviandoApi(false)
    // setErroApi(null)
    // setResultadoApi(null)
    // setModalApiAberto(false)
    return () => {
      abortApiRef.current?.abort()
      abortApiRef.current = null
    }
  }, [take?.id])

  async function enviarParaApi() {
    if (!audio || !take || enviandoApi) return
    abortApiRef.current?.abort()
    const ctrl = new AbortController()
    abortApiRef.current = ctrl
    setEnviandoApi(true)
    setErroApi(null)
    try {
      const endpoint = normalizarEndpointAnaliseHarmonia(urlApi)
      const wav = await audio.exportarParaAnaliseMusical(take.id, ctrl.signal)
      const resposta = await enviarAnaliseHarmonia(wav, take.nome, ctrl.signal, { endpoint })
      if (ctrl.signal.aborted) return
      setResultadoApi(resposta)
      setModalApiAberto(true)
    } catch (erro) {
      if (!ctrl.signal.aborted) {
        setErroApi(
          erro instanceof Error ? erro.message : "Falha ao enviar take para a API de harmonia.",
        )
      }
    } finally {
      if (abortApiRef.current === ctrl) {
        abortApiRef.current = null
      }
      setEnviandoApi(false)
    }
  }

  async function testarConexao() {
    abortTesteRef.current?.abort()
    const ctrl = new AbortController()
    abortTesteRef.current = ctrl
    setTestandoConexao(true)
    setStatusConexao(null)
    try {
      const resultadoTeste = await testarConexaoHarmonia(urlApi, ctrl.signal)
      if (!ctrl.signal.aborted) {
        setStatusConexao(resultadoTeste)
      }
    } finally {
      if (abortTesteRef.current === ctrl) {
        abortTesteRef.current = null
      }
      setTestandoConexao(false)
    }
  }

  const job = analise?.jobsAtivos.chords
  const rodando = Boolean(job && !jobMusicaTerminal(job))
  const resultado = analise?.resultados?.chords
  const erro = analise?.erros.chords

  const sequencia = resultado?.sequencia ?? []

  const comparativo = resultado?.comparativo ?? []

  return (
    <div className="tab-stack">
      <div className="rhythm-toolbar">
        <B
          primary
          disabled={!analise?.disponivel || !take || rodando}
          onClick={() =>
            void analise?.executar("chords", {
              btc_vocabulary: vocabulario,
              merge_consecutive_chords: unificar,
            })
          }
        >
          {rodando ? "Analisando harmonia…" : "Analisar harmonia"}
        </B>

        {rodando && <B onClick={() => void analise?.cancelar("chords")}>Cancelar</B>}
        <B
          disabled={!audio || !take || enviandoApi || !urlApi.trim()}
          onClick={() => void enviarParaApi()}
        >
          {enviandoApi ? "Enviando para API…" : "Enviar para API"}
        </B>
        {enviandoApi && <B onClick={() => abortApiRef.current?.abort()}>Cancelar envio</B>}
        {resultadoApi && !enviandoApi && (
          <B onClick={() => setModalApiAberto(true)}>Ver retorno da API</B>
        )}
        <span>
          {!analise?.disponivel
            ? "Modo estático (sem gateway local)"
            : !take
              ? "Importe ou grave um take no cabeçalho para analisar"
              : resultado
                ? "Resultado real (Chordino + BTC)"
                : "Prévia ilustrativa até executar a análise"}
        </span>
      </div>
      {erro && <p role="alert">{erro}</p>}
      {erroApi && <p role="alert">{erroApi}</p>}

      <div className="harmonia-api-config">
        <F label="URL da API de harmonia">
          <input
            type="url"
            value={urlApi}
            onChange={(e) => {
              const valor = e.target.value
              setUrlApi(valor)
              salvarUrl(valor)
              setStatusConexao(null)
              setErroApi(null)
            }}
            placeholder={ENDPOINT_HARMONIA_DIRETO}
          />
        </F>
        <B
          disabled={testandoConexao || !urlApi.trim()}
          onClick={() => void testarConexao()}
        >
          {testandoConexao ? "Testando…" : "Testar conexão"}
        </B>
        {statusConexao && (
          <p
            role={statusConexao.ok ? "status" : "alert"}
            className={`harmonia-api-status ${statusConexao.ok ? "ok" : "erro"}`}
          >
            {statusConexao.mensagem}
          </p>
        )}
      </div>

      <div className="summary-strip">
        <div>
          <small>TONALIDADE ESTIMADA</small>
          <strong>{resultado ? resultado.tonalidade : "—"}</strong>
          <span>
            {resultado
              ? `${resultado.acordeBase} · ${Math.round(resultado.confiancaTonalidade * 100)}% de peso`
              : "Aguardando análise"}
          </span>
        </div>
        <div>
          <small>ACORDES ENCONTRADOS</small>
          <strong>{resultado ? resultado.acordesDistintos : "—"}</strong>
          <span>{resultado ? `${resultado.sequencia.length} segmentos` : "Sem segmentos"}</span>
        </div>
        <div>
          <small>ACORDO ENTRE MOTORES</small>
          <strong>{resultado ? `${resultado.acordoMedioPct}%` : "—"}</strong>
          <span>
            {resultado
              ? `Chordino: ${resultado.motores.chordino ? "ok" : "off"} · BTC: ${resultado.motores.btc ? "ok" : "off"}`
              : "Chordino vs BTC"}
          </span>
        </div>
      </div>

      <Section
        title="Sequência de acordes"
        note={
          resultado ? "Clique em um acorde para ouvir o trecho" : "Nenhum acorde analisado ainda"
        }
      >
        <div className="chord-timeline">
          {sequencia.length ? (
            sequencia.slice(0, 24).map((seg, i) => (
              <button
                type="button"
                key={`${seg.inicio}-${i}`}
                className={seg.acorde.includes("m") ? "minor" : ""}
                onClick={() => {
                  if (take && audio) audio.buscar(seg.inicio)
                }}
              >
                <small>{i + 1}</small>
                <strong>{seg.acorde}</strong>
                <span>{seg.duracao.toFixed(1)} s</span>
              </button>
            ))
          ) : (
            <p>Importe um take e clique em Analisar harmonia.</p>
          )}
        </div>
      </Section>

      <div className="two-cards">
        <Section title="Comparativo bruto">
          <table className="soft-table">
            <thead>
              <tr>
                <th>Trecho</th>
                <th>Chordino</th>
                <th>BTC</th>
                <th>Acordo</th>
              </tr>
            </thead>
            <tbody>
              {comparativo.map((r, idx) => (
                <tr key={`${r.inicio}-${idx}`}>
                  <td>{fmtIntervalo(r.inicio, r.fim)}</td>
                  <td>{r.chordino}</td>
                  <td>{r.btc}</td>
                  <td>{r.acordoPct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
        <details className="t-accordion harmony-params">
          <summary>
            Parâmetros IA{" "}
            <span>
              {vocabulario === "25"
                ? "Reduzido (25)"
                : vocabulario === "170"
                  ? "Ampliado (170)"
                  : "Auto"}
            </span>
          </summary>
          <div className="accordion-body">
            <label className="check-line">
              <input
                type="checkbox"
                checked={unificar}
                onChange={(e) => setUnificar(e.target.checked)}
              />{" "}
              Unificar acordes consecutivos
            </label>
            <F label="Vocabulário BTC">
              <select
                value={vocabulario}
                onChange={(e) => setVocabulario(e.target.value)}
              >
                <option value="auto">Automático (pelo checkpoint)</option>
                <option value="170">Ampliado (170 classes)</option>
                <option value="25">Reduzido (25 classes)</option>
              </select>
            </F>
          </div>
        </details>
      </div>
      {modalApiAberto && resultadoApi && (
        <HarmoniaApiModal
          resultado={resultadoApi}
          nomeTake={take?.nome}
          onClose={() => setModalApiAberto(false)}
        />
      )}
    </div>
  )
}

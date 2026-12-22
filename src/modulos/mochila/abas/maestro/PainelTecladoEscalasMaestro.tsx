import { Suspense, lazy, useEffect, useMemo, useState } from "react"

import { useQuery } from "@tanstack/react-query"

import { getApiV1EscalasFormasFormaidGerar } from "../../../../api/kubb/clients/getApiV1EscalasFormasFormaidGerar"
import { getApiV1TeoriaMusicalTeclado } from "../../../../api/kubb/clients/getApiV1TeoriaMusicalTeclado"
import type { EscalaMaterializadaDto } from "../../../../api/kubb/types/EscalaMaterializadaDto"
import type { NotaDto } from "../../../../api/kubb/types/NotaDto"
import type { TecladoDto } from "../../../../api/kubb/types/TecladoDto"
import { pararAudioMaestro, tocarFrequenciasMaestro } from "../../../../api/maestro/audio"
import { ehIdNotaValido } from "../../../../api/maestro/cliente"
import { MaestroError, normalizarErroMaestro } from "../../../../api/maestro/erros"
import { criarQueryKeyMaestro, useMaestroSessao } from "../../../../api/maestro/useMaestroSessao"
import { escalaMaestroParaMusicXml } from "../../../OSMD/maestroParaMusicXml"
import PainelAnaliseEscalasMaestro from "./PainelAnaliseEscalasMaestro"
import PainelIntervalosMaestro from "./PainelIntervalosMaestro"
import { criarTransportSimuladoMaestro } from "./transportSimuladoMaestro"

const ScoreViewLazy = lazy(() => import("../../../OSMD/ScoreView"))

export default function PainelTecladoEscalasMaestro() {
  const [modoApi, setModoApi] = useState<"simulado" | "real">("simulado")
  const [subsecao, setSubsecao] = useState<"teclado" | "intervalos" | "analise">("teclado")
  const transportSimulado = useMemo(() => criarTransportSimuladoMaestro(), [])

  const sessao = useMaestroSessao({
    transport: modoApi === "simulado" ? transportSimulado : undefined,
  })

  const [midiInicial, setMidiInicial] = useState(60)
  const [midiFinal, setMidiFinal] = useState(72)
  const [incluirEnarmonias, setIncluirEnarmonias] = useState(true)
  const [notaSelecionadaId, setNotaSelecionadaId] = useState<number | null>(60)

  const [escalaId, setEscalaId] = useState<number>(1)
  const [formaId, setFormaId] = useState<number>(1)
  const [direcaoId, setDirecaoId] = useState<number>(1)
  const [incluirFechamento, setIncluirFechamento] = useState(true)
  const [mostrarPartitura, setMostrarPartitura] = useState(false)

  const escalasDisponiveis = sessao.inicializacao?.escalas ?? []
  const escalaAtual =
    escalasDisponiveis.find((e) => Number(e.id) === escalaId) ?? escalasDisponiveis[0] ?? null
  const formasDisponiveis = escalaAtual?.formas ?? []
  const formaAtual =
    formasDisponiveis.find((f) => Number(f.id) === formaId) ?? formasDisponiveis[0] ?? null

  useEffect(() => {
    if (!escalaAtual) return
    if (Number(escalaAtual.id) !== escalaId) {
      setEscalaId(Number(escalaAtual.id))
    }
    if (formaAtual && Number(formaAtual.id) !== formaId) {
      setFormaId(Number(formaAtual.id))
    }
  }, [escalaAtual, formaAtual, escalaId, formaId])

  const midiInicioSeguro = Math.max(0, Math.min(127, Math.trunc(midiInicial)))
  const midiFimSeguro = Math.max(midiInicioSeguro, Math.min(127, Math.trunc(midiFinal)))

  const consultaTeclado = useQuery<TecladoDto, MaestroError>({
    queryKey: criarQueryKeyMaestro(
      "T04-teclado",
      sessao.baseURL,
      {
        modoApi,
        midiInicial: midiInicioSeguro,
        midiFinal: midiFimSeguro,
        incluirEnarmonias,
      },
      sessao.referenciaHz,
    ),
    retry: false,
    queryFn: async ({ signal }) => {
      try {
        const resp = await getApiV1TeoriaMusicalTeclado({
          client: sessao.cliente,
          signal,
          query: {
            midiInicial: midiInicioSeguro,
            midiFinal: midiFimSeguro,
            referenciaHz: sessao.referenciaHz,
            incluirEnarmonias,
          },
        })
        if (typeof resp.data === "string") {
          throw new MaestroError(500, { mensagem: resp.data || "Resposta textual inesperada." })
        }
        return resp.data
      } catch (erro) {
        throw normalizarErroMaestro(erro)
      }
    },
  })

  const notaSelecionada: NotaDto | null = useMemo(() => {
    if (!consultaTeclado.data || !ehIdNotaValido(notaSelecionadaId)) return null
    for (const tecla of consultaTeclado.data.teclas) {
      if (Number(tecla.notaPrincipal.id) === notaSelecionadaId) return tecla.notaPrincipal
      const enarm = tecla.enarmonias?.find((e) => Number(e.id) === notaSelecionadaId)
      if (enarm) return enarm
    }
    return null
  }, [consultaTeclado.data, notaSelecionadaId])

  const formaIdEfetivo = formaAtual ? Number(formaAtual.id) : formaId
  const direcaoEfetiva =
    formaAtual && formaAtual.direcaoId !== null ? Number(formaAtual.direcaoId) : direcaoId

  const consultaEscala = useQuery<EscalaMaterializadaDto, MaestroError>({
    queryKey: criarQueryKeyMaestro(
      "E12-gerar-escala",
      sessao.baseURL,
      {
        modoApi,
        formaId: formaIdEfetivo,
        tonicaId: notaSelecionadaId,
        direcaoId: direcaoEfetiva,
        incluirFechamento,
      },
      sessao.referenciaHz,
    ),
    enabled: ehIdNotaValido(notaSelecionadaId) && formaIdEfetivo > 0,
    retry: false,
    queryFn: async ({ signal }) => {
      try {
        const resp = await getApiV1EscalasFormasFormaidGerar({
          client: sessao.cliente,
          signal,
          path: { formaId: formaIdEfetivo },
          query: {
            tonicaId: notaSelecionadaId!,
            ...(formaAtual?.direcaoId === null ? { direcaoId: direcaoEfetiva } : {}),
            referenciaHz: sessao.referenciaHz,
            incluirFechamento,
          },
        })
        if (typeof resp.data === "string") {
          throw new MaestroError(500, { mensagem: resp.data || "Resposta textual inesperada." })
        }
        return resp.data
      } catch (erro) {
        throw normalizarErroMaestro(erro)
      }
    },
  })

  const escalaMaterializada = consultaEscala.data ?? null
  const xmlEscala = useMemo(
    () => (escalaMaterializada ? escalaMaestroParaMusicXml(escalaMaterializada) : null),
    [escalaMaterializada],
  )

  return (
    <section
      className="mochila-kubb-box"
      aria-label="Estúdio Maestro (Teclado T04 e Escalas E12)"
    >
      <div
        className="mochila-row-wrap"
        style={{ marginTop: 0, justifyContent: "space-between" }}
      >
        <div>
          <span className="mochila-eyebrow">Maestro · Teclado (T04) &amp; Escalas (E12)</span>
          <p
            className="mochila-sub"
            style={{ marginTop: 4 }}
          >
            Afinação global A4 = <strong>{sessao.referenciaHz} Hz</strong> · grafia enarmônica
            preservada por ID
          </p>
        </div>
        <div
          className="mochila-modo-bar"
          style={{ marginBottom: 0 }}
        >
          <button
            type="button"
            aria-pressed={modoApi === "simulado"}
            className={`mochila-chip-modo ${
              modoApi === "simulado" ? "mochila-chip-modo--ativo" : ""
            }`}
            onClick={() => setModoApi("simulado")}
          >
            Simulado Maestro
          </button>
          <button
            type="button"
            aria-pressed={modoApi === "real"}
            className={`mochila-chip-modo ${modoApi === "real" ? "mochila-chip-modo--ativo" : ""}`}
            onClick={() => setModoApi("real")}
          >
            API Real Maestro
          </button>
        </div>
      </div>

      <div
        className="mochila-row-wrap"
        style={{ alignItems: "flex-end" }}
      >
        {modoApi === "real" && (
          <label
            className="mochila-label"
            style={{ minWidth: 220, flex: 1 }}
          >
            URL do servidor Maestro
            <input
              className="mochila-input"
              aria-label="URL do servidor Maestro"
              value={sessao.baseURL}
              onChange={(e) => sessao.setBaseURL(e.target.value)}
              placeholder="https://localhost:7174"
            />
          </label>
        )}

        <label
          className="mochila-label"
          style={{ width: 130 }}
        >
          Referência A4 (Hz)
          <input
            type="number"
            className="mochila-input"
            aria-label="Referência global A4 em Hz"
            min={420}
            max={460}
            value={sessao.referenciaHz}
            onChange={(e) => sessao.setReferenciaHz(Number(e.target.value))}
          />
        </label>

        <button
          type="button"
          className="mochila-btn"
          disabled={sessao.testandoConexao}
          onClick={() => void sessao.testarConexao()}
        >
          {sessao.testandoConexao ? "Testando..." : "Testar conexão (T01)"}
        </button>
      </div>

      {sessao.ultimoTeste && (
        <p
          role="status"
          className={sessao.ultimoTeste.ok ? "mochila-aviso-banner" : "mochila-alerta"}
          style={{ marginTop: 10, marginBottom: 0 }}
        >
          {sessao.ultimoTeste.ok
            ? `Conexão Maestro OK (${sessao.ultimoTeste.latenciaMs} ms · ${sessao.ultimoTeste.totalTabelas} tabelas · ${sessao.ultimoTeste.totalRegistros} registros)`
            : `Falha na conexão Maestro: ${sessao.ultimoTeste.erro?.message}`}
        </p>
      )}

      <div
        className="mochila-modo-bar"
        style={{ marginTop: 14 }}
        role="group"
        aria-label="Ferramenta Maestro"
      >
        <button
          type="button"
          aria-pressed={subsecao === "teclado"}
          className={`mochila-chip-modo ${subsecao === "teclado" ? "mochila-chip-modo--ativo" : ""}`}
          onClick={() => setSubsecao("teclado")}
        >
          Teclado &amp; Escalas (T04/E12)
        </button>
        <button
          type="button"
          aria-pressed={subsecao === "intervalos"}
          className={`mochila-chip-modo ${subsecao === "intervalos" ? "mochila-chip-modo--ativo" : ""}`}
          onClick={() => setSubsecao("intervalos")}
        >
          Intervalos (I10–I15)
        </button>
        <button
          type="button"
          aria-pressed={subsecao === "analise"}
          className={`mochila-chip-modo ${subsecao === "analise" ? "mochila-chip-modo--ativo" : ""}`}
          onClick={() => setSubsecao("analise")}
        >
          Pertencimento &amp; Comparação (E13/E16)
        </button>
      </div>

      {subsecao === "intervalos" && (
        <PainelIntervalosMaestro
          cliente={sessao.cliente}
          referenciaHz={sessao.referenciaHz}
          intervalos={sessao.inicializacao?.intervalos ?? []}
        />
      )}

      {subsecao === "analise" && (
        <PainelAnaliseEscalasMaestro
          cliente={sessao.cliente}
          escalas={escalasDisponiveis}
        />
      )}

      {subsecao === "teclado" && (
        <>
          {/* Teclado T04 */}
          <div
            className="mochila-row-wrap"
            style={{ alignItems: "flex-end" }}
          >
            <label
              className="mochila-label"
              style={{ width: 110 }}
            >
              MIDI inicial
              <input
                type="number"
                className="mochila-input"
                aria-label="MIDI inicial do teclado"
                min={0}
                max={127}
                value={midiInicial}
                onChange={(e) => setMidiInicial(Number(e.target.value))}
              />
            </label>
            <label
              className="mochila-label"
              style={{ width: 110 }}
            >
              MIDI final
              <input
                type="number"
                className="mochila-input"
                aria-label="MIDI final do teclado"
                min={0}
                max={127}
                value={midiFinal}
                onChange={(e) => setMidiFinal(Number(e.target.value))}
              />
            </label>
            <label className="mochila-check-inline">
              <input
                type="checkbox"
                checked={incluirEnarmonias}
                onChange={(e) => setIncluirEnarmonias(e.target.checked)}
              />
              Incluir enarmonias
            </label>
          </div>

          {consultaTeclado.data && (
            <div
              className="mochila-teclado"
              role="group"
              aria-label="Teclado Maestro"
            >
              {consultaTeclado.data.teclas.map((tecla) => {
                const principalId = Number(tecla.notaPrincipal.id)
                const principalAtiva = notaSelecionadaId === principalId
                return (
                  <div
                    key={Number(tecla.midi)}
                    className={`mochila-tecla ${
                      tecla.tipo === "preta" ? "mochila-tecla--preta" : ""
                    } ${principalAtiva ? "mochila-tecla--ativa" : ""}`}
                  >
                    <button
                      type="button"
                      aria-pressed={principalAtiva}
                      className="mochila-tecla-btn"
                      onClick={() => setNotaSelecionadaId(principalId)}
                    >
                      <strong>
                        {tecla.notaPrincipal.cifra}
                        {tecla.notaPrincipal.oitava}
                      </strong>
                      <small>MIDI {tecla.midi}</small>
                    </button>
                    {tecla.enarmonias?.map((enarm) => {
                      const enarmId = Number(enarm.id)
                      const enarmAtiva = notaSelecionadaId === enarmId
                      return (
                        <button
                          key={enarmId}
                          type="button"
                          aria-pressed={enarmAtiva}
                          className={`mochila-enarmonia-chip ${
                            enarmAtiva ? "mochila-enarmonia-chip--ativa" : ""
                          }`}
                          onClick={() => setNotaSelecionadaId(enarmId)}
                        >
                          {enarm.cifra}
                          {enarm.oitava}
                        </button>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          )}

          {notaSelecionada && (
            <div
              className="mochila-aviso-banner"
              style={{ marginTop: 12, marginBottom: 0 }}
            >
              <span>
                Nota selecionada:{" "}
                <strong>
                  {notaSelecionada.cifra}
                  {notaSelecionada.oitava}
                </strong>{" "}
                (ID {notaSelecionada.id} · MIDI {notaSelecionada.midi} ·{" "}
                <strong>{Number(notaSelecionada.hz).toFixed(2)} Hz</strong>)
              </span>
              <button
                type="button"
                className="mochila-btn mochila-btn--compacto"
                style={{ marginLeft: 10 }}
                onClick={() => void tocarFrequenciasMaestro([Number(notaSelecionada.hz)])}
              >
                ▶ Ouvir nota
              </button>
            </div>
          )}

          {/* Gerador de Escalas E12 */}
          <div
            className="mochila-row-wrap"
            style={{ alignItems: "flex-end" }}
          >
            <label
              className="mochila-label"
              style={{ minWidth: 160, flex: 1 }}
            >
              Escala (T03)
              <select
                className="mochila-input"
                aria-label="Escala Maestro"
                value={escalaAtual ? Number(escalaAtual.id) : escalaId}
                onChange={(e) => {
                  const novoId = Number(e.target.value)
                  setEscalaId(novoId)
                  const achada = escalasDisponiveis.find((x) => Number(x.id) === novoId)
                  if (achada?.formas[0]) setFormaId(Number(achada.formas[0].id))
                }}
              >
                {escalasDisponiveis.map((esc) => (
                  <option
                    key={Number(esc.id)}
                    value={Number(esc.id)}
                  >
                    {esc.nome}
                  </option>
                ))}
              </select>
            </label>

            <label
              className="mochila-label"
              style={{ minWidth: 150, flex: 1 }}
            >
              Forma
              <select
                className="mochila-input"
                aria-label="Forma da escala Maestro"
                value={formaIdEfetivo}
                onChange={(e) => setFormaId(Number(e.target.value))}
              >
                {formasDisponiveis.map((f) => (
                  <option
                    key={Number(f.id)}
                    value={Number(f.id)}
                  >
                    Forma {f.id}
                    {f.direcaoId === 1
                      ? " (Ascendente)"
                      : f.direcaoId === 2
                        ? " (Descendente)"
                        : " (Geral)"}
                  </option>
                ))}
              </select>
            </label>

            <label
              className="mochila-label"
              style={{ minWidth: 140 }}
            >
              Direção
              <select
                className="mochila-input"
                aria-label="Direção da escala"
                value={direcaoEfetiva}
                disabled={formaAtual?.direcaoId !== null}
                onChange={(e) => setDirecaoId(Number(e.target.value))}
              >
                <option value={1}>Ascendente</option>
                <option value={2}>Descendente</option>
              </select>
            </label>

            <label className="mochila-check-inline">
              <input
                type="checkbox"
                checked={incluirFechamento}
                onChange={(e) => setIncluirFechamento(e.target.checked)}
              />
              Incluir fechamento
            </label>
          </div>

          {consultaEscala.error && (
            <div
              role="alert"
              className="mochila-alerta"
            >
              <strong>{consultaEscala.error.codigo}:</strong> {consultaEscala.error.message}
              {consultaEscala.error.detalhes?.ordem && (
                <span> · Grau/ordem: {consultaEscala.error.detalhes.ordem.join(", ")}</span>
              )}
            </div>
          )}

          {escalaMaterializada && (
            <div style={{ marginTop: 14 }}>
              <div
                className="mochila-row-wrap"
                style={{ marginTop: 0, justifyContent: "space-between" }}
              >
                <span
                  className="mochila-sub"
                  style={{ marginTop: 0 }}
                >
                  <strong>{escalaMaterializada.nomeEscala}</strong> ·{" "}
                  {escalaMaterializada.direcao.nomeDirecao} · Fórmula:{" "}
                  <code>{escalaMaterializada.formula.formulaTextual}</code>
                </span>
                <div
                  className="mochila-row-wrap"
                  style={{ marginTop: 0 }}
                >
                  <button
                    type="button"
                    className="mochila-btn mochila-btn--primario mochila-btn--compacto"
                    onClick={() =>
                      void tocarFrequenciasMaestro(
                        escalaMaterializada.notas.map((el) => Number(el.nota.hz)),
                      )
                    }
                  >
                    ▶ Ouvir escala (Hz exato)
                  </button>
                  <button
                    type="button"
                    className="mochila-btn mochila-btn--compacto"
                    onClick={() => void pararAudioMaestro()}
                  >
                    ■ Parar
                  </button>
                  <button
                    type="button"
                    className="mochila-btn mochila-btn--compacto"
                    aria-expanded={mostrarPartitura}
                    onClick={() => setMostrarPartitura((v) => !v)}
                  >
                    {mostrarPartitura ? "Ocultar Partitura" : "Ver na Partitura (OSMD)"}
                  </button>
                </div>
              </div>

              <ol
                className="mochila-escala-lista"
                aria-label="Notas da escala materializada"
              >
                {escalaMaterializada.notas.map((el) => (
                  <li
                    key={`${el.ordem}-${el.nota.id}`}
                    className="mochila-escala-item"
                  >
                    <strong>
                      {el.nota.cifra}
                      {el.nota.oitava}
                    </strong>
                    <small>
                      #{el.ordem}
                      {el.ordemEstrutura === null ? " · fech." : ` · est.${el.ordemEstrutura}`}
                    </small>
                    <small>{Number(el.nota.hz).toFixed(2)} Hz</small>
                  </li>
                ))}
              </ol>

              {mostrarPartitura && xmlEscala && (
                <div style={{ marginTop: 12 }}>
                  <Suspense fallback={<p className="mochila-sub">Carregando partitura OSMD…</p>}>
                    <ScoreViewLazy
                      source={xmlEscala}
                      tituloDownload={`escala-${escalaMaterializada.nomeEscala}-${escalaMaterializada.tonica.cifra}`}
                    />
                  </Suspense>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  )
}

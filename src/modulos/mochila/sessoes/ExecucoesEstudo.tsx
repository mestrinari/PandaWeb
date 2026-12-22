import { useEffect, useRef, useState } from "react"

import { particaoSessao } from "../anotacoes/contratos"
import type { SessaoAnotacoes } from "../anotacoes/contratos"
import ImpressaoEstudo, { type DocumentoEstudo } from "../integracao/DocumentoEstudo"
import type { Plano } from "../planos/api"
import RascunhoEstudo from "../sincronizacao/RascunhoEstudo"
import SincronizacaoConta from "../sincronizacao/SincronizacaoConta"
import { guardar, registro, remover } from "../sincronizacao/banco"
import { SalvoLocalmente } from "../sincronizacao/transporte"
import {
  type AtividadeSessao,
  type EnvioSessao,
  // ErroSessao,
  type OcorrenciaEstudo,
  type ResumoSessao,
  type SessaoExecucao,
  criarApiSessoes,
} from "./api"
import { criarSessaoLocal } from "./sessaoLocal"

function hoje(fuso?: string) {
  const d = new Date()
  if (fuso) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: fuso,
      calendar: "iso8601",
      numberingSystem: "latn",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(d)
    return ["year", "month", "day"]
      .map((type) => parts.find((p) => p.type === type)!.value)
      .join("-")
  }
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-")
}
function fimInicial(inicio: string) {
  const d = new Date(inicio + "T12:00:00Z")
  d.setUTCDate(d.getUTCDate() + 29)
  return d.toISOString().slice(0, 10)
}
const numero = (s: string) => (s === "" ? null : Number(s))
export default function ExecucoesEstudo({
  sessao,
  plano,
  mostrarSincronizacao = true,
  somenteHistorico = false,
}: {
  sessao: SessaoAnotacoes
  plano: Plano | null
  mostrarSincronizacao?: boolean
  somenteHistorico?: boolean
}) {
  const [documento, setDocumento] = useState<DocumentoEstudo | null>(null)
  const [inicio, setInicio] = useState(() => hoje())
  const [fim, setFim] = useState(() => fimInicial(hoje()))
  const [data, setData] = useState(() => hoje(plano?.plano.fusoHorario || undefined))
  const [fuso, setFuso] = useState(plano?.plano.fusoHorario || "")
  const [estado, setEstado] = useState("todas")
  const [pagina, setPagina] = useState(1)
  const [total, setTotal] = useState(0)
  const [historico, setHistorico] = useState<ResumoSessao[]>([])
  const [calendario, setCalendario] = useState<OcorrenciaEstudo[]>([])
  const [atual, setAtual] = useState<SessaoExecucao | null>(null)
  const [aviso, setAviso] = useState("")
  const [ocupado, setOcupado] = useState(false)
  const [pendente, setPendente] = useState<EnvioSessao | null>(null)
  const [medicao, setMedicao] = useState<{
    id: string
    duracao: string
    bpm: string
    observacao: string
  } | null>(null)
  const conexao = useRef<{
    abort: AbortController
    api: ReturnType<typeof criarApiSessoes>
  } | null>(null)
  const enviando = useRef(false)
  const leitura = useRef(0)
  const selecao = useRef(0)
  const preparando = useRef(false)
  const dependencia = useRef<string | null>(null)
  const [local, setLocal] = useState(false)
  const [recuperavel, setRecuperavel] = useState<{
    detalhe: SessaoExecucao
    operacao: string
  } | null>(null)
  const planoId = plano?.plano.publicId
  const idAtual = useRef<string | null>(null)
  idAtual.current = atual?.sessao.publicId || null
  useEffect(() => {
    let ativo = true
    void registro(particaoSessao(sessao), "rascunho", "execucao-local:" + (planoId || "conta"))
      .then((r) => {
        if (ativo && r?.tipo === "rascunho") setRecuperavel(r.valor)
      })
      .catch((e) => {
        if (ativo) setAviso(e.message)
      })
    return () => {
      ativo = false
    }
  }, [sessao, planoId])
  useEffect(() => {
    const atualizar = (e: Event) => {
      const d = (e as CustomEvent).detail
      if (
        enviando.current ||
        d.particao !== particaoSessao(sessao) ||
        !d.rota.startsWith("sessoes-estudo/")
      )
        return
      setPendente(null)
      void acao(async () => {
        await carregar()
        if (!local && idAtual.current === d.confirmacao.recursoPublicId)
          await abrir(d.confirmacao.recursoPublicId, true)
      })
    }
    window.addEventListener("maestro-confirmada", atualizar)
    return () => window.removeEventListener("maestro-confirmada", atualizar)
  }, [sessao, local, pagina, estado, inicio, fim, planoId])
  useEffect(() => {
    const abort = new AbortController()
    conexao.current = { abort, api: criarApiSessoes(sessao, abort.signal) }
    return () => {
      abort.abort()
      conexao.current = null
    }
  }, [sessao])
  async function carregar() {
    const c = conexao.current
    if (!c) return
    const versao = ++leitura.current
    const [hist, cal] = await Promise.allSettled([
      c.api.historico(pagina, estado, inicio, fim, planoId),
      somenteHistorico ? Promise.resolve(null) : c.api.calendario(inicio, fim, planoId),
    ])
    if (c.abort.signal.aborted || versao !== leitura.current) return
    if (hist.status === "fulfilled") {
      setHistorico(hist.value.itens)
      setTotal(hist.value.total)
    } else {
      setHistorico([])
      setTotal(0)
    }
    setCalendario(cal.status === "fulfilled" ? cal.value?.itens || [] : [])
    if (hist.status === "rejected") throw hist.reason
    if (cal.status === "rejected") throw cal.reason
    setAviso("")
  }
  async function acao(fn: () => Promise<void>) {
    try {
      await fn()
    } catch (e) {
      if (conexao.current && !conexao.current.abort.signal.aborted)
        setAviso(e instanceof Error ? e.message : "Operação não confirmada.")
    }
  }
  useEffect(() => {
    void acao(carregar)
  }, [pagina, estado, planoId, somenteHistorico])
  async function abrir(id: string, preservar = false) {
    const c = conexao.current
    if (!c) return
    const v = ++selecao.current
    if (local && dependencia.current) {
      const receipt = await registro(particaoSessao(sessao), "confirmacao", dependencia.current)
      if (receipt?.tipo === "confirmacao") id = receipt.valor.confirmacao.recursoPublicId
    }
    const detail = await c.api.obter(id)
    if (c.abort.signal.aborted || selecao.current !== v) return
    if (local) {
      setMedicao((m) => {
        if (!m) return m
        const origem = atual?.atividades.find((a) => a.publicId === m.id)?.planoAtividadePublicId
        return {
          ...m,
          id: detail.atividades.find((a) => a.planoAtividadePublicId === origem)?.publicId || m.id,
        }
      })
      await remover(particaoSessao(sessao), "rascunho", "execucao-local:" + (planoId || "conta"))
      setRecuperavel(null)
    }
    setAtual(detail)
    setLocal(false)
    dependencia.current = null
    if (!preservar) setMedicao(null)
  }
  async function enviar(envio: EnvioSessao) {
    const c = conexao.current
    if (!c || enviando.current) return
    enviando.current = true
    setOcupado(true)
    setPendente(envio)
    setAviso("")
    try {
      const r = await c.api.enviar(envio)
      if (c.abort.signal.aborted) return
      setPendente(null)
      await carregar()
      await abrir(r.recursoPublicId, true)
      setAviso("Operação confirmada.")
    } catch (e) {
      if (c.abort.signal.aborted) return
      if (e instanceof SalvoLocalmente) {
        if (envio.rota.endsWith("/sessoes")) {
          const b = envio.corpo as {
            publicId: string
            dataReferencia: string
            fusoHorario: string
            agendaPublicId?: string
          }
          const root = envio.rota.split("/")[1]
          const cache = await registro(particaoSessao(sessao), "cache", "planos-estudo/" + root)
          const definition =
            plano?.plano.publicId === root
              ? plano
              : cache?.tipo === "cache"
                ? (cache.valor as Plano)
                : null
          if (definition?.atividades?.length) {
            const detalhe = criarSessaoLocal(
              definition,
              b.publicId,
              b.dataReferencia,
              b.fusoHorario,
              b.agendaPublicId,
            )
            const r = { detalhe, operacao: envio.chave }
            await guardar(
              particaoSessao(sessao),
              "rascunho",
              "execucao-local:" + (planoId || "conta"),
              r,
            )
            dependencia.current = envio.chave
            setRecuperavel(r)
            setAtual(detalhe)
            setLocal(true)
            setPendente(null)
          }
        } else if (local && atual) {
          const detalhe = structuredClone(atual)
          const id = envio.rota.split("/")[3]
          const a = detalhe.atividades.find((x) => x.publicId === id)
          if (a && envio.rota.endsWith("/medicao")) Object.assign(a, envio.corpo)
          if (a && envio.rota.endsWith("/conclusao"))
            a.concluidoEm = (envio.corpo as { concluido: boolean }).concluido ? "LOCAL" : null
          const r = { detalhe, operacao: envio.chave }
          await guardar(
            particaoSessao(sessao),
            "rascunho",
            "execucao-local:" + (planoId || "conta"),
            r,
          )
          dependencia.current = envio.chave
          setRecuperavel(r)
          setAtual(detalhe)
          setPendente(null)
        }
        setAviso(e.message)
        return
      }
      // if (e instanceof ErroSessao && e.status < 500) setPendente(null)
      setAviso(e instanceof Error ? e.message : "Resposta perdida; reenvie a mesma operação.")
    } finally {
      enviando.current = false
      if (!c.abort.signal.aborted) setOcupado(false)
    }
  }
  async function materializar(id: string, dataReferencia: string, agendaPublicId?: string | null) {
    const c = conexao.current
    if (!c || preparando.current || enviando.current || ocupado || pendente) return
    preparando.current = true
    setOcupado(true)
    try {
      const definition = await c.api.plano(id)
      if (c.abort.signal.aborted) return
      await enviar({
        metodo: "POST",
        rota: "planos-estudo/" + id + "/sessoes",
        chave: crypto.randomUUID(),
        corpo: {
          publicId: crypto.randomUUID(),
          dataReferencia,
          agendaPublicId: agendaPublicId || null,
          versaoPlanoEsperada: definition.plano.versao,
          fusoHorario: definition.plano.fusoHorario || fuso || null,
        },
      })
    } finally {
      preparando.current = false
      if (!c.abort.signal.aborted && !enviando.current) setOcupado(false)
    }
  }
  const bloqueado = ocupado || Boolean(pendente)
  function alterar(suffix: string, corpo?: unknown, metodo: EnvioSessao["metodo"] = "PUT") {
    if (!atual || bloqueado) return
    void enviar({
      metodo,
      rota: "sessoes-estudo/" + atual.sessao.publicId + suffix,
      versao: atual.sessao.versao,
      corpo,
      chave: crypto.randomUUID(),
      ...(local && dependencia.current
        ? {
            dependeDe: dependencia.current,
            atividadeOrigem: atual.atividades.find((a) => suffix.includes(a.publicId))
              ?.planoAtividadePublicId,
            baseAtividade: atual.atividades.find((a) => suffix.includes(a.publicId)),
          }
        : {}),
    })
  }
  function editarMedicao(a: AtividadeSessao) {
    setMedicao({
      id: a.publicId,
      duracao: a.duracaoRealSegundos === null ? "" : String(a.duracaoRealSegundos),
      bpm: a.bpmRealizado === null ? "" : String(a.bpmRealizado),
      observacao: a.observacao || "",
    })
  }
  const p = atual?.sessao.progresso
  return (
    <section
      className="exercicios-conta"
      aria-label="Execuções de estudo"
    >
      {mostrarSincronizacao && <SincronizacaoConta sessao={sessao} />}
      <RascunhoEstudo
        key={atual?.sessao.publicId || "nova"}
        sessao={sessao}
        id={"sessao:" + (atual?.sessao.publicId || planoId || "nova")}
        valor={{ medicao, data, fuso }}
        restaurar={(r: unknown) => {
          const valor = r as { medicao: typeof medicao; data: string; fuso: string }
          setMedicao(valor.medicao)
          setData(valor.data)
          setFuso(valor.fuso)
        }}
      >
        {local && (
          <p role="status">
            Checklist local ainda não confirmado. IDs, versão e timestamps serão reconciliados com a
            API; progresso autoritativo exige releitura após sincronizar.
          </p>
        )}
        {recuperavel && (
          <button
            type="button"
            onClick={() => {
              setAtual(recuperavel.detalhe)
              dependencia.current = recuperavel.operacao
              setLocal(true)
              setPendente(null)
            }}
          >
            Restaurar checklist local pendente
          </button>
        )}
        <h3>Execuções e histórico{plano ? " · " + plano.plano.titulo : " da conta"}</h3>
        {plano && (
          <fieldset disabled={bloqueado}>
            <legend>Abrir uma execução</legend>
            <p>
              {plano.plano.tipoPlanoId === 1
                ? "Pontual: recupera o mesmo checklist quando ele já existe."
                : "Nova intenção manual: cria outro checklist; o histórico anterior permanece."}
            </p>
            <label>
              Data local da execução
              <input
                type="date"
                value={data}
                onChange={(e) => setData(e.target.value)}
              />
            </label>
            {!plano.plano.fusoHorario && (
              <label>
                Fuso IANA da execução
                <input
                  placeholder="America/Sao_Paulo"
                  value={fuso}
                  onChange={(e) => setFuso(e.target.value)}
                />
              </label>
            )}
            <button
              type="button"
              onClick={() => void acao(() => materializar(plano.plano.publicId, data))}
            >
              Materializar ou recuperar checklist
            </button>
          </fieldset>
        )}
        <fieldset>
          <legend>Período do histórico e calendário</legend>
          <div className="mochila-row-wrap">
            <label>
              Data inicial das execuções
              <input
                type="date"
                value={inicio}
                onChange={(e) => setInicio(e.target.value)}
              />
            </label>
            <label>
              Data final das execuções
              <input
                type="date"
                value={fim}
                onChange={(e) => setFim(e.target.value)}
              />
            </label>
            <label>
              Estado das execuções
              <select
                aria-label="Estado das execuções"
                value={estado}
                onChange={(e) => {
                  setEstado(e.target.value)
                  setPagina(1)
                }}
              >
                {["todas", "pendentes", "em-andamento", "concluidas"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <button
              type="button"
              disabled={bloqueado}
              onClick={() => void acao(carregar)}
            >
              Consultar execuções
            </button>
          </div>
          <p>Calendário: até 92 datas locais. Previsões não criam sessões.</p>
        </fieldset>
        {!somenteHistorico && (
          <section aria-label="Calendário de execuções">
            <h4>Calendário: previsões e sessões existentes</h4>
            <ul>
              {calendario.map((o, i) => (
                <li
                  key={
                    o.sessaoPublicId ||
                    [o.planoPublicId, o.agendaPublicId, o.dataReferencia, i].join("/")
                  }
                >
                  {o.dataReferencia} · {o.horarioPrevisto || "Horário livre"} · {o.fusoHorario} ·{" "}
                  {o.tituloAtualPlano} · {o.previsao ? "Previsão atual" : o.estado}
                  <div className="mochila-row-wrap">
                    {o.sessaoPublicId ? (
                      <button
                        type="button"
                        disabled={bloqueado}
                        onClick={() => void acao(() => abrir(o.sessaoPublicId!))}
                      >
                        Abrir execução existente
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={bloqueado}
                        onClick={() =>
                          void acao(() =>
                            materializar(o.planoPublicId, o.dataReferencia, o.agendaPublicId),
                          )
                        }
                      >
                        Abrir checklist desta previsão
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section aria-label="Histórico de execuções">
          <h4>Histórico</h4>
          <ul>
            {historico.map((s) => (
              <li key={s.publicId}>
                <button
                  type="button"
                  disabled={bloqueado}
                  onClick={() => void acao(() => abrir(s.publicId))}
                >
                  {s.dataReferencia} · {s.tituloAtualPlano} · {s.progresso.concluidas}/
                  {s.progresso.total} · {s.estado}
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            disabled={pagina === 1}
            onClick={() => setPagina((x) => x - 1)}
          >
            Execuções anteriores
          </button>{" "}
          Página {pagina}{" "}
          <button
            type="button"
            disabled={pagina * 20 >= total}
            onClick={() => setPagina((x) => x + 1)}
          >
            Mais execuções
          </button>
        </section>
        {atual && p && (
          <section aria-label="Checklist da execução">
            <button
              type="button"
              disabled={bloqueado || local}
              onClick={() =>
                void acao(async () => {
                  const c = conexao.current!
                  const valor = await c.api.obter(atual.sessao.publicId)
                  if (!c.abort.signal.aborted) setDocumento({ tipo: "sessao", valor })
                })
              }
            >
              Exportar execução PDF
            </button>
            <h4>Checklist · {atual.sessao.dataReferencia}</h4>
            <p>Título atual do plano: {atual.sessao.tituloAtualPlano}</p>
            <p>
              {atual.sessao.horarioPrevisto || "Horário livre"} · {atual.sessao.fusoHorario}
            </p>
            <progress
              aria-label="Progresso da execução"
              value={p.concluidas}
              max={p.total || 1}
            />
            <p role="status">
              {p.concluidas} de {p.total} concluídas · {Math.round(p.percentual)}%
            </p>
            {p.inconsistente && (
              <p role="alert">
                Execução com dados inconsistentes. O progresso não representa uma conclusão válida.
              </p>
            )}
            <p>
              Duração planejada conhecida:{" "}
              {p.duracaoPlanejadaConhecidaSegundos === null
                ? "Não informada"
                : p.duracaoPlanejadaConhecidaSegundos + " s"}{" "}
              · {p.itensSemDuracaoPlanejada} sem meta.
            </p>
            <p>
              Duração real conhecida:{" "}
              {p.duracaoRealConhecidaSegundos === null
                ? "Não informada"
                : p.duracaoRealConhecidaSegundos + " s"}{" "}
              · {p.itensSemMedicao} sem medida.
            </p>
            <div className="mochila-row-wrap">
              <button
                type="button"
                disabled={bloqueado}
                onClick={() => alterar("/inicio")}
              >
                Iniciar execução
              </button>
              <button
                type="button"
                disabled={bloqueado}
                onClick={() => void acao(() => abrir(atual.sessao.publicId, true))}
              >
                Reler execução preservando medidas
              </button>
            </div>
            <ol>
              {atual.atividades.map((a) => (
                <li key={a.publicId}>
                  <strong>{a.titulo}</strong>
                  <p style={{ whiteSpace: "pre-wrap" }}>{a.descricao}</p>
                  <p>
                    Planejado:{" "}
                    {a.duracaoPlanejadaSegundos === null
                      ? "sem duração"
                      : a.duracaoPlanejadaSegundos + " s"}{" "}
                    · {a.bpmPlanejado === null ? "sem BPM" : a.bpmPlanejado + " BPM"}
                  </p>
                  <p>
                    Realizado:{" "}
                    {a.duracaoRealSegundos === null
                      ? "sem duração medida"
                      : a.duracaoRealSegundos + " s"}{" "}
                    · {a.bpmRealizado === null ? "sem BPM medido" : a.bpmRealizado + " BPM"}
                  </p>
                  {a.observacao && <p style={{ whiteSpace: "pre-wrap" }}>{a.observacao}</p>}
                  <div className="mochila-row-wrap">
                    <button
                      type="button"
                      disabled={bloqueado}
                      onClick={() =>
                        alterar("/atividades/" + a.publicId + "/conclusao", {
                          concluido: !a.concluidoEm,
                        })
                      }
                    >
                      {a.concluidoEm
                        ? "Reabrir atividade da execução"
                        : "Concluir atividade da execução"}
                    </button>
                    <button
                      type="button"
                      disabled={bloqueado}
                      onClick={() => editarMedicao(a)}
                    >
                      Registrar medidas desta atividade
                    </button>
                  </div>
                </li>
              ))}
            </ol>
            {medicao && (
              <fieldset disabled={bloqueado}>
                <legend>Medidas reais da atividade</legend>
                <p>Campos vazios removem a medida. Salvar medidas não conclui a atividade.</p>
                <label>
                  Duração real em segundos
                  <input
                    type="number"
                    min={0}
                    value={medicao.duracao}
                    onChange={(e) => setMedicao((m) => m && { ...m, duracao: e.target.value })}
                  />
                </label>
                <label>
                  BPM realizado
                  <input
                    type="number"
                    min={1}
                    max={32767}
                    value={medicao.bpm}
                    onChange={(e) => setMedicao((m) => m && { ...m, bpm: e.target.value })}
                  />
                </label>
                <label>
                  Observação da prática
                  <textarea
                    value={medicao.observacao}
                    onChange={(e) => setMedicao((m) => m && { ...m, observacao: e.target.value })}
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    alterar(
                      "/atividades/" + medicao.id + "/medicao",
                      {
                        duracaoRealSegundos: numero(medicao.duracao),
                        bpmRealizado: numero(medicao.bpm),
                        observacao: medicao.observacao || null,
                      },
                      "PATCH",
                    )
                  }
                >
                  Salvar medidas reais
                </button>
                <button
                  type="button"
                  onClick={() => setMedicao(null)}
                >
                  Fechar formulário de medidas
                </button>
              </fieldset>
            )}
          </section>
        )}
        {aviso && <p role="alert">{aviso}</p>}
        {pendente && !ocupado && (
          <button
            type="button"
            onClick={() => void enviar(pendente)}
          >
            Reenviar mesma operação de execução
          </button>
        )}
      </RascunhoEstudo>
      {documento && (
        <ImpressaoEstudo
          documento={documento}
          fechar={() => setDocumento(null)}
        />
      )}
    </section>
  )
}

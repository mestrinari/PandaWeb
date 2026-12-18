import { useEffect, useRef, useState } from "react"

import { type SessaoAnotacoes, particaoSessao } from "../anotacoes/contratos"
import { entrarAnotacoes, observarLoginAnotacoes, sairAnotacoes } from "../anotacoes/firebase"
import type { Referencia } from "../exercicios/api"
import "../exercicios/exercicios.css"
import ImpressaoEstudo, { type DocumentoEstudo } from "../integracao/DocumentoEstudo"
import ExecucoesEstudo from "../sessoes/ExecucoesEstudo"
import RascunhoEstudo from "../sincronizacao/RascunhoEstudo"
import SincronizacaoConta from "../sincronizacao/SincronizacaoConta"
import {
  type AtividadePlano,
  type EnvioPlano,
  ErroPlano,
  type Plano,
  type ResumoPlano,
  type SlotPlano,
  criarApiPlanos,
} from "./api"
import { type PrevisaoAgenda, expandirAgenda } from "./calendario"

type FormPlano = {
  titulo: string
  tipoPlanoId: number
  descricao: string
  objetivo: string
  dataInicio: string
  dataFim: string
  fusoHorario: string
  instrumentos: number[]
  estilos: number[]
}
const vazio = (): FormPlano => ({
  titulo: "",
  tipoPlanoId: 1,
  descricao: "",
  objetivo: "",
  dataInicio: "",
  dataFim: "",
  fusoHorario: "",
  instrumentos: [],
  estilos: [],
})
const atividadeVazia = () => ({
  id: "",
  titulo: "",
  descricao: "",
  duracao: "",
  bpm: "",
  exercicio: "",
  sugestoes: true,
  trocarVinculo: false,
})
const agendaVazia = () => ({ id: "", dia: 1, horario: "", ativo: true })
const numero = (s: string) => (s === "" ? null : Number(s))
export default function PlanosConta() {
  const [sessao, setSessao] = useState<SessaoAnotacoes | null>(null)
  const [pronto, setPronto] = useState(false)
  const [erro, setErro] = useState("")
  useEffect(
    () =>
      observarLoginAnotacoes((s) => {
        setSessao(s)
        setPronto(true)
      }),
    [],
  )
  if (!pronto) return <p role="status">Recuperando sessão…</p>
  if (!sessao)
    return (
      <section>
        <p>Entre para organizar seus planejamentos.</p>
        <button
          type="button"
          onClick={() =>
            void entrarAnotacoes().catch(() => setErro("Não foi possível entrar com Google."))
          }
        >
          Entrar com Google
        </button>
        {erro && <p role="alert">{erro}</p>}
      </section>
    )
  return (
    <EditorPlanos
      key={particaoSessao(sessao)}
      sessao={sessao}
    />
  )
}
export function EditorPlanos({ sessao }: { sessao: SessaoAnotacoes }) {
  const [documento, setDocumento] = useState<DocumentoEstudo | null>(null)
  const [lista, setLista] = useState<ResumoPlano[]>([])
  const [plano, setPlano] = useState<Plano | null>(null)
  const [form, setForm] = useState(vazio)
  const [novo, setNovo] = useState(false)
  const [catalogos, setCatalogos] = useState<Referencia[][]>([[], [], []])
  const [exercicios, setExercicios] = useState<
    { publicId: string; titulo: string; bpm: number | null; duracaoSegundos: number | null }[]
  >([])
  const [pagina, setPagina] = useState(1)
  const [total, setTotal] = useState(0)
  const [estado, setEstado] = useState("ativos")
  const [inativos, setInativos] = useState(false)
  const [geracao, setGeracao] = useState(0)
  const [aviso, setAviso] = useState("")
  const [ocupado, setOcupado] = useState(false)
  const [pendente, setPendente] = useState<EnvioPlano | null>(null)
  const [pronto, setPronto] = useState(false)
  const [mostrarExecucoes, setMostrarExecucoes] = useState(false)
  const [paginaExercicio, setPaginaExercicio] = useState(1)
  const [totalExercicios, setTotalExercicios] = useState(0)
  const [carregandoExercicios, setCarregandoExercicios] = useState(false)
  const carregandoExerciciosRef = useRef(false)
  const [atividade, setAtividade] = useState(atividadeVazia)
  const [agenda, setAgenda] = useState(agendaVazia)
  const [previsoes, setPrevisoes] = useState<PrevisaoAgenda[] | null>(null)
  const [inicio, setInicio] = useState(() => {
    const d = new Date()
    return [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-")
  })
  const [dias, setDias] = useState(30)
  const conexao = useRef<{ api: ReturnType<typeof criarApiPlanos>; abort: AbortController } | null>(
    null,
  )
  const versaoTela = useRef(0)
  const enviando = useRef(false)
  useEffect(() => {
    const abort = new AbortController()
    const api = criarApiPlanos(sessao, abort.signal)
    conexao.current = { api, abort }
    setPronto(false)
    void api
      .provisionar()
      .then(async () => {
        const [refs, ex] = await Promise.all([
          Promise.all(["tipos-plano", "instrumentos", "estilos-musicais"].map(api.catalogo)),
          api.exercicios(),
        ])
        if (!abort.signal.aborted) {
          setCatalogos(refs)
          setExercicios(ex.itens)
          setTotalExercicios(ex.total ?? ex.itens.length)
          setPaginaExercicio(1)
          setPronto(true)
          setGeracao((g) => g + 1)
        }
      })
      .catch((e) => {
        if (!abort.signal.aborted) setAviso(e.message)
      })
    return () => {
      abort.abort()
      conexao.current = null
    }
  }, [sessao])
  useEffect(() => {
    const c = conexao.current
    if (!c || !pronto) return
    let ativo = true
    void c.api
      .listar(pagina, estado, inativos)
      .then((r) => {
        if (ativo && !c.abort.signal.aborted) {
          setLista(r.itens)
          setTotal(r.total)
        }
      })
      .catch((e) => {
        if (ativo && !c.abort.signal.aborted) setAviso(e.message)
      })
    return () => {
      ativo = false
    }
  }, [pagina, estado, inativos, geracao, pronto])
  function preencher(p: Plano) {
    setForm({
      titulo: p.plano.titulo,
      tipoPlanoId: p.plano.tipoPlanoId,
      descricao: p.descricao || "",
      objetivo: p.objetivo || "",
      dataInicio: p.plano.dataInicio || "",
      dataFim: p.plano.dataFim || "",
      fusoHorario: p.plano.fusoHorario || "",
      instrumentos: p.instrumentoIds,
      estilos: p.estiloMusicalIds,
    })
  }
  useEffect(() => {
    const confirmar = (e: Event) => {
      if (enviando.current || (e as CustomEvent).detail.particao !== particaoSessao(sessao)) return
      setPendente(null)
      setGeracao((g) => g + 1)
    }
    window.addEventListener("maestro-confirmada", confirmar)
    return () => window.removeEventListener("maestro-confirmada", confirmar)
  }, [sessao])
  async function abrir(id: string, preservar = false) {
    const c = conexao.current
    if (!c) return
    const v = ++versaoTela.current
    const p = await c.api.obter(id)
    if (c.abort.signal.aborted || versaoTela.current !== v) return
    setPlano(p)
    setNovo(false)
    setPrevisoes(null)
    if (!preservar) {
      preencher(p)
      setAtividade(atividadeVazia())
      setAgenda(agendaVazia())
    }
  }
  async function acao(fn: () => Promise<void>) {
    try {
      await fn()
    } catch (e) {
      if (conexao.current && !conexao.current.abort.signal.aborted)
        setAviso(e instanceof Error ? e.message : "Operação não confirmada.")
    }
  }
  async function enviar(envio: EnvioPlano) {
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
      setGeracao((g) => g + 1)
      if (envio.metodo === "DELETE" && envio.rota.split("/").length === 2) {
        setPlano(null)
        setPrevisoes(null)
      } else {
        const preservar =
          envio.rota.includes("/atividades") ||
          envio.rota.includes("/agenda") ||
          envio.rota.endsWith("/instrumentos") ||
          envio.rota.endsWith("/estilos-musicais")
        await abrir(r.recursoPublicId, preservar)
        if (
          envio.rota.includes("/atividades") &&
          ["POST", "PATCH", "DELETE"].includes(envio.metodo)
        )
          setAtividade(atividadeVazia())
        if (envio.rota.includes("/agenda")) setAgenda(agendaVazia())
      }
      setAviso("Operação confirmada.")
    } catch (e) {
      if (c.abort.signal.aborted) return
      if (e instanceof ErroPlano && e.status < 500) setPendente(null)
      setAviso(e instanceof Error ? e.message : "Conexão interrompida; repita a mesma operação.")
    } finally {
      enviando.current = false
      if (!c.abort.signal.aborted) setOcupado(false)
    }
  }
  const bloqueado = ocupado || Boolean(pendente)
  function mudar(metodo: EnvioPlano["metodo"], suffix: string, corpo?: unknown) {
    if (!plano || bloqueado) return
    void enviar({
      metodo,
      rota: "planos-estudo/" + plano.plano.publicId + suffix,
      corpo,
      versao: plano.plano.versao,
      chave: crypto.randomUUID(),
    })
  }
  const metadados = () => ({
    titulo: form.titulo,
    tipoPlanoId: form.tipoPlanoId,
    descricao: form.descricao || null,
    objetivo: form.objetivo || null,
    dataInicio: form.dataInicio || null,
    dataFim: form.dataFim || null,
    fusoHorario: form.fusoHorario || null,
  })
  function referencias(label: string, refs: Referencia[], campo: "instrumentos" | "estilos") {
    return (
      <fieldset>
        <legend>{label}</legend>
        {refs.map((r) => (
          <label key={r.id}>
            <input
              type="checkbox"
              checked={form[campo].includes(r.id)}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  [campo]: e.target.checked
                    ? [...f[campo], r.id]
                    : f[campo].filter((id) => id !== r.id),
                }))
              }
            />
            {r.nome}
          </label>
        ))}
      </fieldset>
    )
  }
  function editarAtividade(a: AtividadePlano) {
    setAtividade({
      id: a.publicId,
      titulo: a.titulo,
      descricao: a.descricao || "",
      duracao: a.duracaoSegundos === null ? "" : String(a.duracaoSegundos),
      bpm: a.bpm === null ? "" : String(a.bpm),
      exercicio: a.exercicioPublicId || "",
      sugestoes: false,
      trocarVinculo: false,
    })
  }
  function editarAgenda(a: SlotPlano) {
    setAgenda({ id: a.publicId, dia: a.diaSemana, horario: a.horario || "", ativo: a.ativo })
  }
  return (
    <section
      className="exercicios-conta"
      aria-label="Planejamentos da conta"
    >
      <SincronizacaoConta sessao={sessao} />
      <p>
        <a href={import.meta.env.BASE_URL + "estudos-offline/"}>Abrir estudos no modo offline</a>
      </p>
      <RascunhoEstudo
        key={plano?.plano.publicId || "novo"}
        sessao={sessao}
        id={"plano:" + (plano?.plano.publicId || "novo")}
        valor={{ form, atividade, agenda, novo }}
        restaurar={(r) => {
          setForm(r.form)
          setAtividade(r.atividade)
          setAgenda(r.agenda)
          setNovo(r.novo)
        }}
      >
        <header className="mochila-row-wrap">
          <h3>Meus planejamentos</h3>
          <button
            type="button"
            onClick={() => {
              conexao.current?.abort.abort()
              setMostrarExecucoes(false)
              setLista([])
              setPlano(null)
              setNovo(false)
              setForm(vazio())
              setAtividade(atividadeVazia())
              setAgenda(agendaVazia())
              setPrevisoes(null)
              setPendente(null)
              void sairAnotacoes().catch(() => setAviso("Tente sair novamente."))
            }}
          >
            Sair da conta
          </button>
        </header>
        <button
          type="button"
          onClick={() => setMostrarExecucoes((v) => !v)}
        >
          {mostrarExecucoes ? "Fechar execuções e histórico" : "Abrir execuções e histórico"}
        </button>
        {mostrarExecucoes && (
          <ExecucoesEstudo
            key={plano?.plano.publicId || "historico-geral"}
            sessao={sessao}
            plano={plano}
            mostrarSincronizacao={false}
          />
        )}
        <div className="mochila-row-wrap">
          <button
            type="button"
            disabled={bloqueado}
            onClick={() => {
              ++versaoTela.current
              setPlano(null)
              setNovo(true)
              setForm(vazio())
              setPrevisoes(null)
            }}
          >
            Novo plano
          </button>
          <label>
            Estado
            <select
              aria-label="Estado dos planos"
              value={estado}
              onChange={(e) => {
                setEstado(e.target.value)
                setPagina(1)
              }}
            >
              {["ativos", "arquivados", "todos"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={inativos}
              onChange={(e) => {
                setInativos(e.target.checked)
                setPagina(1)
              }}
            />
            Incluir inativos
          </label>
        </div>
        <ul>
          {lista.map((p) => (
            <li key={p.publicId}>
              <button
                type="button"
                disabled={bloqueado}
                onClick={() => void acao(() => abrir(p.publicId))}
              >
                {p.titulo}
              </button>{" "}
              · {p.duracaoPrevistaSegundos} s previstos{p.arquivadoEm ? " · arquivado" : ""}
              {!p.ativo ? " · inativo" : ""}
            </li>
          ))}
        </ul>
        <div>
          <button
            type="button"
            disabled={pagina === 1}
            onClick={() => setPagina((p) => p - 1)}
          >
            Anterior
          </button>{" "}
          Página {pagina}{" "}
          <button
            type="button"
            disabled={pagina * 20 >= total}
            onClick={() => setPagina((p) => p + 1)}
          >
            Próxima
          </button>
        </div>
        {(novo || plano) && (
          <section aria-label="Definição do plano">
            <h3>{novo ? "Novo plano" : plano!.plano.titulo}</h3>
            <fieldset disabled={bloqueado}>
              <label>
                Título do plano
                <input
                  value={form.titulo}
                  maxLength={200}
                  onChange={(e) => setForm((f) => ({ ...f, titulo: e.target.value }))}
                />
              </label>
              <label>
                Modalidade
                <select
                  aria-label="Modalidade"
                  value={form.tipoPlanoId}
                  onChange={(e) => setForm((f) => ({ ...f, tipoPlanoId: Number(e.target.value) }))}
                >
                  {catalogos[0].map((r) => (
                    <option
                      key={r.id}
                      value={r.id}
                    >
                      {r.nome}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Descrição do plano
                <textarea
                  value={form.descricao}
                  onChange={(e) => setForm((f) => ({ ...f, descricao: e.target.value }))}
                />
              </label>
              <label>
                Objetivo do plano
                <textarea
                  value={form.objetivo}
                  onChange={(e) => setForm((f) => ({ ...f, objetivo: e.target.value }))}
                />
              </label>
              <div className="mochila-row-wrap">
                <label>
                  Data inicial
                  <input
                    type="date"
                    value={form.dataInicio}
                    onChange={(e) => setForm((f) => ({ ...f, dataInicio: e.target.value }))}
                  />
                </label>
                <label>
                  Data final
                  <input
                    type="date"
                    value={form.dataFim}
                    onChange={(e) => setForm((f) => ({ ...f, dataFim: e.target.value }))}
                  />
                </label>
                <label>
                  Fuso IANA
                  <input
                    maxLength={100}
                    placeholder="America/Sao_Paulo"
                    value={form.fusoHorario}
                    onChange={(e) => setForm((f) => ({ ...f, fusoHorario: e.target.value }))}
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (novo)
                    void enviar({
                      metodo: "POST",
                      rota: "planos-estudo",
                      corpo: {
                        ...metadados(),
                        publicId: crypto.randomUUID(),
                        instrumentoIds: form.instrumentos,
                        estiloMusicalIds: form.estilos,
                      },
                      chave: crypto.randomUUID(),
                    })
                  else mudar("PATCH", "", metadados())
                }}
              >
                {novo ? "Criar plano" : "Salvar plano"}
              </button>
              {referencias("Instrumentos do plano", catalogos[1], "instrumentos")}
              {!novo && (
                <button
                  type="button"
                  onClick={() => mudar("PUT", "/instrumentos", { ids: form.instrumentos })}
                >
                  Salvar instrumentos
                </button>
              )}
              {referencias("Estilos do plano", catalogos[2], "estilos")}
              {!novo && (
                <button
                  type="button"
                  onClick={() => mudar("PUT", "/estilos-musicais", { ids: form.estilos })}
                >
                  Salvar estilos
                </button>
              )}
            </fieldset>
            {plano && (
              <>
                <div className="mochila-row-wrap">
                  <button
                    type="button"
                    disabled={bloqueado}
                    onClick={() => mudar("PUT", "/disponibilidade", { ativo: !plano.plano.ativo })}
                  >
                    {plano.plano.ativo ? "Desativar plano" : "Ativar plano"}
                  </button>
                  <button
                    type="button"
                    disabled={bloqueado}
                    onClick={() =>
                      mudar("PUT", "/arquivamento", { arquivado: !plano.plano.arquivadoEm })
                    }
                  >
                    {plano.plano.arquivadoEm ? "Desarquivar plano" : "Arquivar plano"}
                  </button>
                  <button
                    type="button"
                    disabled={bloqueado}
                    onClick={() => {
                      if (window.confirm("Excluir este plano? O histórico será preservado."))
                        mudar("DELETE", "")
                    }}
                  >
                    Excluir plano
                  </button>
                  <button
                    type="button"
                    disabled={bloqueado}
                    onClick={() => void acao(() => abrir(plano.plano.publicId))}
                  >
                    Reabrir versão do servidor
                  </button>
                  <button
                    type="button"
                    disabled={bloqueado}
                    onClick={() => void acao(() => abrir(plano.plano.publicId, true))}
                  >
                    Reler plano preservando formulário
                  </button>
                </div>
                <button
                  type="button"
                  disabled={bloqueado}
                  onClick={() =>
                    void acao(async () => {
                      const c = conexao.current!
                      const valor = await c.api.obter(plano.plano.publicId)
                      if (!c.abort.signal.aborted) setDocumento({ tipo: "plano", valor })
                    })
                  }
                >
                  Exportar plano PDF
                </button>
                <h4>Atividades planejadas · {plano.plano.duracaoPrevistaSegundos} s previstos</h4>
                <ol>
                  {plano.atividades.map((a, i) => (
                    <li key={a.publicId}>
                      <strong>{a.titulo}</strong> ·{" "}
                      {a.duracaoSegundos === null ? "Sem duração" : a.duracaoSegundos + " s"} ·{" "}
                      {a.bpm === null ? "Sem meta de BPM" : a.bpm + " BPM"}
                      <p style={{ whiteSpace: "pre-wrap" }}>{a.descricao}</p>
                      {a.vinculada && !a.exercicioDisponivel && (
                        <p>
                          Ficha de referência indisponível. Os parâmetros desta atividade foram
                          preservados.
                        </p>
                      )}
                      <div className="mochila-row-wrap">
                        <button
                          type="button"
                          disabled={bloqueado}
                          onClick={() => editarAtividade(a)}
                        >
                          Editar atividade
                        </button>
                        <button
                          type="button"
                          disabled={bloqueado}
                          onClick={() => {
                            if (window.confirm("Remover esta definição de atividade?"))
                              mudar("DELETE", "/atividades/" + a.publicId)
                          }}
                        >
                          Remover atividade
                        </button>
                        <button
                          type="button"
                          disabled={bloqueado || i === 0}
                          onClick={() => {
                            const list = [...plano.atividades]
                            ;[list[i - 1], list[i]] = [list[i], list[i - 1]]
                            mudar("PUT", "/atividades/ordenacao", {
                              itens: list.map((a, j) => ({ publicId: a.publicId, ordem: j + 1 })),
                            })
                          }}
                        >
                          Mover atividade acima
                        </button>
                      </div>
                    </li>
                  ))}
                </ol>
                <fieldset disabled={bloqueado}>
                  <legend>{atividade.id ? "Editar atividade" : "Adicionar atividade"}</legend>
                  {atividade.id && (
                    <label>
                      <input
                        type="checkbox"
                        checked={atividade.trocarVinculo}
                        onChange={(e) =>
                          setAtividade((a) => ({ ...a, trocarVinculo: e.target.checked }))
                        }
                      />
                      Alterar vínculo com exercício
                    </label>
                  )}
                  <label>
                    Exercício de referência
                    <select
                      aria-label="Exercício de referência"
                      disabled={Boolean(atividade.id) && !atividade.trocarVinculo}
                      value={atividade.exercicio}
                      onChange={(e) => setAtividade((a) => ({ ...a, exercicio: e.target.value }))}
                    >
                      <option value="">Atividade livre</option>
                      {exercicios.map((e) => (
                        <option
                          key={e.publicId}
                          value={e.publicId}
                        >
                          {e.titulo}
                        </option>
                      ))}
                    </select>
                  </label>
                  {exercicios.length < totalExercicios && (
                    <button
                      type="button"
                      disabled={carregandoExercicios}
                      onClick={() =>
                        void acao(async () => {
                          if (carregandoExerciciosRef.current) return
                          carregandoExerciciosRef.current = true
                          setCarregandoExercicios(true)
                          const c = conexao.current!
                          try {
                            const proxima = paginaExercicio + 1
                            const r = await c.api.exercicios(proxima)
                            if (!c.abort.signal.aborted) {
                              setExercicios((items) => [
                                ...new Map(
                                  [...items, ...r.itens].map((e) => [e.publicId, e]),
                                ).values(),
                              ])
                              setTotalExercicios(r.total ?? totalExercicios)
                              setPaginaExercicio(proxima)
                            }
                          } finally {
                            carregandoExerciciosRef.current = false
                            if (!c.abort.signal.aborted) setCarregandoExercicios(false)
                          }
                        })
                      }
                    >
                      Carregar mais exercícios
                    </button>
                  )}
                  {!atividade.id && atividade.exercicio && (
                    <label>
                      <input
                        type="checkbox"
                        checked={atividade.sugestoes}
                        onChange={(e) =>
                          setAtividade((a) => ({ ...a, sugestoes: e.target.checked }))
                        }
                      />
                      Usar sugestões de descrição, duração e BPM da ficha
                    </label>
                  )}
                  <label>
                    Título da atividade
                    <input
                      maxLength={200}
                      placeholder={
                        atividade.exercicio
                          ? "Vazio usa o título da ficha na criação"
                          : "Título obrigatório"
                      }
                      value={atividade.titulo}
                      onChange={(e) => setAtividade((a) => ({ ...a, titulo: e.target.value }))}
                    />
                  </label>
                  <fieldset
                    disabled={Boolean(!atividade.id && atividade.exercicio && atividade.sugestoes)}
                  >
                    <label>
                      Instruções da atividade
                      <textarea
                        value={atividade.descricao}
                        onChange={(e) => setAtividade((a) => ({ ...a, descricao: e.target.value }))}
                      />
                    </label>
                    <div className="mochila-row-wrap">
                      <label>
                        Duração planejada em segundos
                        <input
                          type="number"
                          min={0}
                          value={atividade.duracao}
                          onChange={(e) => setAtividade((a) => ({ ...a, duracao: e.target.value }))}
                        />
                      </label>
                      <label>
                        BPM planejado
                        <input
                          type="number"
                          min={1}
                          max={32767}
                          value={atividade.bpm}
                          onChange={(e) => setAtividade((a) => ({ ...a, bpm: e.target.value }))}
                        />
                      </label>
                    </div>
                  </fieldset>
                  <button
                    type="button"
                    onClick={() => {
                      const body: Record<string, unknown> = {}
                      if (atividade.titulo || !atividade.exercicio || atividade.id)
                        body.titulo = atividade.titulo
                      if (atividade.id || !atividade.exercicio || !atividade.sugestoes)
                        Object.assign(body, {
                          descricao: atividade.descricao || null,
                          duracaoSegundos: numero(atividade.duracao),
                          bpm: numero(atividade.bpm),
                        })
                      if (!atividade.id || atividade.trocarVinculo)
                        body.exercicioPublicId = atividade.exercicio || null
                      if (atividade.id) mudar("PATCH", "/atividades/" + atividade.id, body)
                      else
                        mudar("POST", "/atividades", {
                          ...body,
                          publicId: crypto.randomUUID(),
                          ordem: Math.max(0, ...plano.atividades.map((a) => a.ordem)) + 1,
                        })
                    }}
                  >
                    {atividade.id ? "Salvar atividade" : "Adicionar atividade"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAtividade(atividadeVazia())}
                  >
                    Limpar formulário de atividade
                  </button>
                </fieldset>
                <h4>Regras semanais</h4>
                <ul>
                  {plano.agenda.map((a) => (
                    <li key={a.publicId}>
                      {
                        ["", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"][
                          a.diaSemana
                        ]
                      }{" "}
                      · {a.horario || "Horário livre"}
                      {!a.ativo ? " · inativa" : ""}
                      <div className="mochila-row-wrap">
                        <button
                          type="button"
                          disabled={bloqueado}
                          onClick={() => editarAgenda(a)}
                        >
                          Editar regra
                        </button>
                        <button
                          type="button"
                          disabled={bloqueado}
                          onClick={() => {
                            if (window.confirm("Excluir esta regra?"))
                              mudar("DELETE", "/agenda/" + a.publicId)
                          }}
                        >
                          Excluir regra
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
                {(plano.plano.tipoPlanoId === 3 || agenda.id) && (
                  <fieldset disabled={bloqueado}>
                    <legend>{agenda.id ? "Editar regra" : "Adicionar regra"}</legend>
                    <label>
                      Dia semanal
                      <select
                        aria-label="Dia semanal"
                        value={agenda.dia}
                        onChange={(e) => setAgenda((a) => ({ ...a, dia: Number(e.target.value) }))}
                      >
                        {["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"].map(
                          (s, i) => (
                            <option
                              key={s}
                              value={i + 1}
                            >
                              {s}
                            </option>
                          ),
                        )}
                      </select>
                    </label>
                    <label>
                      Horário local opcional
                      <input
                        type="time"
                        step={1}
                        value={agenda.horario}
                        onChange={(e) => setAgenda((a) => ({ ...a, horario: e.target.value }))}
                      />
                    </label>
                    <p>Vazio significa horário livre, sem conversão para meia-noite.</p>
                    <label>
                      <input
                        type="checkbox"
                        checked={agenda.ativo}
                        onChange={(e) => setAgenda((a) => ({ ...a, ativo: e.target.checked }))}
                      />
                      Regra ativa
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const body = {
                          diaSemana: agenda.dia,
                          horario: agenda.horario
                            ? agenda.horario.length === 5
                              ? agenda.horario + ":00"
                              : agenda.horario
                            : null,
                          ativo: agenda.ativo,
                        }
                        if (agenda.id) mudar("PATCH", "/agenda/" + agenda.id, body)
                        else mudar("POST", "/agenda", { ...body, publicId: crypto.randomUUID() })
                      }}
                    >
                      {agenda.id ? "Salvar regra" : "Adicionar regra"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAgenda(agendaVazia())}
                    >
                      Limpar formulário de regra
                    </button>
                  </fieldset>
                )}
                <section aria-label="Prévia do calendário">
                  <h4>Prévia do calendário</h4>
                  <p>
                    Previsões da agenda, em horário local do plano. Esta prévia não inicia práticas
                    nem cria sessões.
                  </p>
                  <label>
                    Início da prévia
                    <input
                      type="date"
                      value={inicio}
                      onChange={(e) => setInicio(e.target.value)}
                    />
                  </label>
                  <label>
                    Dias da prévia
                    <input
                      type="number"
                      min={1}
                      max={92}
                      value={dias}
                      onChange={(e) => setDias(Number(e.target.value))}
                    />
                  </label>
                  <button
                    type="button"
                    disabled={bloqueado}
                    onClick={() => {
                      try {
                        setPrevisoes(expandirAgenda([plano], inicio, dias))
                        setAviso("")
                      } catch (e) {
                        setAviso((e as Error).message)
                      }
                    }}
                  >
                    Atualizar prévia do calendário
                  </button>
                  {previsoes && (
                    <ul>
                      {previsoes.map((p) => (
                        <li key={p.chave}>
                          {p.data} · {p.horario || "Horário livre"} · {p.fusoHorario} · previsão
                        </li>
                      ))}
                      {!previsoes.length && <li>Sem previsões neste período.</li>}
                    </ul>
                  )}
                </section>
              </>
            )}
          </section>
        )}
        {aviso && <p role="alert">{aviso}</p>}
        {pendente && !ocupado && (
          <button
            type="button"
            onClick={() => void enviar(pendente)}
          >
            Reenviar mesma operação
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

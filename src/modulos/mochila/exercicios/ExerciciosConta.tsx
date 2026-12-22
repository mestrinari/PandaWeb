import EntradaConta from "../integracao/EntradaConta"
import { useEffect, useRef, useState } from "react"

import { createPortal } from "react-dom"

import "../anotacoes/anotacoes.css"
import { type SessaoAnotacoes, particaoSessao } from "../anotacoes/contratos"
import { observarLoginAnotacoes, sairAnotacoes } from "../anotacoes/firebase"
import RascunhoEstudo from "../sincronizacao/RascunhoEstudo"
import SincronizacaoConta from "../sincronizacao/SincronizacaoConta"
import { guardar } from "../sincronizacao/banco"
import MaterialSeguro from "./MaterialSeguro"
import {
  type Bloco,
  type EnvioExercicio,
  ErroExercicio,
  type Exercicio,
  type Referencia,
  type ResumoExercicio,
  criarApiExercicios,
} from "./api"
import "./exercicios.css"

type Formulario = {
  titulo: string
  descricao: string
  objetivo: string
  categoriaId: number
  duracao: string
  bpm: string
  instrumentos: number[]
  estilos: number[]
}
const vazio = (): Formulario => ({
  titulo: "",
  descricao: "",
  objetivo: "",
  categoriaId: 1,
  duracao: "",
  bpm: "",
  instrumentos: [],
  estilos: [],
})
const numero = (value: string) => (value === "" ? null : Number(value))
export default function ExerciciosConta({
  onEnviarBpm,
}: {
  onEnviarBpm?: (bpm: number, titulo: string) => void
}) {
  const [sessao, setSessao] = useState<SessaoAnotacoes | null>(null)
  const [pronto, setPronto] = useState(false)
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
      <section aria-label="Exercícios da conta">
        <EntradaConta descricao="Entre para consultar o catálogo oficial e suas fichas pessoais." />
      </section>
    )
  return (
    <EditorExercicios
      key={particaoSessao(sessao)}
      sessao={sessao}
      onEnviarBpm={onEnviarBpm}
    />
  )
}

export function EditorExercicios({
  sessao,
  onEnviarBpm,
}: {
  sessao: SessaoAnotacoes
  onEnviarBpm?: (bpm: number, titulo: string) => void
}) {
  const [geracao, setGeracao] = useState(0)
  const [origem, setOrigem] = useState("todas")
  const [busca, setBusca] = useState("")
  const [pagina, setPagina] = useState(1)
  const [inativos, setInativos] = useState(false)
  const [lista, setLista] = useState<ResumoExercicio[]>([])
  const [total, setTotal] = useState(0)
  const [ficha, setFicha] = useState<Exercicio | null>(null)
  const [blocos, setBlocos] = useState<Bloco[]>([])
  const [criando, setCriando] = useState(false)
  const [form, setForm] = useState(vazio)
  const [aviso, setAviso] = useState("")
  const [ocupado, setOcupado] = useState(false)
  const [pendente, setPendente] = useState<EnvioExercicio | null>(null)
  const [catalogos, setCatalogos] = useState<Referencia[][]>([[], [], [], []])
  const [novoTipo, setNovoTipo] = useState(1)
  const [novoTexto, setNovoTexto] = useState("")
  const [novoTitulo, setNovoTitulo] = useState("")
  const [editandoBloco, setEditandoBloco] = useState<string | null>(null)
  const [pdf, setPdf] = useState<{ ficha: Exercicio; blocos: Bloco[] } | null>(null)
  const conexao = useRef<{
    api: ReturnType<typeof criarApiExercicios>
    abort: AbortController
  } | null>(null)
  const selecao = useRef(0)
  const enviando = useRef(false)
  useEffect(() => {
    const abort = new AbortController()
    const api = criarApiExercicios(sessao, abort.signal)
    conexao.current = { api, abort }
    void api
      .provisionar()
      .then(() =>
        Promise.all(
          ["categorias-exercicio", "instrumentos", "estilos-musicais", "tipos-conteudo"].map(
            api.catalogo,
          ),
        ),
      )
      .then((c) => {
        if (!abort.signal.aborted) {
          setCatalogos(c)
          setGeracao((g) => g + 1)
        }
      })
      .catch(() => {
        if (!abort.signal.aborted)
          setAviso("Não foi possível carregar os exercícios. Verifique sua conexão e conta.")
      })
    return () => {
      abort.abort()
      conexao.current = null
    }
  }, [sessao])
  useEffect(() => {
    const c = conexao.current
    if (!c) return
    let ativo = true
    void c.api
      .listar(pagina, origem, busca, inativos)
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
  }, [geracao, pagina, origem, busca, inativos])
  useEffect(() => {
    if (!pdf) return
    const clear = () => setPdf(null)
    window.addEventListener("afterprint", clear)
    const timer = setTimeout(() => window.print(), 60)
    return () => {
      clearTimeout(timer)
      window.removeEventListener("afterprint", clear)
    }
  }, [pdf])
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
    const atual = ++selecao.current
    const [detail, materiais] = await Promise.all([
      c.api.obter(id),
      c.api.conteudos(id).catch((e) => {
        if (e instanceof ErroExercicio) throw e
        setAviso("Materiais não guardados para uso offline. A ficha local permanece disponível.")
        return []
      }),
    ])
    if (c.abort.signal.aborted || atual !== selecao.current) return
    setFicha(detail)
    setBlocos(materiais)
    setCriando(false)
    if (!preservar) {
      setEditandoBloco(null)
      setNovoTexto("")
      setNovoTitulo("")
    }
    if (!preservar)
      setForm({
        titulo: detail.ficha.titulo,
        descricao: detail.ficha.descricao || "",
        objetivo: detail.objetivo || "",
        categoriaId: detail.ficha.categoriaId,
        duracao: detail.ficha.duracaoSegundos === null ? "" : String(detail.ficha.duracaoSegundos),
        bpm: detail.ficha.bpm === null ? "" : String(detail.ficha.bpm),
        instrumentos: detail.instrumentoIds,
        estilos: detail.estiloMusicalIds,
      })
  }
  async function acao(fn: () => Promise<void>) {
    try {
      await fn()
    } catch (e) {
      if (!conexao.current?.abort.signal.aborted)
        setAviso(e instanceof Error ? e.message : "Operação não confirmada.")
    }
  }
  async function enviar(envio: EnvioExercicio) {
    const c = conexao.current
    if (!c || enviando.current) return
    enviando.current = true
    setOcupado(true)
    setPendente(envio)
    setAviso("")
    try {
      const result = await c.api.enviar(envio)
      if (c.abort.signal.aborted) return
      setPendente(null)
      setAviso("Operação confirmada.")
      setGeracao((g) => g + 1)
      if (envio.metodo === "DELETE" && !envio.rota.includes("/conteudos/")) {
        setFicha(null)
        setBlocos([])
      } else await abrir(result.recursoPublicId)
    } catch (e) {
      if (c.abort.signal.aborted) return
      // if (e instanceof ErroExercicio && e.status < 500) setPendente(null)
      setAviso(e instanceof Error ? e.message : "Conexão interrompida. Reenvie a mesma operação.")
    } finally {
      enviando.current = false
      if (!c.abort.signal.aborted) setOcupado(false)
    }
  }
  const bloqueado = ocupado || Boolean(pendente)
  const propria = ficha?.ficha.origem === "PESSOAL"
  function mutacao(metodo: EnvioExercicio["metodo"], sufixo: string, corpo?: unknown) {
    if (!ficha || bloqueado) return
    void enviar({
      metodo,
      rota: "exercicios/" + ficha.ficha.publicId + sufixo,
      corpo,
      versao: ficha.ficha.versao,
      chave: crypto.randomUUID(),
    })
  }
  const metadados = () => ({
    categoriaId: form.categoriaId,
    titulo: form.titulo,
    descricao: form.descricao || null,
    objetivo: form.objetivo || null,
    duracaoSegundos: numero(form.duracao),
    bpm: numero(form.bpm),
  })
  function seletores(
    label: string,
    refs: Referencia[],
    valores: number[],
    campo: "instrumentos" | "estilos",
  ) {
    return (
      <fieldset>
        <legend>{label}</legend>
        {refs.map((r) => (
          <label
            key={r.id}
            style={{ marginRight: 12 }}
          >
            <input
              type="checkbox"
              checked={valores.includes(r.id)}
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
  return (
    <section
      className="exercicios-conta"
      aria-label="Exercícios da conta"
    >
      <SincronizacaoConta sessao={sessao} />
      <p>
        <a href={import.meta.env.BASE_URL + "estudos-offline/"}>Abrir estudos no modo offline</a>
      </p>
      <RascunhoEstudo
        key={ficha?.ficha.publicId || "nova"}
        sessao={sessao}
        id={"exercicio:" + (ficha?.ficha.publicId || "nova")}
        valor={{ form, criando, novoTipo, novoTexto, novoTitulo, editandoBloco }}
        restaurar={(r) => {
          const restaurado = r as {
            form: Formulario
            criando: boolean
            novoTipo: number
            novoTexto: string
            novoTitulo: string
            editandoBloco: string | null
          }
          setForm(restaurado.form)
          setCriando(restaurado.criando)
          setNovoTipo(restaurado.novoTipo)
          setNovoTexto(restaurado.novoTexto)
          setNovoTitulo(restaurado.novoTitulo)
          setEditandoBloco(restaurado.editandoBloco)
        }}
      >
        <header className="mochila-row-wrap">
          <h3>Exercícios oficiais e pessoais</h3>
          <button
            type="button"
            onClick={() => {
              conexao.current?.abort.abort()
              setLista([])
              setFicha(null)
              setBlocos([])
              setForm(vazio())
              setCriando(false)
              setPendente(null)
              setNovoTexto("")
              setNovoTitulo("")
              void sairAnotacoes().catch(() =>
                setAviso("Não foi possível encerrar a sessão. Tente novamente."),
              )
            }}
          >
            Sair da conta
          </button>
        </header>
        <div className="mochila-row-wrap">
          <label>
            Origem{" "}
            <select
              value={origem}
              onChange={(e) => {
                setOrigem(e.target.value)
                setPagina(1)
              }}
            >
              {["todas", "oficial", "pessoal"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Buscar título{" "}
            <input
              value={busca}
              maxLength={200}
              onChange={(e) => {
                setBusca(e.target.value)
                setPagina(1)
              }}
            />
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
            Incluir minhas fichas inativas
          </label>
          <button
            type="button"
            disabled={bloqueado}
            onClick={() => {
              ++selecao.current
              setFicha(null)
              setBlocos([])
              setForm(vazio())
              setCriando(true)
              setAviso("")
            }}
          >
            Nova ficha pessoal
          </button>
        </div>
        <ul>
          {lista.map((e) => (
            <li key={e.publicId}>
              <button
                type="button"
                disabled={bloqueado}
                onClick={() => void acao(() => abrir(e.publicId))}
              >
                {e.titulo} · {e.origem === "OFICIAL" ? "Oficial" : "Pessoal"}
                {!e.ativo ? " · inativo" : ""}
              </button>{" "}
              · {e.bpm === null ? "BPM não definido" : e.bpm + " BPM"}
            </li>
          ))}
        </ul>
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
        {ficha && (
          <button
            type="button"
            disabled={bloqueado}
            onClick={() => void acao(() => abrir(ficha.ficha.publicId, true))}
          >
            Reler ficha preservando formulário
          </button>
        )}
        {ficha && (
          <button
            type="button"
            onClick={() =>
              void guardar(
                particaoSessao(sessao),
                "cache",
                "exercicios/" + ficha.ficha.publicId + "/conteudos",
                blocos,
              )
                .then(() =>
                  setAviso("Materiais desta ficha guardados neste dispositivo para uso offline."),
                )
                .catch((e) => setAviso(e.message))
            }
          >
            Guardar materiais desta ficha para offline
          </button>
        )}
        {(criando || ficha) && (
          <section aria-label="Ficha de exercício">
            <h3>{criando ? "Nova ficha pessoal" : ficha!.ficha.titulo}</h3>
            {criando || propria ? (
              <fieldset disabled={bloqueado}>
                <label>
                  Título da ficha
                  <input
                    className="mochila-input"
                    maxLength={200}
                    value={form.titulo}
                    onChange={(e) => setForm((f) => ({ ...f, titulo: e.target.value }))}
                  />
                </label>
                <label>
                  Categoria
                  <select
                    value={form.categoriaId}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, categoriaId: Number(e.target.value) }))
                    }
                  >
                    {!catalogos[0].some((x) => x.id === form.categoriaId) && (
                      <option value={form.categoriaId}>
                        Referência histórica #{form.categoriaId}
                      </option>
                    )}
                    {catalogos[0].map((x) => (
                      <option
                        key={x.id}
                        value={x.id}
                      >
                        {x.nome}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Descrição
                  <textarea
                    className="mochila-textarea"
                    maxLength={1000}
                    value={form.descricao}
                    onChange={(e) => setForm((f) => ({ ...f, descricao: e.target.value }))}
                  />
                </label>
                <label>
                  Objetivo
                  <textarea
                    className="mochila-textarea"
                    value={form.objetivo}
                    onChange={(e) => setForm((f) => ({ ...f, objetivo: e.target.value }))}
                  />
                </label>
                <label>
                  Duração em segundos
                  <input
                    type="number"
                    min={0}
                    value={form.duracao}
                    onChange={(e) => setForm((f) => ({ ...f, duracao: e.target.value }))}
                  />
                </label>
                <label>
                  BPM recomendado
                  <input
                    type="number"
                    min={1}
                    max={32767}
                    value={form.bpm}
                    onChange={(e) => setForm((f) => ({ ...f, bpm: e.target.value }))}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (criando)
                      void enviar({
                        metodo: "POST",
                        rota: "exercicios",
                        corpo: {
                          ...metadados(),
                          publicId: crypto.randomUUID(),
                          instrumentoIds: form.instrumentos,
                          estiloMusicalIds: form.estilos,
                        },
                        chave: crypto.randomUUID(),
                      })
                    else mutacao("PATCH", "", metadados())
                  }}
                >
                  {criando ? "Criar ficha" : "Salvar metadados"}
                </button>
                {seletores("Instrumentos", catalogos[1], form.instrumentos, "instrumentos")}
                {!criando && (
                  <button
                    type="button"
                    onClick={() => mutacao("PUT", "/instrumentos", { ids: form.instrumentos })}
                  >
                    Salvar instrumentos
                  </button>
                )}
                {seletores("Estilos musicais", catalogos[2], form.estilos, "estilos")}
                {!criando && (
                  <button
                    type="button"
                    onClick={() => mutacao("PUT", "/estilos-musicais", { ids: form.estilos })}
                  >
                    Salvar estilos
                  </button>
                )}
              </fieldset>
            ) : (
              <>
                <p>{ficha!.ficha.descricao}</p>
                <p style={{ whiteSpace: "pre-wrap" }}>{ficha!.objetivo}</p>
              </>
            )}
            {ficha && (
              <>
                <div className="mochila-row-wrap">
                  <button
                    type="button"
                    disabled={bloqueado}
                    onClick={() => mutacao("POST", "/copias", { publicId: crypto.randomUUID() })}
                  >
                    Criar cópia pessoal
                  </button>
                  {propria && (
                    <>
                      <button
                        type="button"
                        disabled={bloqueado}
                        onClick={() =>
                          mutacao("PUT", "/disponibilidade", { ativo: !ficha.ficha.ativo })
                        }
                      >
                        {ficha.ficha.ativo ? "Desativar ficha" : "Ativar ficha"}
                      </button>
                      <button
                        type="button"
                        disabled={bloqueado}
                        onClick={() => {
                          if (window.confirm("Excluir esta ficha?")) mutacao("DELETE", "")
                        }}
                      >
                        Excluir ficha
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    disabled={bloqueado}
                    onClick={() => void acao(() => abrir(ficha.ficha.publicId))}
                  >
                    Reabrir versão do servidor
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void acao(async () => {
                        const c = conexao.current!
                        const [detail, materiais] = await Promise.all([
                          c.api.obter(ficha.ficha.publicId),
                          c.api.conteudos(ficha.ficha.publicId),
                        ])
                        if (!c.abort.signal.aborted) setPdf({ ficha: detail, blocos: materiais })
                      })
                    }
                  >
                    Exportar ficha PDF
                  </button>
                  {onEnviarBpm && ficha.ficha.bpm !== null && (
                    <button
                      type="button"
                      disabled={ficha.ficha.bpm < 35 || ficha.ficha.bpm > 220}
                      onClick={() => onEnviarBpm(ficha.ficha.bpm!, ficha.ficha.titulo)}
                    >
                      Enviar {ficha.ficha.bpm} BPM ao metrônomo
                    </button>
                  )}
                </div>
                {ficha.ficha.bpm === null && (
                  <p>Sem BPM recomendado. Configure o andamento manualmente no metrônomo.</p>
                )}
                {blocos.map((b, index) => (
                  <article key={b.publicId}>
                    <h4>{b.titulo || "Material " + (index + 1)}</h4>
                    <MaterialSeguro
                      key={b.publicId + ":" + ficha.ficha.versao}
                      tipo={b.tipoConteudoId}
                      texto={b.conteudo}
                    />
                    {propria && (
                      <div className="mochila-row-wrap">
                        <button
                          type="button"
                          disabled={bloqueado}
                          onClick={() => {
                            setEditandoBloco(b.publicId)
                            setNovoTipo(b.tipoConteudoId)
                            setNovoTexto(b.conteudo)
                            setNovoTitulo(b.titulo || "")
                          }}
                        >
                          Editar material
                        </button>
                        <button
                          type="button"
                          disabled={bloqueado}
                          onClick={() => {
                            if (window.confirm("Excluir este material?"))
                              mutacao("DELETE", "/conteudos/" + b.publicId)
                          }}
                        >
                          Excluir material
                        </button>
                        <button
                          type="button"
                          disabled={bloqueado || index === 0}
                          onClick={() => {
                            const ordem = [...blocos]
                            ;[ordem[index - 1], ordem[index]] = [ordem[index], ordem[index - 1]]
                            mutacao("PUT", "/conteudos/ordenacao", {
                              itens: ordem.map((x, i) => ({ publicId: x.publicId, ordem: i + 1 })),
                            })
                          }}
                        >
                          Mover material acima
                        </button>
                      </div>
                    )}
                  </article>
                ))}
                {propria && (
                  <fieldset disabled={bloqueado}>
                    <legend>{editandoBloco ? "Editar material" : "Adicionar material"}</legend>
                    <label>
                      Título do material
                      <input
                        maxLength={200}
                        value={novoTitulo}
                        onChange={(e) => setNovoTitulo(e.target.value)}
                      />
                    </label>
                    <label>
                      Tipo de material
                      <select
                        aria-label="Tipo de material"
                        value={novoTipo}
                        onChange={(e) => setNovoTipo(Number(e.target.value))}
                      >
                        {catalogos[3].map((x) => (
                          <option
                            key={x.id}
                            value={x.id}
                          >
                            {x.nome}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Conteúdo do material
                      <textarea
                        className="mochila-textarea"
                        value={novoTexto}
                        onChange={(e) => setNovoTexto(e.target.value)}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const body = {
                          tipoConteudoId: novoTipo,
                          titulo: novoTitulo || null,
                          conteudo: novoTexto,
                        }
                        if (editandoBloco) mutacao("PATCH", "/conteudos/" + editandoBloco, body)
                        else
                          mutacao("POST", "/conteudos", {
                            ...body,
                            publicId: crypto.randomUUID(),
                            ordem: Math.max(0, ...blocos.map((x) => x.ordem)) + 1,
                          })
                      }}
                    >
                      {editandoBloco ? "Salvar material" : "Adicionar material"}
                    </button>
                    {editandoBloco && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditandoBloco(null)
                          setNovoTexto("")
                          setNovoTitulo("")
                        }}
                      >
                        Cancelar edição do material
                      </button>
                    )}
                  </fieldset>
                )}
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
        {pdf &&
          createPortal(
            <article className="anotacoes-impressao">
              <h1>{pdf.ficha.ficha.titulo}</h1>
              <p>{pdf.ficha.objetivo}</p>
              {pdf.blocos.map((b) => (
                <section key={b.publicId}>
                  <h2>{b.titulo}</h2>
                  {b.tipoConteudoId === 3 && (
                    <p>
                      Partitura MusicXML incluída como texto neste PDF. A visualização musical está
                      disponível na ficha; o conteúdo original foi preservado.
                    </p>
                  )}
                  <pre>{b.conteudo}</pre>
                </section>
              ))}
            </article>,
            document.body,
          )}
      </RascunhoEstudo>
    </section>
  )
}

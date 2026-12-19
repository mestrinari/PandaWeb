import { useEffect, useRef, useState } from "react"

import { createPortal } from "react-dom"

import "./anotacoes.css"
import { type Anotacao, type SessaoAnotacoes } from "./contratos"
import { EditorAnotacoes } from "./editor"

export default function AnotacoesPessoais({
  sessao,
  sair,
}: {
  sessao: SessaoAnotacoes
  sair: () => void | Promise<void>
}) {
  const [, render] = useState(0)
  const [editor] = useState(() => new EditorAnotacoes(sessao, () => render((v) => v + 1)))
  const [id, setId] = useState<string | null>(null)
  const [titulo, setTitulo] = useState("")
  const [texto, setTexto] = useState("")
  const [salvando, setSalvando] = useState(false)
  const [aviso, setAviso] = useState("")
  const [erroLocal, setErroLocal] = useState("")
  const [listaRemota, setListaRemota] = useState<
    { publicId: string; titulo: string | null; arquivadoEm: string | null }[]
  >([])
  const [pagina, setPagina] = useState(1)
  const [total, setTotal] = useState(0)
  const [estado, setEstado] = useState("ativas")
  const [pdf, setPdf] = useState<{ titulo: string | null; texto: string } | null>(null)
  const vivo = useRef(true)
  const selecao = useRef(0)
  const filaLocal = useRef(Promise.resolve())
  const atual = editor.itens.find((x) => x.publicId === id)
  const lista = [
    ...new Map([...listaRemota, ...editor.itens].map((x) => [x.publicId, x])).values(),
  ].filter(
    (x) =>
      !("excluido" in x && x.excluido) &&
      (estado === "todas" || (estado === "arquivadas" ? x.arquivadoEm : !x.arquivadoEm)),
  )

  useEffect(() => {
    vivo.current = true
    void editor.carregar().catch(() => setAviso("Não foi possível abrir os rascunhos locais."))
    return () => {
      vivo.current = false
      editor.encerrar()
    }
  }, [editor])
  useEffect(() => {
    let ativo = true
    void editor.api
      .provisionar()
      .then(() => editor.api.listar(pagina, estado))
      .then((r) => {
        if (ativo) {
          setListaRemota(r.itens)
          setTotal(r.total)
        }
      })
      .catch(() => {
        if (ativo) setAviso("Sem conexão com o servidor. Seus rascunhos continuam no dispositivo.")
      })
    return () => {
      ativo = false
    }
  }, [editor, pagina, estado])
  useEffect(() => {
    const pendentes = editor.itens.filter(
      (x) => !x.excluido && (x.alterado || x.pendente) && !x.erro && !x.conflito,
    )
    if (!pendentes.length || salvando) return
    const timer = window.setTimeout(() => {
      for (const r of pendentes) void editor.sincronizar(r.publicId)
    }, 700)
    return () => window.clearTimeout(timer)
  }, [editor, editor.itens, salvando])
  useEffect(() => {
    const timer = setInterval(() => {
      if (!navigator.onLine) return
      for (const r of editor.itens)
        if (
          r.erro === "Salvo no dispositivo · aguardando conexão" &&
          (r.tentativas || 0) < 5 &&
          (r.proximaTentativa || 0) <= Date.now()
        )
          void editor.tentarNovamente(r.publicId, true)
    }, 2500)
    return () => clearInterval(timer)
  }, [editor])
  useEffect(() => {
    const online = () => {
      void editor.api
        .provisionar()
        .then(() =>
          Promise.all(
            editor.itens
              .filter(
                (x) =>
                  (x.alterado || x.pendente) &&
                  (!x.erro || x.erro === "Salvo no dispositivo · aguardando conexão"),
              )
              .map((x) => editor.tentarNovamente(x.publicId)),
          ),
        )
        .then(() => {
          if (vivo.current) setAviso("")
        })
        .catch(() => {})
    }
    window.addEventListener("online", online)
    return () => window.removeEventListener("online", online)
  }, [editor])
  useEffect(() => {
    if (!pdf) return
    const clear = () => setPdf(null)
    window.addEventListener("afterprint", clear)
    const timer = window.setTimeout(() => window.print(), 60)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener("afterprint", clear)
    }
  }, [pdf])
  async function escolher(novoId: string) {
    const pedido = ++selecao.current
    try {
      await filaLocal.current
      await editor.abrir(novoId)
      if (!vivo.current || pedido !== selecao.current) return
      const r = editor.itens.find((x) => x.publicId === novoId)!
      setId(novoId)
      setTitulo(r.titulo ?? "")
      setTexto(r.texto)
      setAviso("")
      setErroLocal("")
    } catch (e) {
      if (vivo.current && pedido === selecao.current)
        setAviso(e instanceof Error ? e.message : "Não foi possível abrir a anotação.")
    }
  }
  function editar(novoTitulo: string, novoTexto: string) {
    if (!id) return
    const selecionado = id
    setTitulo(novoTitulo)
    setTexto(novoTexto)
    setSalvando(true)
    filaLocal.current = filaLocal.current
      .then(async () => {
        if (!vivo.current) return
        const r = editor.itens.find((x) => x.publicId === selecionado)!
        await editor.editar(selecionado, novoTitulo || null, novoTexto, r.revisao)
        if (vivo.current) {
          setSalvando(false)
          setAviso("")
          setErroLocal("")
        }
      })
      .catch((e) => {
        if (vivo.current) {
          setSalvando(false)
          const mensagem =
            e instanceof Error ? e.message : "Não foi possível salvar no dispositivo."
          setErroLocal(mensagem)
          setAviso(mensagem)
        }
      })
  }
  async function acao(fn: () => Promise<unknown>) {
    try {
      await filaLocal.current
      await fn()
      if (vivo.current) {
        setAviso("")
        render((v) => v + 1)
      }
    } catch (e) {
      if (vivo.current) setAviso(e instanceof Error ? e.message : "Operação indisponível.")
    }
  }
  const sincronizado =
    atual && !salvando && !erroLocal && !atual.alterado && !atual.pendente && !atual.erro
  return (
    <section
      className="anotacoes-shell"
      aria-label="Anotações pessoais"
    >
      <header>
        <h2>Anotações pessoais</h2>
        <button
          type="button"
          className="mochila-btn"
          onClick={() => {
            void filaLocal.current.then(async () => {
              editor.encerrar()
              setId(null)
              setTitulo("")
              setTexto("")
              setListaRemota([])
              await sair()
            })
          }}
        >
          Sair da conta
        </button>
      </header>
      <p>
        <a href={import.meta.env.BASE_URL + "anotacoes-offline/"}>
          Abrir anotações no modo offline
        </a>
      </p>
      <div className="mochila-row-wrap">
        <button
          type="button"
          className="mochila-btn"
          onClick={() =>
            void acao(async () => {
              const novo = await editor.criar()
              await escolher(novo)
            })
          }
        >
          Nova anotação
        </button>
        <label>
          Mostrar{" "}
          <select
            aria-label="Estado das anotações"
            value={estado}
            onChange={(e) => {
              setEstado(e.target.value)
              setPagina(1)
            }}
          >
            {["ativas", "arquivadas", "todas"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="anotacoes-colunas">
        <nav aria-label="Minhas anotações">
          <ul>
            {lista.map((n) => (
              <li key={n.publicId}>
                <button
                  type="button"
                  aria-current={id === n.publicId ? "true" : undefined}
                  onClick={() => void escolher(n.publicId)}
                >
                  {n.titulo || "Sem título"}
                  {n.arquivadoEm ? " · arquivada" : ""}
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            disabled={pagina === 1}
            onClick={() => setPagina((p) => p - 1)}
          >
            Anterior
          </button>
          <span> Página {pagina} </span>
          <button
            type="button"
            disabled={pagina * 20 >= total}
            onClick={() => setPagina((p) => p + 1)}
          >
            Próxima
          </button>
        </nav>
        <div>
          {atual && !atual.excluido ? (
            <>
              <label className="mochila-label">
                Título
                <input
                  className="mochila-input"
                  value={titulo}
                  disabled={atual.pendente?.metodo === "DELETE"}
                  maxLength={200}
                  onChange={(e) => editar(e.target.value, texto)}
                />
              </label>
              <label className="mochila-label">
                Minhas anotações
                <textarea
                  className="mochila-textarea"
                  value={texto}
                  disabled={atual.pendente?.metodo === "DELETE"}
                  maxLength={100000}
                  onChange={(e) => editar(titulo, e.target.value)}
                />
              </label>
              <p role="status">
                {salvando
                  ? "Salvando no dispositivo…"
                  : erroLocal ||
                    atual.erro ||
                    (sincronizado ? "Sincronizado" : "Salvo no dispositivo")}
              </p>
              <div className="mochila-row-wrap">
                <button
                  type="button"
                  disabled={Boolean(erroLocal)}
                  onClick={() => void acao(() => editor.tentarNovamente(atual.publicId))}
                >
                  Sincronizar agora
                </button>
                <button
                  type="button"
                  disabled={!sincronizado}
                  onClick={() =>
                    void acao(() =>
                      editor.definirEstado(atual.publicId, "arquivar", !atual.arquivadoEm),
                    )
                  }
                >
                  {atual.arquivadoEm ? "Desarquivar" : "Arquivar"}
                </button>
                <button
                  type="button"
                  disabled={!sincronizado}
                  onClick={() => {
                    if (window.confirm("Excluir esta anotação? A exclusão será sincronizada."))
                      void acao(() => editor.definirEstado(atual.publicId, "excluir"))
                  }}
                >
                  Excluir
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void acao(async () => {
                      const a: Pick<Anotacao, "titulo" | "texto"> = sincronizado
                        ? await editor.api.obter(atual.publicId)
                        : { titulo: titulo || null, texto }
                      if (vivo.current) setPdf(a)
                    })
                  }
                >
                  {sincronizado ? "Exportar PDF" : "Exportar rascunho PDF"}
                </button>
              </div>
              {(aviso || atual.erro) && !atual.conflito && (
                <button
                  type="button"
                  onClick={() =>
                    void acao(async () => {
                      const novo = await editor.criar(titulo || null, texto)
                      await escolher(novo)
                    })
                  }
                >
                  Salvar rascunho como nova anotação
                </button>
              )}
              {atual.conflito && (
                <section aria-label="Comparar versões">
                  <h3>Conflito de edição</h3>
                  <p>Seu rascunho foi preservado. Versão atual do servidor:</p>
                  <pre>
                    {atual.conflito.titulo}
                    {"\n"}
                    {atual.conflito.texto}
                  </pre>
                  <button
                    type="button"
                    onClick={() =>
                      void acao(async () => {
                        await editor.resolver(atual.publicId, true)
                        const r = editor.itens.find((x) => x.publicId === id)!
                        setTitulo(r.titulo ?? "")
                        setTexto(r.texto)
                      })
                    }
                  >
                    Usar versão do servidor
                  </button>
                  <button
                    type="button"
                    onClick={() => void acao(() => editor.resolver(atual.publicId, false))}
                  >
                    Manter meu texto e tentar salvar
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void acao(async () => {
                        const novo = await editor.criar(titulo || null, texto)
                        await escolher(novo)
                      })
                    }
                  >
                    Criar cópia do meu rascunho
                  </button>
                </section>
              )}
            </>
          ) : (
            <p>Selecione uma anotação ou crie uma nova.</p>
          )}
        </div>
      </div>
      {(aviso || editor.status.includes("aguardando")) && (
        <p role="alert">{aviso || editor.status}</p>
      )}
      {pdf &&
        createPortal(
          <article className="anotacoes-impressao">
            <h1>{pdf.titulo || "Anotação sem título"}</h1>
            <pre>{pdf.texto}</pre>
          </article>,
          document.body,
        )}
    </section>
  )
}

import { useMemo, useState } from "react"

import { useQueryClient } from "@tanstack/react-query"

import {
  _hashes as validonceHashes,
  notaTranscritaSchema as validonceNotaTranscritaSchema,
} from "../../api/kubb-validonce/validonce.gen"
import { Icon } from "../../compartilhado/ui"
import { LIBS_KUBB, SPEC_INFO } from "./catalogo-kubb"
import {
  type EndpointInventario,
  INVENTARIO_ENDPOINTS,
  INVENTARIO_SCHEMAS,
  type ModoExecucaoEndpoint,
  type ResultadoBateria,
  type ResultadoExecucaoLib,
  type ResultadoValidacaoSchema,
  type SchemaInventario,
  executarViaFetch,
  executarViaKy,
  executarViaMcp,
  executarViaMsw,
  executarViaReactQuery,
  testarTodosEndpointsFetch,
  testarTodosEndpointsKy,
  testarTodosEndpointsMcp,
  testarTodosEndpointsMsw,
  testarTodosEndpointsReactQuery,
  testarTodosSchemasValibot,
  testarTodosSchemasZod,
  validarRespostaEndpoint,
  valoresIniciaisEndpoint,
} from "./inventario-kubb"
import { iniciarMswNavegador, pararMswNavegador } from "./msw-browser"
import { CONTAGEM_POR_DOMINIO, DOMINIOS_ENDPOINT, type DominioEndpoint } from "./rotas-openapi"

type VisaoPlaygroundFinal = "endpoints" | "schemas" | "libs"

interface ItemHistorico {
  id: string
  horario: string
  endpoint: string
  lib: string
  modo: ModoExecucaoEndpoint | "local"
  statusCodigo: number | null
  ok: boolean
  resumo: string
  duracaoMs: number
  meta?: string
  corpo: string
  expandido: boolean
}

export default function PlaygroundFinal({
  baseURL,
  onChangeBaseURL,
}: {
  baseURL: string
  onChangeBaseURL: (url: string) => void
}) {
  const queryClient = useQueryClient()
  const [visao, setVisao] = useState<VisaoPlaygroundFinal>("endpoints")
  const [modo, setModo] = useState<ModoExecucaoEndpoint>("simulado")
  const [mswAtivo, setMswAtivo] = useState(false)
  const [msgMsw, setMsgMsw] = useState<string | null>(null)

  // Estado da visão Endpoints
  const [buscaEndpoint, setBuscaEndpoint] = useState("")
  const [filtroDominio, setFiltroDominio] = useState<"todos" | DominioEndpoint>("todos")
  const [endpointId, setEndpointId] = useState<string>(INVENTARIO_ENDPOINTS[0].id)
  const [valoresPorEndpoint, setValoresPorEndpoint] = useState<
    Record<string, Record<string, string>>
  >({})
  const [arquivoWav, setArquivoWav] = useState<File | null>(null)
  const [executandoEndpoint, setExecutandoEndpoint] = useState(false)
  const [resultadoAtual, setResultadoAtual] = useState<ResultadoExecucaoLib | null>(null)
  const [respostaAtualAberta, setRespostaAtualAberta] = useState(true)
  const [resultadosBateriaEndpoint, setResultadosBateriaEndpoint] = useState<
    ResultadoExecucaoLib[]
  >([])
  const [historico, setHistorico] = useState<ItemHistorico[]>([])

  // Estado da visão Schemas
  const [buscaSchema, setBuscaSchema] = useState("")
  const [schemaNome, setSchemaNome] = useState<string>(INVENTARIO_SCHEMAS[0].nome)
  const [jsonSchemaTexto, setJsonSchemaTexto] = useState<string>(() => {
    const inicial = INVENTARIO_SCHEMAS[0].gerarMock()
    return inicial === undefined ? "null" : JSON.stringify(inicial, null, 2)
  })
  const [blobAtual, setBlobAtual] = useState<Blob | null>(null)
  const [validacaoSchema, setValidacaoSchema] = useState<ResultadoValidacaoSchema | null>(null)

  // Estado da visão 12 Libs em Ação
  const [executandoLib, setExecutandoLib] = useState<string | null>(null)
  const [resultadosPorLib, setResultadosPorLib] = useState<Record<string, ResultadoBateria>>({})
  const [amostraFakerResumo, setAmostraFakerResumo] = useState<string | null>(null)
  const [resumoValidonceLib, setResumoValidonceLib] = useState<string | null>(null)
  const [mostrarPreviaRedoc, setMostrarPreviaRedoc] = useState(false)

  const endpointAtual = useMemo<EndpointInventario>(
    () => INVENTARIO_ENDPOINTS.find((ep) => ep.id === endpointId) ?? INVENTARIO_ENDPOINTS[0],
    [endpointId],
  )

  const valoresAtuais = useMemo(
    () => valoresPorEndpoint[endpointAtual.id] ?? valoresIniciaisEndpoint(endpointAtual),
    [endpointAtual, valoresPorEndpoint],
  )

  const endpointsFiltrados = useMemo(() => {
    const termo = buscaEndpoint.trim().toLowerCase()
    return INVENTARIO_ENDPOINTS.filter((ep) => {
      if (filtroDominio !== "todos" && ep.dominio !== filtroDominio) return false
      if (!termo) return true
      return (
        ep.caminho.toLowerCase().includes(termo) ||
        ep.resumo.toLowerCase().includes(termo) ||
        ep.id.toLowerCase().includes(termo)
      )
    })
  }, [buscaEndpoint, filtroDominio])

  const schemaAtual = useMemo<SchemaInventario>(
    () => INVENTARIO_SCHEMAS.find((s) => s.nome === schemaNome) ?? INVENTARIO_SCHEMAS[0],
    [schemaNome],
  )

  const schemasFiltrados = useMemo(() => {
    const termo = buscaSchema.trim().toLowerCase()
    if (!termo) return INVENTARIO_SCHEMAS
    return INVENTARIO_SCHEMAS.filter((s) => s.nome.toLowerCase().includes(termo))
  }, [buscaSchema])

  function atualizarCampoParametro(nome: string, valor: string) {
    setValoresPorEndpoint((prev) => ({
      ...prev,
      [endpointAtual.id]: {
        ...(prev[endpointAtual.id] ?? valoresIniciaisEndpoint(endpointAtual)),
        [nome]: valor,
      },
    }))
  }

  function registrarHistorico(res: ResultadoExecucaoLib) {
    const item: ItemHistorico = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      horario: new Date().toLocaleTimeString("pt-BR"),
      endpoint: `${endpointAtual.metodo} ${endpointAtual.caminho}`,
      lib: res.lib,
      modo: res.modo,
      statusCodigo: res.statusCodigo,
      ok: res.ok,
      resumo: res.resumo,
      duracaoMs: res.duracaoMs,
      meta: res.meta,
      corpo: res.corpo,
      expandido: true,
    }
    setHistorico((prev) => [item, ...prev].slice(0, 50))
  }

  function alternarItemHistorico(id: string) {
    setHistorico((prev) =>
      prev.map((item) => (item.id === id ? { ...item, expandido: !item.expandido } : item)),
    )
  }

  function alternarTodosHistorico(expandido: boolean) {
    setHistorico((prev) => prev.map((item) => ({ ...item, expandido })))
  }

  function excluirItemHistorico(id: string) {
    setHistorico((prev) => prev.filter((item) => item.id !== id))
  }

  function limparHistorico() {
    setHistorico([])
    setResultadosBateriaEndpoint([])
  }

  async function alternarMswNavegador() {
    if (mswAtivo) {
      const res = pararMswNavegador()
      setMswAtivo(false)
      setMsgMsw(res.mensagem)
      return
    }
    const res = await iniciarMswNavegador(baseURL)
    setMswAtivo(res.ok)
    setMsgMsw(res.mensagem)
  }

  async function rodarAcaoEndpoint(
    executor: () => Promise<ResultadoExecucaoLib> | ResultadoExecucaoLib,
  ) {
    setExecutandoEndpoint(true)
    try {
      const res = await executor()
      setResultadoAtual(res)
      setRespostaAtualAberta(true)
      registrarHistorico(res)
    } finally {
      setExecutandoEndpoint(false)
    }
  }

  async function rodarTodasAsLibsNoEndpoint() {
    setExecutandoEndpoint(true)
    try {
      const execs = [
        await executarViaFetch(endpointAtual, valoresAtuais, { baseURL, modo, arquivoWav }),
        await executarViaKy(endpointAtual, valoresAtuais, { baseURL, modo, arquivoWav }),
        await executarViaReactQuery(endpointAtual, valoresAtuais, queryClient, {
          baseURL,
          modo,
          arquivoWav,
        }),
        await executarViaMsw(endpointAtual),
        await executarViaMcp(endpointAtual, valoresAtuais, { baseURL, modo, arquivoWav }),
        validarRespostaEndpoint(endpointAtual),
      ]
      setResultadosBateriaEndpoint(execs)
      if (execs[0]) {
        setResultadoAtual(execs[0])
        setRespostaAtualAberta(true)
      }
      for (const r of execs) {
        registrarHistorico(r)
      }
    } finally {
      setExecutandoEndpoint(false)
    }
  }

  function selecionarSchema(item: SchemaInventario) {
    setSchemaNome(item.nome)
    const mock = item.gerarMock()
    if (mock instanceof Blob) {
      setBlobAtual(mock)
      setJsonSchemaTexto(
        JSON.stringify(
          { tipo: "Blob", size: mock.size, mimeType: mock.type || "octet-stream" },
          null,
          2,
        ),
      )
    } else {
      setBlobAtual(null)
      setJsonSchemaTexto(mock === undefined ? "null" : JSON.stringify(mock, null, 2))
    }
    setValidacaoSchema(null)
  }

  function gerarNovoMockSchema() {
    selecionarSchema(schemaAtual)
  }

  function obterValorParaValidarSchema():
    { ok: true; valor: unknown } | { ok: false; erro: string } {
    if (schemaAtual.isBinary) {
      return { ok: true, valor: blobAtual ?? schemaAtual.gerarMock() }
    }
    try {
      const parsed = JSON.parse(jsonSchemaTexto)
      return {
        ok: true,
        valor: parsed === null && schemaAtual.nome === "JsonElement" ? undefined : parsed,
      }
    } catch (erro) {
      return {
        ok: false,
        erro: erro instanceof Error ? erro.message : "JSON inválido.",
      }
    }
  }

  function validarSchemaCom(motor: "zod" | "valibot" | "ambos") {
    const entrada = obterValorParaValidarSchema()
    if (!entrada.ok) {
      setValidacaoSchema({
        ok: false,
        mensagem: "JSON inválido",
        detalhes: entrada.erro,
      })
      return
    }

    if (motor === "zod") {
      setValidacaoSchema(schemaAtual.validarZod(entrada.valor))
      return
    }
    if (motor === "valibot") {
      setValidacaoSchema(schemaAtual.validarValibot(entrada.valor))
      return
    }

    const rZod = schemaAtual.validarZod(entrada.valor)
    const rValibot = schemaAtual.validarValibot(entrada.valor)
    setValidacaoSchema({
      ok: rZod.ok && rValibot.ok,
      mensagem: `Zod: ${rZod.ok ? "OK" : "Falhou"} · Valibot: ${rValibot.ok ? "OK" : "Falhou"}`,
      detalhes: `[Zod v4]\n${rZod.detalhes ?? rZod.mensagem}\n\n[Valibot v1]\n${rValibot.detalhes ?? rValibot.mensagem}`,
    })
  }

  function testarValidonceNoSchema(valido: boolean) {
    if (!schemaAtual.validarValidonce) return
    const payload = valido
      ? { notaOriginal: "C4", midi: 60, oitava: 4, inicio: 0.5, fim: 1.5 }
      : { notaOriginal: "C4", midi: 60, oitava: 4, inicio: 2.5, fim: 1.0 }
    setJsonSchemaTexto(JSON.stringify(payload, null, 2))
    setValidacaoSchema(schemaAtual.validarValidonce(payload))
  }

  async function executarBateriaLib(
    nomeLib: string,
    fn: () => Promise<ResultadoBateria> | ResultadoBateria,
  ) {
    setExecutandoLib(nomeLib)
    try {
      const res = await fn()
      setResultadosPorLib((prev) => ({ ...prev, [nomeLib]: res }))
    } finally {
      setExecutandoLib(null)
    }
  }

  function gerarAmostraFaker27() {
    const t0 = performance.now()
    const amostra = INVENTARIO_SCHEMAS.map((s) => ({
      schema: s.nome,
      tipo: s.isBinary ? "Blob" : typeof s.gerarMock(),
    }))
    const ms = (performance.now() - t0).toFixed(2)
    setAmostraFakerResumo(
      `${INVENTARIO_SCHEMAS.length}/${INVENTARIO_SCHEMAS.length} mocks gerados em ${ms}ms (${amostra
        .map((a) => a.schema)
        .slice(0, 6)
        .join(", ")}...)`,
    )
  }

  function testarValidonceNaMatriz() {
    const ok = validonceNotaTranscritaSchema.safeParse({
      notaOriginal: "C4",
      midi: 60,
      oitava: 4,
      inicio: 0.5,
      fim: 1.5,
    })
    const invalida = validonceNotaTranscritaSchema.safeParse({
      notaOriginal: "C4",
      midi: 60,
      oitava: 4,
      inicio: 3.0,
      fim: 1.0,
    })
    setResumoValidonceLib(
      `Regra inicio <= fim: válida=${ok.success ? "OK" : "Falhou"} · inválida=${!invalida.success ? "Rejeitada" : "Passou"} · hash=${validonceHashes.NotaTranscrita.slice(0, 22)}...`,
    )
  }

  return (
    <div
      role="tabpanel"
      aria-label="Playground Final"
      className="kubb-final"
    >
      <div className="kubb-barra-global">
        <label
          className="kubb-campo"
          style={{ minWidth: 230, flex: "1 1 230px" }}
        >
          <span>Base URL da API</span>
          <input
            type="url"
            className="kubb-input"
            value={baseURL}
            onChange={(evento) => onChangeBaseURL(evento.target.value)}
          />
        </label>

        <label
          className="kubb-campo"
          style={{ minWidth: 210 }}
        >
          <span>Modo de execução</span>
          <select
            aria-label="Modo de execução global"
            className="kubb-select"
            value={modo}
            onChange={(evento) => setModo(evento.target.value as ModoExecucaoEndpoint)}
          >
            <option value="simulado">Simulado (Faker / MSW local)</option>
            <option value="real">Rede Real (API / MSW navegador)</option>
          </select>
        </label>

        <div
          className="kubb-acoes-linha"
          style={{ alignSelf: "flex-end" }}
        >
          <button
            type="button"
            className="kubb-btn"
            onClick={() => void alternarMswNavegador()}
          >
            <Icon
              name={mswAtivo ? "stop" : "activity"}
              size={15}
            />
            {mswAtivo ? "Parar MSW" : "Ativar MSW no navegador"}
          </button>
          <a
            href="/redoc-api.html"
            target="_blank"
            rel="noreferrer"
            className="kubb-btn"
          >
            <Icon
              name="eye"
              size={15}
            />
            Redoc HTML
          </a>
        </div>
      </div>

      {msgMsw && (
        <span className={`kubb-badge ${mswAtivo ? "" : "kubb-badge--pendente"}`}>{msgMsw}</span>
      )}

      <div
        className="kubb-filtros"
        role="tablist"
        aria-label="Visões do Playground Final"
      >
        <button
          type="button"
          role="tab"
          aria-selected={visao === "endpoints"}
          className={`kubb-btn ${visao === "endpoints" ? "kubb-btn--primario" : ""}`}
          onClick={() => setVisao("endpoints")}
        >
          Endpoints ({INVENTARIO_ENDPOINTS.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={visao === "schemas"}
          className={`kubb-btn ${visao === "schemas" ? "kubb-btn--primario" : ""}`}
          onClick={() => setVisao("schemas")}
        >
          Schemas ({INVENTARIO_SCHEMAS.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={visao === "libs"}
          className={`kubb-btn ${visao === "libs" ? "kubb-btn--primario" : ""}`}
          onClick={() => setVisao("libs")}
        >
          12 Libs em Ação ({LIBS_KUBB.length})
        </button>
      </div>

      {visao === "endpoints" && (
        <div className="kubb-split">
          <aside
            className="kubb-card kubb-lista-lateral"
            aria-label="Inventário de Endpoints"
          >
            <input
              type="search"
              className="kubb-input"
              placeholder="Buscar rota ou resumo..."
              value={buscaEndpoint}
              onChange={(evento) => setBuscaEndpoint(evento.target.value)}
            />
            <div className="kubb-acoes-linha">
              {(["todos", ...DOMINIOS_ENDPOINT] as const).map((dom) => (
                <button
                  key={dom}
                  type="button"
                  className={`kubb-btn ${filtroDominio === dom ? "kubb-btn--primario" : ""}`}
                  onClick={() => setFiltroDominio(dom)}
                >
                  {dom === "todos"
                    ? `Todos (${INVENTARIO_ENDPOINTS.length})`
                    : `${dom} (${CONTAGEM_POR_DOMINIO[dom]})`}
                </button>
              ))}
            </div>

            <div
              className="kubb-lista-scroll"
              style={{ maxHeight: 540 }}
            >
              {endpointsFiltrados.map((ep) => (
                <button
                  key={ep.id}
                  type="button"
                  className={`kubb-item-btn ${ep.id === endpointAtual.id ? "kubb-item-btn--ativo" : ""}`}
                  onClick={() => {
                    setEndpointId(ep.id)
                    setResultadoAtual(null)
                    setResultadosBateriaEndpoint([])
                  }}
                >
                  <span className="kubb-item-btn-topo">
                    <span
                      className={`kubb-metodo ${ep.metodo === "POST" ? "kubb-metodo--post" : ""}`}
                    >
                      {ep.metodo}
                    </span>
                    <code>{ep.caminho}</code>
                  </span>
                  <small>{ep.resumo}</small>
                </button>
              ))}
            </div>
          </aside>

          <section
            className="kubb-card"
            aria-label="Detalhes e execução do endpoint"
          >
            <div className="kubb-card-topo">
              <div>
                <h2>
                  {endpointAtual.metodo} {endpointAtual.caminho}
                </h2>
                <span className="kubb-versao">
                  {endpointAtual.resumo} · Domínio {endpointAtual.dominio}
                </span>
              </div>
              <span className="kubb-badge">{endpointAtual.id}</span>
            </div>

            <div className="kubb-chips-exports">
              <code>TS: {endpointAtual.exports.ts}</code>
              <code>Fetch: {endpointAtual.exports.fetch}</code>
              <code>Ky: {endpointAtual.exports.ky}</code>
              <code>Query: {endpointAtual.exports.reactQuery}</code>
              <code>MSW: {endpointAtual.exports.msw}</code>
              <code>MCP: {endpointAtual.exports.mcp}</code>
            </div>

            {endpointAtual.parametros.length > 0 ? (
              <div className="kubb-form-grid">
                {endpointAtual.parametros.map((param) => (
                  <label
                    key={`${endpointAtual.id}-${param.nome}`}
                    className="kubb-campo"
                  >
                    <span>
                      {param.nome} ({param.local}
                      {param.obrigatorio ? ", obrigatório" : ""})
                    </span>
                    {param.tipo === "file" ? (
                      <input
                        type="file"
                        accept=".wav,audio/wav"
                        className="kubb-input"
                        onChange={(evento) => {
                          setArquivoWav(evento.target.files?.[0] ?? null)
                        }}
                      />
                    ) : param.tipo === "json" ? (
                      <textarea
                        aria-label={`Parâmetro ${param.nome}`}
                        className="kubb-textarea"
                        style={{ minHeight: 110 }}
                        value={valoresAtuais[param.nome] ?? ""}
                        onChange={(evento) =>
                          atualizarCampoParametro(param.nome, evento.target.value)
                        }
                      />
                    ) : param.tipo === "boolean" ? (
                      <select
                        aria-label={`Parâmetro ${param.nome}`}
                        className="kubb-select"
                        value={valoresAtuais[param.nome] ?? ""}
                        onChange={(evento) =>
                          atualizarCampoParametro(param.nome, evento.target.value)
                        }
                      >
                        <option value="">(omitir)</option>
                        <option value="true">true</option>
                        <option value="false">false</option>
                      </select>
                    ) : (
                      <input
                        aria-label={`Parâmetro ${param.nome}`}
                        type={param.tipo === "number" ? "number" : "text"}
                        className="kubb-input"
                        value={valoresAtuais[param.nome] ?? ""}
                        onChange={(evento) =>
                          atualizarCampoParametro(param.nome, evento.target.value)
                        }
                      />
                    )}
                  </label>
                ))}
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--tinta-2, #525d54)" }}>
                Este endpoint não requer parâmetros de path, query ou body.
              </p>
            )}

            <div className="kubb-acoes-linha">
              <button
                type="button"
                className="kubb-btn kubb-btn--primario"
                disabled={executandoEndpoint}
                onClick={() => void rodarTodasAsLibsNoEndpoint()}
              >
                <Icon
                  name="spark"
                  size={15}
                />
                Rodar todas as libs neste endpoint
              </button>
              <button
                type="button"
                className="kubb-btn"
                disabled={executandoEndpoint}
                onClick={() =>
                  void rodarAcaoEndpoint(() =>
                    executarViaFetch(endpointAtual, valoresAtuais, { baseURL, modo, arquivoWav }),
                  )
                }
              >
                Chamar com Fetch + Zod
              </button>
              <button
                type="button"
                className="kubb-btn"
                disabled={executandoEndpoint}
                onClick={() =>
                  void rodarAcaoEndpoint(() =>
                    executarViaKy(endpointAtual, valoresAtuais, { baseURL, modo, arquivoWav }),
                  )
                }
              >
                Chamar com Ky + Valibot
              </button>
              <button
                type="button"
                className="kubb-btn"
                disabled={executandoEndpoint}
                onClick={() =>
                  void rodarAcaoEndpoint(() =>
                    executarViaReactQuery(endpointAtual, valoresAtuais, queryClient, {
                      baseURL,
                      modo,
                      arquivoWav,
                    }),
                  )
                }
              >
                Executar TanStack Query
              </button>
              <button
                type="button"
                className="kubb-btn"
                disabled={executandoEndpoint}
                onClick={() => void rodarAcaoEndpoint(() => executarViaMsw(endpointAtual))}
              >
                Gerar Response MSW (200)
              </button>
              <button
                type="button"
                className="kubb-btn"
                disabled={executandoEndpoint}
                onClick={() =>
                  void rodarAcaoEndpoint(() =>
                    executarViaMcp(endpointAtual, valoresAtuais, { baseURL, modo, arquivoWav }),
                  )
                }
              >
                Executar Tool MCP
              </button>
              <button
                type="button"
                className="kubb-btn"
                disabled={executandoEndpoint}
                onClick={() => void rodarAcaoEndpoint(() => validarRespostaEndpoint(endpointAtual))}
              >
                Validar Mock (Zod + Valibot)
              </button>
            </div>

            {resultadoAtual && (
              <article
                className="kubb-card kubb-resposta-card"
                aria-label="Resposta atual"
              >
                <div className="kubb-card-topo">
                  <div className="kubb-acoes-linha">
                    <span className={`kubb-badge ${resultadoAtual.ok ? "" : "kubb-badge--erro"}`}>
                      {resultadoAtual.lib} · {resultadoAtual.resumo} ({resultadoAtual.duracaoMs}ms)
                    </span>
                    {resultadoAtual.meta && (
                      <span className="kubb-versao">{resultadoAtual.meta}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="kubb-btn"
                    aria-expanded={respostaAtualAberta}
                    onClick={() => setRespostaAtualAberta((aberta) => !aberta)}
                  >
                    {respostaAtualAberta ? "Recolher" : "Expandir"}
                  </button>
                </div>
                {respostaAtualAberta && <pre className="kubb-pre">{resultadoAtual.corpo}</pre>}
              </article>
            )}

            {resultadosBateriaEndpoint.length > 0 && (
              <div className="kubb-tabela-bateria">
                <strong>Comparativo das libs em {endpointAtual.caminho}</strong>
                {resultadosBateriaEndpoint.map((item) => (
                  <div
                    key={item.lib}
                    className="kubb-item-spec"
                  >
                    <span>
                      <strong>{item.lib}</strong> — {item.resumo}
                    </span>
                    <span className={`kubb-badge ${item.ok ? "" : "kubb-badge--erro"}`}>
                      {item.ok ? "OK" : "Falha"} · {item.duracaoMs}ms
                    </span>
                  </div>
                ))}
              </div>
            )}

            {historico.length > 0 && (
              <div
                className="kubb-tabela-bateria"
                aria-label="Histórico de respostas"
              >
                <div className="kubb-historico-cabecalho">
                  <strong>Histórico de respostas ({historico.length})</strong>
                  <div className="kubb-acoes-linha">
                    <button
                      type="button"
                      className="kubb-btn"
                      onClick={() => alternarTodosHistorico(true)}
                    >
                      Expandir todas
                    </button>
                    <button
                      type="button"
                      className="kubb-btn"
                      onClick={() => alternarTodosHistorico(false)}
                    >
                      Recolher todas
                    </button>
                    <button
                      type="button"
                      className="kubb-btn"
                      onClick={limparHistorico}
                    >
                      <Icon
                        name="trash"
                        size={14}
                      />
                      Limpar lista
                    </button>
                  </div>
                </div>

                <div className="kubb-historico-lista">
                  {historico.map((h) => (
                    <article
                      key={h.id}
                      className="kubb-card kubb-resposta-card"
                    >
                      <div className="kubb-card-topo">
                        <div>
                          <div className="kubb-acoes-linha">
                            <span className="kubb-versao">{h.horario}</span>
                            <strong>{h.lib}</strong>
                            <code>{h.endpoint}</code>
                          </div>
                          <span className={`kubb-badge ${h.ok ? "" : "kubb-badge--erro"}`}>
                            {h.resumo} ({h.duracaoMs}ms)
                          </span>
                        </div>
                        <div className="kubb-acoes-linha">
                          <button
                            type="button"
                            className="kubb-btn"
                            aria-expanded={h.expandido}
                            onClick={() => alternarItemHistorico(h.id)}
                          >
                            {h.expandido ? "Recolher" : "Expandir"}
                          </button>
                          <button
                            type="button"
                            className="kubb-btn"
                            aria-label={`Excluir resposta de ${h.lib} em ${h.endpoint}`}
                            onClick={() => excluirItemHistorico(h.id)}
                          >
                            <Icon
                              name="trash"
                              size={14}
                            />
                            Excluir
                          </button>
                        </div>
                      </div>

                      {h.expandido && (
                        <>
                          {h.meta && <span className="kubb-versao">{h.meta}</span>}
                          <pre className="kubb-pre">{h.corpo}</pre>
                        </>
                      )}
                    </article>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {visao === "schemas" && (
        <div className="kubb-split">
          <aside
            className="kubb-card kubb-lista-lateral"
            aria-label="Inventário de Schemas"
          >
            <input
              type="search"
              className="kubb-input"
              placeholder="Buscar schema..."
              value={buscaSchema}
              onChange={(evento) => setBuscaSchema(evento.target.value)}
            />
            <div
              className="kubb-lista-scroll"
              style={{ maxHeight: 540 }}
            >
              {schemasFiltrados.map((item) => (
                <button
                  key={item.nome}
                  type="button"
                  className={`kubb-item-btn ${item.nome === schemaAtual.nome ? "kubb-item-btn--ativo" : ""}`}
                  onClick={() => selecionarSchema(item)}
                >
                  <span className="kubb-item-btn-topo">
                    <strong>{item.nome}</strong>
                  </span>
                  <small>TS · Faker · Zod · Valibot{item.temValidonce ? " · Validonce" : ""}</small>
                </button>
              ))}
            </div>
          </aside>

          <section
            className="kubb-card"
            aria-label="Detalhes e validação do schema"
          >
            <div className="kubb-card-topo">
              <div>
                <h2>{schemaAtual.nome}</h2>
                <span className="kubb-versao">
                  {schemaAtual.chaveFaker} · {schemaAtual.chaveZod}
                </span>
              </div>
              <span className="kubb-badge">
                {schemaAtual.temValidonce
                  ? "Zod + Valibot + Validonce"
                  : schemaAtual.isBinary
                    ? "Binário (Blob)"
                    : "Zod + Valibot"}
              </span>
            </div>

            <div className="kubb-acoes-linha">
              <button
                type="button"
                className="kubb-btn"
                onClick={gerarNovoMockSchema}
              >
                <Icon
                  name="refresh"
                  size={15}
                />
                Gerar Mock Faker
              </button>
              <button
                type="button"
                className="kubb-btn kubb-btn--primario"
                onClick={() => validarSchemaCom("ambos")}
              >
                <Icon
                  name="check"
                  size={15}
                />
                Comparar Zod vs Valibot
              </button>
              <button
                type="button"
                className="kubb-btn"
                onClick={() => validarSchemaCom("zod")}
              >
                Validar Zod v4
              </button>
              <button
                type="button"
                className="kubb-btn"
                onClick={() => validarSchemaCom("valibot")}
              >
                Validar Valibot
              </button>
              {schemaAtual.temValidonce && (
                <>
                  <button
                    type="button"
                    className="kubb-btn"
                    onClick={() => testarValidonceNoSchema(true)}
                  >
                    Validonce (inicio ≤ fim)
                  </button>
                  <button
                    type="button"
                    className="kubb-btn"
                    onClick={() => testarValidonceNoSchema(false)}
                  >
                    Validonce (inicio &gt; fim)
                  </button>
                </>
              )}
            </div>

            <label className="kubb-campo">
              <span>Payload do schema (JSON editável)</span>
              <textarea
                aria-label="Payload JSON do schema selecionado"
                className="kubb-textarea"
                value={jsonSchemaTexto}
                onChange={(evento) => setJsonSchemaTexto(evento.target.value)}
              />
            </label>

            {validacaoSchema && (
              <div>
                <span className={`kubb-badge ${validacaoSchema.ok ? "" : "kubb-badge--erro"}`}>
                  {validacaoSchema.mensagem}
                </span>
                {validacaoSchema.detalhes && (
                  <pre
                    className="kubb-pre"
                    style={{ marginTop: 8 }}
                  >
                    {validacaoSchema.detalhes}
                  </pre>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {visao === "libs" && (
        <div
          className="kubb-grid"
          aria-label="12 Libs Kubb em Ação"
        >
          {LIBS_KUBB.map((lib) => {
            const resultado = resultadosPorLib[lib.nome]
            const rodando = executandoLib === lib.nome
            return (
              <article
                key={lib.nome}
                className="kubb-card kubb-card--ativa"
              >
                <div className="kubb-card-topo">
                  <div>
                    <h2>{lib.nome}</h2>
                    <span className="kubb-versao">
                      v{lib.versao} · Etapa {lib.etapa} · {lib.contagemExportacoes} itens
                    </span>
                  </div>
                  <span className="kubb-badge">Ativa</span>
                </div>

                <dl className="kubb-detalhes">
                  <div>
                    <dt>Função</dt>
                    <dd>{lib.papel}</dd>
                  </div>
                  <div>
                    <dt>Reconhecido / Saída</dt>
                    <dd>
                      {lib.reconhecido} · <code>{lib.pastaSaida}</code>
                    </dd>
                  </div>
                  <div>
                    <dt>Peer dependency</dt>
                    <dd>{lib.peerDependency}</dd>
                  </div>
                </dl>

                <div className="kubb-acoes-linha">
                  {lib.nome === "kubb" && (
                    <button
                      type="button"
                      className="kubb-btn kubb-btn--primario"
                      onClick={() => setVisao("endpoints")}
                    >
                      Explorar 5 alvos ({SPEC_INFO.arquivosGerados} arquivos)
                    </button>
                  )}
                  {lib.nome === "@kubb/plugin-ts" && (
                    <button
                      type="button"
                      className="kubb-btn kubb-btn--primario"
                      onClick={() => setVisao("schemas")}
                    >
                      Inspecionar {INVENTARIO_SCHEMAS.length} DTOs + {INVENTARIO_ENDPOINTS.length}{" "}
                      rotas
                    </button>
                  )}
                  {lib.nome === "@kubb/plugin-zod" && (
                    <button
                      type="button"
                      className="kubb-btn kubb-btn--primario"
                      disabled={rodando}
                      onClick={() => void executarBateriaLib(lib.nome, testarTodosSchemasZod)}
                    >
                      Testar todos os {INVENTARIO_SCHEMAS.length} schemas no Zod v4
                    </button>
                  )}
                  {lib.nome === "@kubb/plugin-faker" && (
                    <button
                      type="button"
                      className="kubb-btn kubb-btn--primario"
                      onClick={gerarAmostraFaker27}
                    >
                      Gerar amostra dos {INVENTARIO_SCHEMAS.length} mocks Faker
                    </button>
                  )}
                  {lib.nome === "@kubb/plugin-fetch" && (
                    <button
                      type="button"
                      className="kubb-btn kubb-btn--primario"
                      disabled={rodando}
                      onClick={() =>
                        void executarBateriaLib(lib.nome, () => testarTodosEndpointsFetch(baseURL))
                      }
                    >
                      Testar todos os {INVENTARIO_ENDPOINTS.length} endpoints no Fetch
                    </button>
                  )}
                  {lib.nome === "@kubb/plugin-react-query" && (
                    <button
                      type="button"
                      className="kubb-btn kubb-btn--primario"
                      disabled={rodando}
                      onClick={() =>
                        void executarBateriaLib(lib.nome, () =>
                          testarTodosEndpointsReactQuery(queryClient, baseURL),
                        )
                      }
                    >
                      Testar todos os {INVENTARIO_ENDPOINTS.length} hooks no QueryClient
                    </button>
                  )}
                  {lib.nome === "@kubb/plugin-msw" && (
                    <>
                      <button
                        type="button"
                        className="kubb-btn kubb-btn--primario"
                        disabled={rodando}
                        onClick={() => void executarBateriaLib(lib.nome, testarTodosEndpointsMsw)}
                      >
                        Testar todos os {INVENTARIO_ENDPOINTS.length} handlers MSW
                      </button>
                      <button
                        type="button"
                        className="kubb-btn"
                        onClick={() => void alternarMswNavegador()}
                      >
                        {mswAtivo ? "Parar MSW" : "Ativar MSW"}
                      </button>
                    </>
                  )}
                  {lib.nome === "@kubb/plugin-ky" && (
                    <button
                      type="button"
                      className="kubb-btn kubb-btn--primario"
                      disabled={rodando}
                      onClick={() =>
                        void executarBateriaLib(lib.nome, () => testarTodosEndpointsKy(baseURL))
                      }
                    >
                      Testar todos os {INVENTARIO_ENDPOINTS.length} endpoints no Ky
                    </button>
                  )}
                  {lib.nome === "@kubb/plugin-valibot" && (
                    <button
                      type="button"
                      className="kubb-btn kubb-btn--primario"
                      disabled={rodando}
                      onClick={() => void executarBateriaLib(lib.nome, testarTodosSchemasValibot)}
                    >
                      Testar todos os {INVENTARIO_SCHEMAS.length} schemas no Valibot
                    </button>
                  )}
                  {lib.nome === "kubb-plugin-validonce" && (
                    <button
                      type="button"
                      className="kubb-btn kubb-btn--primario"
                      onClick={testarValidonceNaMatriz}
                    >
                      Testar regra x-validonce (válida + inválida)
                    </button>
                  )}
                  {lib.nome === "@kubb/plugin-redoc" && (
                    <>
                      <a
                        href="/redoc-api.html"
                        target="_blank"
                        rel="noreferrer"
                        className="kubb-btn kubb-btn--primario"
                      >
                        Abrir /redoc-api.html
                      </a>
                      <button
                        type="button"
                        className="kubb-btn"
                        onClick={() => setMostrarPreviaRedoc((v) => !v)}
                      >
                        {mostrarPreviaRedoc ? "Ocultar prévia" : "Prévia inline"}
                      </button>
                    </>
                  )}
                  {lib.nome === "@kubb/plugin-mcp" && (
                    <button
                      type="button"
                      className="kubb-btn kubb-btn--primario"
                      disabled={rodando}
                      onClick={() =>
                        void executarBateriaLib(lib.nome, () => testarTodosEndpointsMcp(baseURL))
                      }
                    >
                      Testar todos os {INVENTARIO_ENDPOINTS.length} handlers MCP
                    </button>
                  )}
                </div>

                {resultado && (
                  <span
                    className={`kubb-badge ${resultado.falhas === 0 ? "" : "kubb-badge--erro"}`}
                  >
                    {resultado.aprovados}/{resultado.total} aprovados ({resultado.duracaoMs}ms)
                  </span>
                )}
                {lib.nome === "@kubb/plugin-faker" && amostraFakerResumo && (
                  <span className="kubb-badge">{amostraFakerResumo}</span>
                )}
                {lib.nome === "kubb-plugin-validonce" && resumoValidonceLib && (
                  <span className="kubb-badge">{resumoValidonceLib}</span>
                )}
                {lib.nome === "@kubb/plugin-redoc" && mostrarPreviaRedoc && (
                  <iframe
                    title="Prévia Redoc na Matriz"
                    src="/redoc-api.html"
                    style={{
                      width: "100%",
                      height: 240,
                      border: "1px solid var(--borda, rgba(27,34,28,0.14))",
                      borderRadius: 10,
                      background: "#ffffff",
                    }}
                  />
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}

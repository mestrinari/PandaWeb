import { Suspense, lazy, useMemo, useState } from "react"

import type { ServerContext } from "@modelcontextprotocol/server"
import * as v from "valibot"

import { createKy } from "../../api/kubb-ky/.kubb/client"
import { getApiHarmoniaV1Status as getApiHarmoniaV1StatusKy } from "../../api/kubb-ky/clients/getApiHarmoniaV1Status"
import { statusHarmoniaSchema as valibotStatusHarmoniaSchema } from "../../api/kubb-ky/valibot/statusHarmoniaSchema"
import {
  defaultTransport as defaultMcpTransport,
  client as mcpClient,
} from "../../api/kubb-mcp/.kubb/client"
import { getApiHarmoniaV1StatusHandler as getApiHarmoniaV1StatusMcpHandler } from "../../api/kubb-mcp/mcp/getApiHarmoniaV1Status"
import { notaTranscritaSchema as validonceNotaTranscritaSchema } from "../../api/kubb-validonce/validonce.gen"
import { createFetch } from "../../api/kubb/.kubb/client"
import { getApiHarmoniaV1Status } from "../../api/kubb/clients/getApiHarmoniaV1Status"
import * as kubbHooks from "../../api/kubb/hooks"
import {
  getApiHarmoniaV1StatusQueryKey,
  useGetApiHarmoniaV1Status,
} from "../../api/kubb/hooks/useGetApiHarmoniaV1Status"
import { createResultadoAnalise } from "../../api/kubb/mocks/createResultadoAnalise"
import { createResumoReferenciaHarmonica } from "../../api/kubb/mocks/createResumoReferenciaHarmonica"
import { createStatusHarmonia } from "../../api/kubb/mocks/createStatusHarmonia"
import { getApiHarmoniaV1StatusHandlerResponse200 } from "../../api/kubb/msw/getApiHarmoniaV1StatusHandler"
import { handlers as mswHandlers } from "../../api/kubb/msw/handlers"
import { resultadoAnaliseSchema } from "../../api/kubb/zod/resultadoAnaliseSchema"
import { statusHarmoniaSchema } from "../../api/kubb/zod/statusHarmoniaSchema"
import { type Aba, Abas, Icon, useFocoDoModulo } from "../../compartilhado/ui"
import {
  ENDPOINTS_RECONHECIDOS,
  LIBS_KUBB,
  MAPA_DUPLICIDADE_KUBB,
  SCHEMAS_RECONHECIDOS,
  SPEC_INFO,
} from "./catalogo-kubb"
import "./kubb.css"
import { iniciarMswNavegador, pararMswNavegador } from "./msw-browser"
import { NOMES_SCHEMAS_OPENAPI, ROTAS_OPENAPI } from "./rotas-openapi"

const PlaygroundFinal = lazy(() => import("./PlaygroundFinal"))

const ABAS_KUBB: readonly Aba[] = [
  {
    nome: "Playground Final",
    icon: "lab",
    meta: `${ROTAS_OPENAPI.length} rotas · ${NOMES_SCHEMAS_OPENAPI.length} schemas · 12 libs`,
  },
  { nome: "Status das Libs", icon: "layers", meta: `${LIBS_KUBB.length} libs` },
  { nome: "Playground Etapa 1", icon: "lab", meta: "TS · Faker · Zod · Fetch" },
  { nome: "Playground Etapa 2", icon: "activity", meta: "React Query · MSW" },
  { nome: "Playground Etapa 3", icon: "spark", meta: "Ky · Valibot · Validonce" },
  { nome: "Playground Etapa 4", icon: "xml", meta: "Redoc · MCP" },
  { nome: "Plano em Etapas", icon: "list", meta: "4 etapas" },
]

type FiltroLibs = "todas" | "ativas" | "aguardando" | "unicas" | "complementares" | "duplicadas"
type ModeloPlayground = "StatusHarmonia" | "ResultadoAnalise"

interface ResultadoValidacao {
  ok: boolean
  mensagem: string
  detalhes?: string
}

interface ResultadoFetch {
  modo: "simulado" | "real"
  ok: boolean
  statusTexto: string
  corpo: string
}

const ETAPAS_PLANO = [
  {
    etapa: 1,
    titulo: "Etapa 1 — Essenciais + Zod + Faker + Fetch",
    status: "Aplicada",
    libs: [
      "kubb",
      "@kubb/plugin-ts",
      "@kubb/plugin-zod",
      "@kubb/plugin-faker",
      "@kubb/plugin-fetch",
    ],
    resumo:
      "Geração ativa de tipos, schemas Zod v4, mocks determinísticos (seed 42) e clients HTTP em src/api/kubb/.",
    criterios: [
      "npm run kubb:generate lê v1.json (OpenAPI 3.1.1) e gera 161 arquivos.",
      "tsc --noEmit e vite build passam sem erros.",
      "Playground permite validar Faker -> Zod e simular/chamar o client fetch.",
    ],
  },
  {
    etapa: 2,
    titulo: "Etapa 2 — React Query + MSW",
    status: "Aplicada",
    libs: ["@kubb/plugin-react-query", "@kubb/plugin-msw"],
    resumo:
      "Hooks useQuery/useMutation integrados ao QueryClientProvider e handlers MSW para interceptar requisições.",
    criterios: [
      "msw@^3.0.0 instalado e Service Worker inicializado em public/mockServiceWorker.js.",
      "pluginReactQuery e pluginMsw configurados em kubb.config.ts.",
      "Playground Etapa 2 executando useGetApiHarmoniaV1Status e handlers MSW.",
    ],
  },
  {
    etapa: 3,
    titulo: "Etapa 3 — Ky + Valibot + Validonce",
    status: "Aplicada",
    libs: ["@kubb/plugin-ky", "@kubb/plugin-valibot", "kubb-plugin-validonce"],
    resumo:
      "Alvo paralelo kubb-ky (Ky + Valibot) e alvo demonstrativo kubb-validonce com regras cross-field x-validonce.",
    criterios: [
      "ky@2.3.0, valibot@1.6.0 e validonce@0.7.0 instalados.",
      "Alvo kubb-ky gerando 112 arquivos e alvo kubb-validonce gerando 5 arquivos.",
      "Playground Etapa 3 comparando Ky + Valibot vs Fetch + Zod e testando regra cross-field.",
    ],
  },
  {
    etapa: 4,
    titulo: "Etapa 4 — Redoc + MCP",
    status: "Aplicada",
    libs: ["@kubb/plugin-redoc", "@kubb/plugin-mcp"],
    resumo: `Documentação HTML estática Redoc em public/redoc-api.html e ${ROTAS_OPENAPI.length} ferramentas MCP + servidor stdio gerados em src/api/kubb-mcp/.`,
    criterios: [
      "@modelcontextprotocol/server@2.6.0 instalado e alvo kubb-mcp compilando sem erros.",
      "Documentação Redoc servida em /redoc-api.html e embutida no Playground Etapa 4.",
      "Handler MCP validado com contrato CallToolResult.",
    ],
  },
] as const

function gerarMockDeterministico(modelo: ModeloPlayground): string {
  if (modelo === "StatusHarmonia") {
    const mock = createStatusHarmonia({
      referencia: createResumoReferenciaHarmonica({ versao: 1 }),
    })
    return JSON.stringify(mock, null, 2)
  }
  const mock = createResultadoAnalise({
    referencia: createResumoReferenciaHarmonica({ versao: 1 }),
  })
  return JSON.stringify(mock, null, 2)
}

function PlaygroundEtapa2({
  baseURL,
  onChangeBaseURL,
}: {
  baseURL: string
  onChangeBaseURL: (url: string) => void
}) {
  const [modoRede, setModoRede] = useState<"simulado" | "rede">("simulado")
  const [filtroHandlers, setFiltroHandlers] = useState("")
  const [respostaMswPreview, setRespostaMswPreview] = useState<{
    status: number
    contentType: string
    corpo: string
  } | null>(null)
  const [mswAtivo, setMswAtivo] = useState(false)
  const [statusMswMsg, setStatusMswMsg] = useState<string | null>(null)

  const queryClientFetch = useMemo(() => {
    if (modoRede === "rede") {
      return createFetch({ baseURL })
    }
    return createFetch({
      baseURL,
      transport: async (req) => {
        const payload = createStatusHarmonia({
          referencia: createResumoReferenciaHarmonica({ versao: 1 }),
        })
        const webResponse = getApiHarmoniaV1StatusHandlerResponse200(payload)
        return {
          webResponse,
          request: new Request(req.url, { method: req.method }),
          response: webResponse,
        }
      },
    })
  }, [baseURL, modoRede])

  const queryStatus = useGetApiHarmoniaV1Status({
    query: { enabled: false },
    client: { client: queryClientFetch },
  })

  const queryKeyTexto = JSON.stringify(getApiHarmoniaV1StatusQueryKey())
  const totalExportsHooks = Object.keys(kubbHooks).length

  const handlersFiltrados = useMemo(() => {
    const termo = filtroHandlers.trim().toLowerCase()
    if (!termo) return mswHandlers
    return mswHandlers.filter((handler) => {
      const metodo = String(handler.info.method).toLowerCase()
      const caminho = String(handler.info.path).toLowerCase()
      return metodo.includes(termo) || caminho.includes(termo)
    })
  }, [filtroHandlers])

  async function gerarPreviewMsw() {
    const payload = createStatusHarmonia({
      referencia: createResumoReferenciaHarmonica({ versao: 1 }),
    })
    const resp = getApiHarmoniaV1StatusHandlerResponse200(payload)
    const corpo = await resp.text()
    setRespostaMswPreview({
      status: resp.status,
      contentType: resp.headers.get("Content-Type") ?? "application/json",
      corpo,
    })
  }

  async function alternarMswNavegador() {
    if (mswAtivo) {
      const res = pararMswNavegador()
      setMswAtivo(false)
      setStatusMswMsg(res.mensagem)
      return
    }
    const res = await iniciarMswNavegador(baseURL)
    setMswAtivo(res.ok)
    setStatusMswMsg(res.mensagem)
  }

  return (
    <div
      role="tabpanel"
      aria-label="Playground Etapa 2"
      className="kubb-playground"
    >
      <section className="kubb-card">
        <div className="kubb-card-topo">
          <div>
            <h2>1. Hook TanStack Query</h2>
            <span className="kubb-versao">@kubb/plugin-react-query</span>
          </div>
          <span className="kubb-badge">{totalExportsHooks} exports em hooks/</span>
        </div>

        <dl className="kubb-detalhes">
          <div>
            <dt>Hook e QueryKey gerados</dt>
            <dd>
              <code>useGetApiHarmoniaV1Status</code> · <code>{queryKeyTexto}</code>
            </dd>
          </div>
        </dl>

        <label className="kubb-campo">
          <span>Modo de transporte do hook</span>
          <select
            className="kubb-select"
            value={modoRede}
            onChange={(evento) => setModoRede(evento.target.value as "simulado" | "rede")}
          >
            <option value="simulado">Simulado (transport local com resposta MSW + Zod)</option>
            <option value="rede">Rede (fetch real — interceptável pelo MSW no navegador)</option>
          </select>
        </label>

        <label className="kubb-campo">
          <span>Base URL</span>
          <input
            type="url"
            className="kubb-input"
            value={baseURL}
            onChange={(evento) => onChangeBaseURL(evento.target.value)}
          />
        </label>

        <div className="kubb-acoes-linha">
          <button
            type="button"
            className="kubb-btn kubb-btn--primario"
            disabled={queryStatus.isFetching}
            onClick={() => {
              void queryStatus.refetch()
            }}
          >
            <Icon
              name="play"
              size={15}
            />
            Executar useQuery (refetch)
          </button>
        </div>

        <div className="kubb-acoes-linha">
          <span
            className={`kubb-badge ${
              queryStatus.isError
                ? "kubb-badge--erro"
                : queryStatus.isSuccess
                  ? ""
                  : "kubb-badge--pendente"
            }`}
          >
            status: {queryStatus.status} · fetchStatus: {queryStatus.fetchStatus}
          </span>
          {queryStatus.dataUpdatedAt > 0 && (
            <span className="kubb-versao">
              Atualizado às {new Date(queryStatus.dataUpdatedAt).toLocaleTimeString("pt-BR")}
            </span>
          )}
        </div>

        {queryStatus.isError && (
          <pre className="kubb-pre">
            {queryStatus.error instanceof Error
              ? queryStatus.error.message
              : String(queryStatus.error)}
          </pre>
        )}

        {queryStatus.data !== undefined && (
          <pre className="kubb-pre">{JSON.stringify(queryStatus.data, null, 2)}</pre>
        )}
      </section>

      <section className="kubb-card">
        <div className="kubb-card-topo">
          <div>
            <h2>2. Handlers MSW</h2>
            <span className="kubb-versao">@kubb/plugin-msw + msw@3.0.11</span>
          </div>
          <span className="kubb-badge">{mswHandlers.length} handlers gerados</span>
        </div>

        <div className="kubb-acoes-linha">
          <button
            type="button"
            className="kubb-btn kubb-btn--primario"
            onClick={() => {
              void gerarPreviewMsw()
            }}
          >
            <Icon
              name="refresh"
              size={15}
            />
            Gerar Response MSW (200)
          </button>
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
        </div>

        {statusMswMsg && (
          <span className={`kubb-badge ${mswAtivo ? "" : "kubb-badge--pendente"}`}>
            {statusMswMsg}
          </span>
        )}

        {respostaMswPreview && (
          <div>
            <span className="kubb-badge">
              HTTP {respostaMswPreview.status} · {respostaMswPreview.contentType}
            </span>
            <pre
              className="kubb-pre"
              style={{ marginTop: 8 }}
            >
              {respostaMswPreview.corpo}
            </pre>
          </div>
        )}

        <label className="kubb-campo">
          <span>Filtrar handlers MSW ({handlersFiltrados.length})</span>
          <input
            type="search"
            className="kubb-input"
            placeholder="Ex.: GET, /harmonia, /notas..."
            value={filtroHandlers}
            onChange={(evento) => setFiltroHandlers(evento.target.value)}
          />
        </label>

        <div
          className="kubb-lista-scroll"
          aria-label="Handlers MSW gerados"
        >
          {handlersFiltrados.map((handler, indice) => (
            <div
              key={`${String(handler.info.method)}-${String(handler.info.path)}-${indice}`}
              className="kubb-item-spec"
            >
              <span>
                <strong>{String(handler.info.method)}</strong>{" "}
                <code>{String(handler.info.path)}</code>
              </span>
              <span>MSW v3</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

function PlaygroundEtapa3({
  baseURL,
  onChangeBaseURL,
}: {
  baseURL: string
  onChangeBaseURL: (url: string) => void
}) {
  const [carregandoKy, setCarregandoKy] = useState(false)
  const [comparativoHttp, setComparativoHttp] = useState<{
    ok: boolean
    resumo: string
    corpo: string
  } | null>(null)

  const [jsonValibot, setJsonValibot] = useState(() =>
    JSON.stringify(
      createStatusHarmonia({
        referencia: createResumoReferenciaHarmonica({ versao: 1 }),
      }),
      null,
      2,
    ),
  )
  const [comparativoValidacao, setComparativoValidacao] = useState<{
    ok: boolean
    resumo: string
    detalhes: string
  } | null>(null)

  const [resultadoValidonce, setResultadoValidonce] = useState<{
    ok: boolean
    resumo: string
    detalhes: string
  } | null>(null)

  async function simularKyVsFetch() {
    setCarregandoKy(true)
    try {
      const payload = createStatusHarmonia({
        referencia: createResumoReferenciaHarmonica({ versao: 1 }),
      })

      const t0Ky = performance.now()
      const clienteKySimulado = createKy({
        baseURL,
        transport: async (req) => {
          const webResponse = new Response(JSON.stringify(payload), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          })
          return {
            webResponse,
            request: new Request(req.url, { method: req.method }),
            response: webResponse,
          }
        },
      })
      const respKy = await getApiHarmoniaV1StatusKy({ client: clienteKySimulado })
      const msKy = (performance.now() - t0Ky).toFixed(2)

      const t0Fetch = performance.now()
      const clienteFetchSimulado = createFetch({
        baseURL,
        transport: async (req) => {
          const webResponse = new Response(JSON.stringify(payload), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          })
          return {
            webResponse,
            request: new Request(req.url, { method: req.method }),
            response: webResponse,
          }
        },
      })
      const respFetch = await getApiHarmoniaV1Status({ client: clienteFetchSimulado })
      const msFetch = (performance.now() - t0Fetch).toFixed(2)

      setComparativoHttp({
        ok: true,
        resumo: `Ky + Valibot: ${msKy}ms (HTTP 200) · Fetch + Zod: ${msFetch}ms (HTTP 200)`,
        corpo: JSON.stringify({ kyValibot: respKy.data, fetchZod: respFetch.data }, null, 2),
      })
    } catch (erro) {
      setComparativoHttp({
        ok: false,
        resumo: "Erro na simulação Ky vs Fetch",
        corpo: erro instanceof Error ? erro.message : String(erro),
      })
    } finally {
      setCarregandoKy(false)
    }
  }

  async function testarKyReal() {
    setCarregandoKy(true)
    try {
      const clienteKyReal = createKy({ baseURL })
      const resp = await getApiHarmoniaV1StatusKy({ client: clienteKyReal })
      setComparativoHttp({
        ok: true,
        resumo: "HTTP 200 via Ky real + Valibot",
        corpo: JSON.stringify(resp.data, null, 2),
      })
    } catch (erro) {
      setComparativoHttp({
        ok: false,
        resumo: "Falha ao consultar backend real com Ky",
        corpo: erro instanceof Error ? erro.message : String(erro),
      })
    } finally {
      setCarregandoKy(false)
    }
  }

  function compararValibotVsZod() {
    let parsed: unknown
    try {
      parsed = JSON.parse(jsonValibot)
    } catch (erro) {
      setComparativoValidacao({
        ok: false,
        resumo: "JSON inválido",
        detalhes: erro instanceof Error ? erro.message : "Erro ao interpretar JSON.",
      })
      return
    }

    const t0Valibot = performance.now()
    const resValibot = v.safeParse(valibotStatusHarmoniaSchema, parsed)
    const msValibot = (performance.now() - t0Valibot).toFixed(3)

    const t0Zod = performance.now()
    const resZod = statusHarmoniaSchema.safeParse(parsed)
    const msZod = (performance.now() - t0Zod).toFixed(3)

    const ambosOk = resValibot.success && resZod.success
    setComparativoValidacao({
      ok: ambosOk,
      resumo: `Valibot: ${resValibot.success ? "Válido" : `Inválido (${resValibot.issues.length})`} (${msValibot}ms) · Zod v4: ${resZod.success ? "Válido" : `Inválido (${resZod.error.issues.length})`} (${msZod}ms)`,
      detalhes: JSON.stringify(
        {
          valibot: resValibot.success ? "OK" : resValibot.issues.map((i) => i.message),
          zod: resZod.success ? "OK" : resZod.error.issues.map((i) => i.message),
        },
        null,
        2,
      ),
    })
  }

  function testarValidonce(valido: boolean) {
    const exemplo = valido
      ? { notaOriginal: "C4", midi: 60, oitava: 4, inicio: 1.0, fim: 2.5 }
      : { notaOriginal: "C4", midi: 60, oitava: 4, inicio: 3.0, fim: 1.5 }

    const res = validonceNotaTranscritaSchema.safeParse(exemplo)
    if (res.success) {
      setResultadoValidonce({
        ok: true,
        resumo: "Válido segundo validonce.gen.ts (inicio <= fim)",
        detalhes: JSON.stringify(res.data, null, 2),
      })
      return
    }

    setResultadoValidonce({
      ok: false,
      resumo: `Rejeitado pela regra x-validonce (${res.error.issues.length} ocorrência)`,
      detalhes: res.error.issues
        .map((issue) => `${issue.path.join(".") || "(raiz)"}: ${issue.message}`)
        .join("\n"),
    })
  }

  return (
    <div
      role="tabpanel"
      aria-label="Playground Etapa 3"
      className="kubb-playground"
    >
      <section className="kubb-card">
        <div className="kubb-card-topo">
          <div>
            <h2>1. Client Ky + Valibot</h2>
            <span className="kubb-versao">@kubb/plugin-ky + ky@2.3.0</span>
          </div>
          <span className="kubb-badge">Alvo kubb-ky</span>
        </div>

        <label className="kubb-campo">
          <span>Base URL</span>
          <input
            type="url"
            className="kubb-input"
            value={baseURL}
            onChange={(evento) => onChangeBaseURL(evento.target.value)}
          />
        </label>

        <div className="kubb-acoes-linha">
          <button
            type="button"
            className="kubb-btn kubb-btn--primario"
            disabled={carregandoKy}
            onClick={() => void simularKyVsFetch()}
          >
            <Icon
              name="play"
              size={15}
            />
            Simular GET /status via Ky + Valibot
          </button>
          <button
            type="button"
            className="kubb-btn"
            disabled={carregandoKy}
            onClick={() => void testarKyReal()}
          >
            <Icon
              name="send"
              size={15}
            />
            Testar GET /status real (Ky)
          </button>
        </div>

        {comparativoHttp && (
          <div>
            <span className={`kubb-badge ${comparativoHttp.ok ? "" : "kubb-badge--erro"}`}>
              {comparativoHttp.resumo}
            </span>
            <pre
              className="kubb-pre"
              style={{ marginTop: 8 }}
            >
              {comparativoHttp.corpo}
            </pre>
          </div>
        )}
      </section>

      <section className="kubb-card">
        <div className="kubb-card-topo">
          <div>
            <h2>2. Valibot vs Zod v4</h2>
            <span className="kubb-versao">@kubb/plugin-valibot + valibot@1.6.0</span>
          </div>
          <span className="kubb-badge">Comparativo runtime</span>
        </div>

        <div className="kubb-acoes-linha">
          <button
            type="button"
            className="kubb-btn kubb-btn--primario"
            onClick={compararValibotVsZod}
          >
            <Icon
              name="check"
              size={15}
            />
            Comparar Valibot vs Zod
          </button>
        </div>

        <label className="kubb-campo">
          <span>Payload StatusHarmonia (JSON)</span>
          <textarea
            aria-label="Payload JSON para comparativo Valibot vs Zod"
            className="kubb-textarea"
            value={jsonValibot}
            onChange={(evento) => setJsonValibot(evento.target.value)}
          />
        </label>

        {comparativoValidacao && (
          <div>
            <span className={`kubb-badge ${comparativoValidacao.ok ? "" : "kubb-badge--erro"}`}>
              {comparativoValidacao.resumo}
            </span>
            <pre
              className="kubb-pre"
              style={{ marginTop: 8 }}
            >
              {comparativoValidacao.detalhes}
            </pre>
          </div>
        )}
      </section>

      <section className="kubb-card">
        <div className="kubb-card-topo">
          <div>
            <h2>3. Validonce Cross-Field</h2>
            <span className="kubb-versao">kubb-plugin-validonce + validonce@0.7.0</span>
          </div>
          <span className="kubb-badge">x-validonce</span>
        </div>

        <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--tinta-2, #525d54)" }}>
          O contrato <code>v1.json</code> ainda possui 0 regras <code>x-validonce</code>. Este card
          usa o <code>validonce.gen.ts</code> gerado a partir de <code>v1.validonce-demo.json</code>{" "}
          com a regra <code>inicio &lt;= fim</code> em <code>NotaTranscrita</code>.
        </p>

        <div className="kubb-acoes-linha">
          <button
            type="button"
            className="kubb-btn kubb-btn--primario"
            onClick={() => testarValidonce(true)}
          >
            <Icon
              name="check"
              size={15}
            />
            Testar nota válida (inicio ≤ fim)
          </button>
          <button
            type="button"
            className="kubb-btn"
            onClick={() => testarValidonce(false)}
          >
            <Icon
              name="close"
              size={15}
            />
            Testar nota inválida (inicio &gt; fim)
          </button>
        </div>

        {resultadoValidonce && (
          <div>
            <span className={`kubb-badge ${resultadoValidonce.ok ? "" : "kubb-badge--erro"}`}>
              {resultadoValidonce.resumo}
            </span>
            <pre
              className="kubb-pre"
              style={{ marginTop: 8 }}
            >
              {resultadoValidonce.detalhes}
            </pre>
          </div>
        )}
      </section>
    </div>
  )
}

function PlaygroundEtapa4({ baseURL }: { baseURL: string }) {
  const [mostrarPreviaRedoc, setMostrarPreviaRedoc] = useState(false)
  const [filtroToolsMcp, setFiltroToolsMcp] = useState("")
  const [executandoMcp, setExecutandoMcp] = useState(false)
  const [resultadoMcp, setResultadoMcp] = useState<{
    ok: boolean
    resumo: string
    corpo: string
  } | null>(null)

  const toolsFiltradas = useMemo(() => {
    const termo = filtroToolsMcp.trim().toLowerCase()
    if (!termo) return ENDPOINTS_RECONHECIDOS
    return ENDPOINTS_RECONHECIDOS.filter(
      (ep) =>
        ep.caminho.toLowerCase().includes(termo) || ep.clientExport.toLowerCase().includes(termo),
    )
  }, [filtroToolsMcp])

  async function executarHandlerMcpStatus() {
    setExecutandoMcp(true)
    const payload = createStatusHarmonia({
      referencia: createResumoReferenciaHarmonica({ versao: 1 }),
    })
    const controller = new AbortController()
    try {
      mcpClient.setConfig({
        baseURL,
        transport: async (req) => {
          const webResponse = new Response(JSON.stringify(payload), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          })
          return {
            webResponse,
            request: new Request(req.url, { method: req.method }),
            response: webResponse,
          }
        },
      })
      const res = await getApiHarmoniaV1StatusMcpHandler({
        mcpReq: { signal: controller.signal },
      } as ServerContext)

      const primeiroBloco = res.content[0]
      setResultadoMcp({
        ok: true,
        resumo: `CallToolResult OK · content[0].type = "${primeiroBloco?.type ?? "text"}"`,
        corpo: JSON.stringify(res, null, 2),
      })
    } catch (erro) {
      setResultadoMcp({
        ok: false,
        resumo: "Erro ao executar handler MCP",
        corpo: erro instanceof Error ? erro.message : String(erro),
      })
    } finally {
      mcpClient.setConfig({
        baseURL,
        transport: defaultMcpTransport,
      })
      setExecutandoMcp(false)
    }
  }

  return (
    <div
      role="tabpanel"
      aria-label="Playground Etapa 4"
      className="kubb-playground"
    >
      <section className="kubb-card">
        <div className="kubb-card-topo">
          <div>
            <h2>1. Documentação Redoc</h2>
            <span className="kubb-versao">@kubb/plugin-redoc</span>
          </div>
          <span className="kubb-badge">public/redoc-api.html</span>
        </div>

        <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--tinta-2, #525d54)" }}>
          Referência HTML estática gerada a partir de <code>v1.json</code> e servida em{" "}
          <code>/redoc-api.html</code> (preservando <code>mockServiceWorker.js</code>).
        </p>

        <div className="kubb-acoes-linha">
          <a
            href="/redoc-api.html"
            target="_blank"
            rel="noreferrer"
            className="kubb-btn kubb-btn--primario"
          >
            <Icon
              name="eye"
              size={15}
            />
            Abrir Redoc em nova aba
          </a>
          <button
            type="button"
            className="kubb-btn"
            onClick={() => setMostrarPreviaRedoc((atual) => !atual)}
          >
            <Icon
              name="xml"
              size={15}
            />
            {mostrarPreviaRedoc ? "Ocultar prévia Redoc" : "Mostrar prévia Redoc"}
          </button>
        </div>

        {mostrarPreviaRedoc && (
          <iframe
            title="Documentação Redoc da API"
            src="/redoc-api.html"
            style={{
              width: "100%",
              height: 420,
              border: "1px solid var(--borda, rgba(27,34,28,0.14))",
              borderRadius: 12,
              background: "#ffffff",
            }}
          />
        )}
      </section>

      <section className="kubb-card">
        <div className="kubb-card-topo">
          <div>
            <h2>2. Ferramentas MCP</h2>
            <span className="kubb-versao">
              @kubb/plugin-mcp + @modelcontextprotocol/server@2.6.0
            </span>
          </div>
          <span className="kubb-badge">{ROTAS_OPENAPI.length} handlers · server.ts</span>
        </div>

        <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--tinta-2, #525d54)" }}>
          Artefatos gerados em <code>src/api/kubb-mcp/mcp/</code>: {ROTAS_OPENAPI.length} handlers
          tipados, <code>server.ts</code>, <code>start.ts</code> (stdio) e <code>.mcp.json</code>.
        </p>

        <div className="kubb-acoes-linha">
          <button
            type="button"
            className="kubb-btn kubb-btn--primario"
            disabled={executandoMcp}
            onClick={() => void executarHandlerMcpStatus()}
          >
            <Icon
              name="play"
              size={15}
            />
            Executar handler MCP (GET /status)
          </button>
        </div>

        {resultadoMcp && (
          <div>
            <span className={`kubb-badge ${resultadoMcp.ok ? "" : "kubb-badge--erro"}`}>
              {resultadoMcp.resumo}
            </span>
            <pre
              className="kubb-pre"
              style={{ marginTop: 8 }}
            >
              {resultadoMcp.corpo}
            </pre>
          </div>
        )}

        <label className="kubb-campo">
          <span>Ferramentas MCP geradas ({toolsFiltradas.length})</span>
          <input
            type="search"
            className="kubb-input"
            placeholder="Filtrar ferramentas MCP..."
            value={filtroToolsMcp}
            onChange={(evento) => setFiltroToolsMcp(evento.target.value)}
          />
        </label>

        <div
          className="kubb-lista-scroll"
          aria-label="Ferramentas MCP geradas"
        >
          {toolsFiltradas.map((ep) => (
            <div
              key={ep.clientExport}
              className="kubb-item-spec"
            >
              <span>
                <strong>{ep.metodo}</strong> <code>{ep.caminho}</code>
              </span>
              <code>{ep.clientExport}Handler</code>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

export default function KubbLab({ onClose }: { onClose: () => void }) {
  const focoRef = useFocoDoModulo()
  const [abaAtiva, setAbaAtiva] = useState<string>("Playground Final")
  const [filtroLibs, setFiltroLibs] = useState<FiltroLibs>("todas")
  const [buscaSpec, setBuscaSpec] = useState("")
  const [modelo, setModelo] = useState<ModeloPlayground>("StatusHarmonia")
  const [jsonTexto, setJsonTexto] = useState<string>(() =>
    gerarMockDeterministico("StatusHarmonia"),
  )
  const [validacao, setValidacao] = useState<ResultadoValidacao | null>(null)
  const [baseURL, setBaseURL] = useState("https://localhost:7174")
  const [carregandoFetch, setCarregandoFetch] = useState(false)
  const [resultadoFetch, setResultadoFetch] = useState<ResultadoFetch | null>(null)

  const libsVisiveis = useMemo(() => {
    if (filtroLibs === "ativas") return LIBS_KUBB.filter((lib) => lib.status === "ativa")
    if (filtroLibs === "aguardando") return LIBS_KUBB.filter((lib) => lib.status === "aguardando")
    if (filtroLibs === "unicas") return LIBS_KUBB.filter((lib) => lib.duplicidade === "unica")
    if (filtroLibs === "complementares") {
      return LIBS_KUBB.filter((lib) => lib.duplicidade === "complementar")
    }
    if (filtroLibs === "duplicadas") {
      return LIBS_KUBB.filter((lib) => lib.duplicidade === "duplicada")
    }
    return LIBS_KUBB
  }, [filtroLibs])

  const endpointsFiltrados = useMemo(() => {
    const termo = buscaSpec.trim().toLowerCase()
    if (!termo) return ENDPOINTS_RECONHECIDOS
    return ENDPOINTS_RECONHECIDOS.filter(
      (ep) =>
        ep.caminho.toLowerCase().includes(termo) ||
        ep.clientExport.toLowerCase().includes(termo) ||
        ep.dominio.toLowerCase().includes(termo),
    )
  }, [buscaSpec])

  const schemasFiltrados = useMemo(() => {
    const termo = buscaSpec.trim().toLowerCase()
    if (!termo) return SCHEMAS_RECONHECIDOS
    return SCHEMAS_RECONHECIDOS.filter((nome) => nome.toLowerCase().includes(termo))
  }, [buscaSpec])

  function trocarModelo(novoModelo: ModeloPlayground) {
    setModelo(novoModelo)
    setJsonTexto(gerarMockDeterministico(novoModelo))
    setValidacao(null)
  }

  function gerarNovoMock() {
    setJsonTexto(gerarMockDeterministico(modelo))
    setValidacao(null)
  }

  function validarComZod() {
    let parsed: unknown
    try {
      parsed = JSON.parse(jsonTexto)
    } catch (erro) {
      setValidacao({
        ok: false,
        mensagem: "JSON inválido",
        detalhes: erro instanceof Error ? erro.message : "Erro ao interpretar JSON.",
      })
      return
    }

    const schema = modelo === "StatusHarmonia" ? statusHarmoniaSchema : resultadoAnaliseSchema
    const resultado = schema.safeParse(parsed)
    if (resultado.success) {
      setValidacao({
        ok: true,
        mensagem: `Válido segundo ${modelo}Schema (Zod v4)`,
        detalhes: JSON.stringify(resultado.data, null, 2),
      })
      return
    }

    setValidacao({
      ok: false,
      mensagem: `Falha na validação Zod (${resultado.error.issues.length} ocorrência(s))`,
      detalhes: resultado.error.issues
        .map((issue) => `${issue.path.join(".") || "(raiz)"}: ${issue.message}`)
        .join("\n"),
    })
  }

  async function simularFetchLocal() {
    setCarregandoFetch(true)
    try {
      const payload = createStatusHarmonia({
        referencia: createResumoReferenciaHarmonica({ versao: 1 }),
      })
      const clienteSimulado = createFetch({
        baseURL,
        transport: async (req) => {
          const webResponse = new Response(JSON.stringify(payload), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          })
          return {
            webResponse,
            request: new Request(req.url, { method: req.method }),
            response: webResponse,
          }
        },
      })
      const resposta = await getApiHarmoniaV1Status({
        client: clienteSimulado,
      })

      setResultadoFetch({
        modo: "simulado",
        ok: true,
        statusTexto: "HTTP 200 (transport simulado + validação Zod)",
        corpo: JSON.stringify(resposta, null, 2),
      })
    } catch (erro) {
      setResultadoFetch({
        modo: "simulado",
        ok: false,
        statusTexto: "Erro na simulação",
        corpo: erro instanceof Error ? erro.message : String(erro),
      })
    } finally {
      setCarregandoFetch(false)
    }
  }

  async function testarFetchReal() {
    setCarregandoFetch(true)
    try {
      const clienteReal = createFetch({ baseURL })
      const resposta = await getApiHarmoniaV1Status({
        client: clienteReal,
      })
      setResultadoFetch({
        modo: "real",
        ok: true,
        statusTexto: "HTTP 200 (backend real + validação Zod)",
        corpo: JSON.stringify(resposta, null, 2),
      })
    } catch (erro) {
      setResultadoFetch({
        modo: "real",
        ok: false,
        statusTexto: "Falha ao consultar backend real",
        corpo: erro instanceof Error ? erro.message : String(erro),
      })
    } finally {
      setCarregandoFetch(false)
    }
  }

  return (
    <section
      ref={focoRef}
      className="kubb-shell"
      aria-label="Laboratório Kubb"
      tabIndex={-1}
    >
      <header className="kubb-topo">
        <div className="kubb-topo-titulo">
          <span
            className="kubb-icone-topo"
            aria-hidden
          >
            <Icon
              name="lab"
              size={22}
            />
          </span>
          <div>
            <h1>Laboratório Kubb</h1>
            <p>
              Contrato {SPEC_INFO.arquivo} (OpenAPI {SPEC_INFO.openApi}) · {SPEC_INFO.totalPaths}{" "}
              endpoints · {SPEC_INFO.totalSchemas} schemas · {SPEC_INFO.arquivosGerados} arquivos
              gerados
            </p>
          </div>
        </div>

        <div className="kubb-topo-acoes">
          <span className="kubb-badge">Etapas 1–4 ativas (12/12 libs)</span>
          <button
            type="button"
            className="kubb-btn"
            aria-label="Fechar Laboratório Kubb"
            onClick={onClose}
          >
            <Icon
              name="close"
              size={16}
            />
            Voltar ao início
          </button>
        </div>
      </header>

      <Abas
        id="kubb-abas"
        nome="Seções do Laboratório Kubb"
        classe="kubb-abas"
        ativa={abaAtiva}
        mudar={setAbaAtiva}
        itens={ABAS_KUBB}
      />

      {abaAtiva === "Playground Final" && (
        <Suspense fallback={<p role="status">Carregando Playground Final…</p>}>
          <PlaygroundFinal
            baseURL={baseURL}
            onChangeBaseURL={setBaseURL}
          />
        </Suspense>
      )}

      {abaAtiva === "Status das Libs" && (
        <div
          role="tabpanel"
          aria-label="Status das Libs"
        >
          <section
            className="kubb-card kubb-mapa-duplicidade"
            aria-label="Mapa de Duplicidade e Recomendações no Projeto"
            style={{ marginBottom: 14 }}
          >
            <div className="kubb-card-topo">
              <div>
                <h2>Mapa de Duplicidade e Recomendações no Projeto</h2>
                <span className="kubb-versao">
                  5 únicas · 3 complementares · 4 duplicadas em 2 pares para comparativo
                </span>
              </div>
              <span className="kubb-badge">Guia de adoção</span>
            </div>

            <div className="kubb-playground">
              {MAPA_DUPLICIDADE_KUBB.duplicadas.map((par) => (
                <div
                  key={par.categoria}
                  className="kubb-item-spec"
                  style={{ display: "grid", gap: 4 }}
                >
                  <span>
                    <strong>Duplicada — {par.categoria}:</strong> <code>{par.libs[0]}</code> vs{" "}
                    <code>{par.libs[1]}</code>
                  </span>
                  <span>{par.resumo}</span>
                  <small style={{ color: "var(--tinta-2, #525d54)" }}>
                    <strong>Onde comparar no app:</strong> {par.ondeComparar}
                  </small>
                </div>
              ))}
            </div>

            <dl className="kubb-detalhes">
              <div>
                <dt>Complementares (não concorrem — trabalham em camadas diferentes)</dt>
                <dd>{MAPA_DUPLICIDADE_KUBB.complementares.join(" · ")}</dd>
              </div>
              <div>
                <dt>Únicas (papel exclusivo no pipeline Kubb)</dt>
                <dd>{MAPA_DUPLICIDADE_KUBB.unicas.join(" · ")}</dd>
              </div>
            </dl>
          </section>

          <div
            className="kubb-filtros"
            style={{ marginBottom: 14 }}
          >
            <button
              type="button"
              className={`kubb-btn ${filtroLibs === "todas" ? "kubb-btn--primario" : ""}`}
              onClick={() => setFiltroLibs("todas")}
            >
              Todas ({LIBS_KUBB.length})
            </button>
            <button
              type="button"
              className={`kubb-btn ${filtroLibs === "ativas" ? "kubb-btn--primario" : ""}`}
              onClick={() => setFiltroLibs("ativas")}
            >
              Ativas nas Etapas 1–4 (12)
            </button>
            <button
              type="button"
              className={`kubb-btn ${filtroLibs === "aguardando" ? "kubb-btn--primario" : ""}`}
              onClick={() => setFiltroLibs("aguardando")}
            >
              Aguardando validação (0)
            </button>
            <button
              type="button"
              className={`kubb-btn ${filtroLibs === "unicas" ? "kubb-btn--primario" : ""}`}
              onClick={() => setFiltroLibs("unicas")}
            >
              Únicas (5)
            </button>
            <button
              type="button"
              className={`kubb-btn ${filtroLibs === "complementares" ? "kubb-btn--primario" : ""}`}
              onClick={() => setFiltroLibs("complementares")}
            >
              Complementares (3)
            </button>
            <button
              type="button"
              className={`kubb-btn ${filtroLibs === "duplicadas" ? "kubb-btn--primario" : ""}`}
              onClick={() => setFiltroLibs("duplicadas")}
            >
              Duplicadas / Comparativo (4)
            </button>
          </div>

          <div className="kubb-grid kubb-grid--status">
            {libsVisiveis.map((lib) => (
              <article
                key={lib.nome}
                className={`kubb-card ${lib.status === "ativa" ? "kubb-card--ativa" : ""}`}
              >
                <div className="kubb-card-topo">
                  <div>
                    <h2>{lib.nome}</h2>
                    <span className="kubb-versao">
                      v{lib.versao} · Etapa {lib.etapa}
                    </span>
                  </div>
                  <div
                    className="kubb-acoes-linha"
                    style={{ justifyContent: "flex-end" }}
                  >
                    <span
                      className={`kubb-badge ${
                        lib.duplicidade === "duplicada"
                          ? "kubb-badge--pendente"
                          : lib.duplicidade === "complementar"
                            ? "kubb-badge--info"
                            : ""
                      }`}
                    >
                      {lib.duplicidade === "unica"
                        ? "Única"
                        : lib.duplicidade === "complementar"
                          ? "Complementar"
                          : "Duplicada"}
                    </span>
                    <span
                      className={`kubb-badge ${
                        lib.status === "ativa" ? "" : "kubb-badge--pendente"
                      }`}
                    >
                      {lib.status === "ativa" ? "Ativa" : "Aguardando validação"}
                    </span>
                  </div>
                </div>

                <div>
                  <span className="kubb-badge kubb-badge--info">{lib.recomendacaoNivel}</span>
                </div>

                <dl className="kubb-detalhes">
                  <div>
                    <dt>Papel</dt>
                    <dd>{lib.papel}</dd>
                  </div>
                  <div>
                    <dt>Recursos e funcionalidades</dt>
                    <dd>
                      <ul className="kubb-lista-recursos">
                        {lib.recursos.map((rec) => (
                          <li key={rec}>{rec}</li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                  <div>
                    <dt>Resultado esperado</dt>
                    <dd>{lib.resultadoEsperado}</dd>
                  </div>
                  <div>
                    <dt>Recomendação no projeto</dt>
                    <dd>{lib.recomendacaoProjeto}</dd>
                  </div>
                  <div>
                    <dt>Indicações gerais</dt>
                    <dd>{lib.indicacoesGerais}</dd>
                  </div>
                  <div>
                    <dt>Indicações pontuais</dt>
                    <dd>{lib.indicacoesPontuais}</dd>
                  </div>
                  <div>
                    <dt>Duplicidade / sobreposição</dt>
                    <dd>{lib.concorreOuComplementa}</dd>
                  </div>
                  <div>
                    <dt>Possíveis locais de uso no Panda Metaleiro</dt>
                    <dd className="kubb-chips-locais">
                      {lib.locaisPossiveisNoProjeto.map((local) => (
                        <code key={local}>{local}</code>
                      ))}
                    </dd>
                  </div>
                  <div>
                    <dt>O que foi reconhecido</dt>
                    <dd>{lib.reconhecido}</dd>
                  </div>
                  <div>
                    <dt>Uso atual no projeto</dt>
                    <dd>{lib.usadoNoProjeto}</dd>
                  </div>
                  <div>
                    <dt>Peer dependency / Saída</dt>
                    <dd>
                      {lib.peerDependency} · <code>{lib.pastaSaida}</code>
                      {lib.contagemExportacoes > 0 ? ` (${lib.contagemExportacoes} itens)` : ""}
                    </dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        </div>
      )}

      {abaAtiva === "Playground Etapa 1" && (
        <div
          role="tabpanel"
          aria-label="Playground Etapa 1"
          className="kubb-playground"
        >
          <section className="kubb-card">
            <div className="kubb-card-topo">
              <div>
                <h2>1. Inventário TypeScript</h2>
                <span className="kubb-versao">@kubb/plugin-ts</span>
              </div>
              <span className="kubb-badge">
                {endpointsFiltrados.length} rotas · {schemasFiltrados.length} schemas
              </span>
            </div>

            <label className="kubb-campo">
              <span>Filtrar rotas ou schemas de v1.json</span>
              <input
                type="search"
                className="kubb-input"
                placeholder="Ex.: harmonia, notas, StatusHarmonia..."
                value={buscaSpec}
                onChange={(evento) => setBuscaSpec(evento.target.value)}
              />
            </label>

            <div
              className="kubb-lista-scroll"
              aria-label="Endpoints reconhecidos"
            >
              {endpointsFiltrados.map((ep) => (
                <div
                  key={ep.clientExport}
                  className="kubb-item-spec"
                >
                  <span>
                    <strong>{ep.metodo}</strong> <code>{ep.caminho}</code>
                  </span>
                  <code>{ep.clientExport}</code>
                </div>
              ))}
            </div>

            <div
              className="kubb-lista-scroll"
              aria-label="Schemas reconhecidos"
            >
              {schemasFiltrados.map((nome) => (
                <div
                  key={nome}
                  className="kubb-item-spec"
                >
                  <code>{nome}</code>
                  <span>TypeScript + Zod</span>
                </div>
              ))}
            </div>
          </section>

          <section className="kubb-card">
            <div className="kubb-card-topo">
              <div>
                <h2>2. Faker + Validador Zod v4</h2>
                <span className="kubb-versao">@kubb/plugin-faker + @kubb/plugin-zod</span>
              </div>
              <span className="kubb-badge">seed: [42]</span>
            </div>

            <label className="kubb-campo">
              <span>Contrato de teste</span>
              <select
                className="kubb-select"
                value={modelo}
                onChange={(evento) => trocarModelo(evento.target.value as ModeloPlayground)}
              >
                <option value="StatusHarmonia">StatusHarmonia (GET /api/harmonia/v1/status)</option>
                <option value="ResultadoAnalise">
                  ResultadoAnalise (POST /api/harmonia/v1/analises)
                </option>
              </select>
            </label>

            <div className="kubb-acoes-linha">
              <button
                type="button"
                className="kubb-btn"
                onClick={gerarNovoMock}
              >
                <Icon
                  name="refresh"
                  size={15}
                />
                Gerar mock Faker
              </button>
              <button
                type="button"
                className="kubb-btn kubb-btn--primario"
                onClick={validarComZod}
              >
                <Icon
                  name="check"
                  size={15}
                />
                Validar com Zod v4
              </button>
            </div>

            <label className="kubb-campo">
              <span>Payload JSON (editável para testar erros de schema)</span>
              <textarea
                aria-label="Payload JSON para validação Zod"
                className="kubb-textarea"
                value={jsonTexto}
                onChange={(evento) => setJsonTexto(evento.target.value)}
              />
            </label>

            {validacao && (
              <div>
                <span className={`kubb-badge ${validacao.ok ? "" : "kubb-badge--erro"}`}>
                  {validacao.mensagem}
                </span>
                {validacao.detalhes && (
                  <pre
                    className="kubb-pre"
                    style={{ marginTop: 8 }}
                  >
                    {validacao.detalhes}
                  </pre>
                )}
              </div>
            )}
          </section>

          <section className="kubb-card">
            <div className="kubb-card-topo">
              <div>
                <h2>3. Client Fetch Kubb</h2>
                <span className="kubb-versao">@kubb/plugin-fetch</span>
              </div>
              <span className="kubb-badge">getApiHarmoniaV1Status</span>
            </div>

            <label className="kubb-campo">
              <span>Base URL da API</span>
              <input
                type="url"
                className="kubb-input"
                value={baseURL}
                onChange={(evento) => setBaseURL(evento.target.value)}
              />
            </label>

            <div className="kubb-acoes-linha">
              <button
                type="button"
                className="kubb-btn kubb-btn--primario"
                disabled={carregandoFetch}
                onClick={simularFetchLocal}
              >
                <Icon
                  name="play"
                  size={15}
                />
                Simular GET /status (transport local)
              </button>
              <button
                type="button"
                className="kubb-btn"
                disabled={carregandoFetch}
                onClick={testarFetchReal}
              >
                <Icon
                  name="send"
                  size={15}
                />
                Testar GET /status real
              </button>
            </div>

            {resultadoFetch && (
              <div>
                <span className={`kubb-badge ${resultadoFetch.ok ? "" : "kubb-badge--erro"}`}>
                  {resultadoFetch.statusTexto}
                </span>
                <pre
                  className="kubb-pre"
                  style={{ marginTop: 8 }}
                >
                  {resultadoFetch.corpo}
                </pre>
              </div>
            )}
          </section>
        </div>
      )}

      {abaAtiva === "Playground Etapa 2" && (
        <PlaygroundEtapa2
          baseURL={baseURL}
          onChangeBaseURL={setBaseURL}
        />
      )}

      {abaAtiva === "Playground Etapa 3" && (
        <PlaygroundEtapa3
          baseURL={baseURL}
          onChangeBaseURL={setBaseURL}
        />
      )}

      {abaAtiva === "Playground Etapa 4" && <PlaygroundEtapa4 baseURL={baseURL} />}

      {abaAtiva === "Plano em Etapas" && (
        <div
          role="tabpanel"
          aria-label="Plano em Etapas"
          className="kubb-etapas"
        >
          {ETAPAS_PLANO.map((item) => (
            <article
              key={item.etapa}
              className={`kubb-card ${item.etapa <= 4 ? "kubb-card--ativa" : ""}`}
            >
              <div className="kubb-card-topo">
                <div>
                  <h2>{item.titulo}</h2>
                  <span className="kubb-versao">{item.libs.join(" · ")}</span>
                </div>
                <span className={`kubb-badge ${item.etapa <= 4 ? "" : "kubb-badge--pendente"}`}>
                  {item.status}
                </span>
              </div>

              <p style={{ margin: 0, fontSize: "0.86rem" }}>{item.resumo}</p>

              <ul style={{ margin: 0, paddingLeft: 18, fontSize: "0.83rem" }}>
                {item.criterios.map((criterio) => (
                  <li key={criterio}>{criterio}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

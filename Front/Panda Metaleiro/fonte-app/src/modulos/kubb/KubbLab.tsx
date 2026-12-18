import { useMemo, useState } from "react";
import { createFetch } from "../../api/kubb/.kubb/client";
import { getApiHarmoniaV1Status } from "../../api/kubb/clients/getApiHarmoniaV1Status";
import { createResultadoAnalise } from "../../api/kubb/mocks/createResultadoAnalise";
import { createResumoReferenciaHarmonica } from "../../api/kubb/mocks/createResumoReferenciaHarmonica";
import { createStatusHarmonia } from "../../api/kubb/mocks/createStatusHarmonia";
import { resultadoAnaliseSchema } from "../../api/kubb/zod/resultadoAnaliseSchema";
import { statusHarmoniaSchema } from "../../api/kubb/zod/statusHarmoniaSchema";
import { Abas, Icon, useFocoDoModulo, type Aba } from "../../compartilhado/ui";
import {
  ENDPOINTS_RECONHECIDOS,
  LIBS_KUBB,
  SCHEMAS_RECONHECIDOS,
  SPEC_INFO,
} from "./catalogo-kubb";
import "./kubb.css";

const ABAS_KUBB: readonly Aba[] = [
  { nome: "Status das Libs", icon: "layers", meta: `${LIBS_KUBB.length} libs` },
  { nome: "Playground Etapa 1", icon: "lab", meta: "TS · Faker · Zod · Fetch" },
  { nome: "Plano em Etapas", icon: "list", meta: "4 etapas" },
];

type FiltroLibs = "todas" | "ativas" | "aguardando";
type ModeloPlayground = "StatusHarmonia" | "ResultadoAnalise";

interface ResultadoValidacao {
  ok: boolean;
  mensagem: string;
  detalhes?: string;
}

interface ResultadoFetch {
  modo: "simulado" | "real";
  ok: boolean;
  statusTexto: string;
  corpo: string;
}

const ETAPAS_PLANO = [
  {
    etapa: 1,
    titulo: "Etapa 1 — Essenciais + Zod + Faker + Fetch",
    status: "Aplicada",
    libs: ["kubb", "@kubb/plugin-ts", "@kubb/plugin-zod", "@kubb/plugin-faker", "@kubb/plugin-fetch"],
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
    status: "Aguardando validação",
    libs: ["@kubb/plugin-react-query", "@kubb/plugin-msw"],
    resumo:
      "Hooks useQuery/useMutation integrados ao QueryClientProvider e handlers MSW para interceptar requisições.",
    criterios: [
      "Instalar peer dependency msw@^3.0.0 antes de ativar.",
      "Configurar pluginReactQuery e pluginMsw em kubb.config.ts.",
    ],
  },
  {
    etapa: 3,
    titulo: "Etapa 3 — Ky + Valibot + Validonce",
    status: "Aguardando validação",
    libs: ["@kubb/plugin-ky", "@kubb/plugin-valibot", "kubb-plugin-validonce"],
    resumo:
      "Comparativo entre transporte Ky e Fetch, validação com Valibot e deduplicação de validadores.",
    criterios: [
      "Instalar peer dependencies ky@^2.0.0 e valibot@^1.2.0 antes de ativar.",
      "Benchmark de payload e DX dentro do Laboratório Kubb.",
    ],
  },
  {
    etapa: 4,
    titulo: "Etapa 4 — Redoc + MCP",
    status: "Aguardando validação",
    libs: ["@kubb/plugin-redoc", "@kubb/plugin-mcp"],
    resumo:
      "Geração de documentação estática Redoc e ferramentas MCP baseadas no contrato v1.json.",
    criterios: [
      "Instalar peer dependency @modelcontextprotocol/server@^2.0.0 antes de ativar.",
      "Exportar documentação HTML e tools MCP validadas.",
    ],
  },
] as const;

function gerarMockDeterministico(modelo: ModeloPlayground): string {
  if (modelo === "StatusHarmonia") {
    const mock = createStatusHarmonia({
      referencia: createResumoReferenciaHarmonica({ versao: 1 }),
    });
    return JSON.stringify(mock, null, 2);
  }
  const mock = createResultadoAnalise({
    referencia: createResumoReferenciaHarmonica({ versao: 1 }),
  });
  return JSON.stringify(mock, null, 2);
}

export default function KubbLab({ onClose }: { onClose: () => void }) {
  const focoRef = useFocoDoModulo();
  const [abaAtiva, setAbaAtiva] = useState<string>("Status das Libs");
  const [filtroLibs, setFiltroLibs] = useState<FiltroLibs>("todas");
  const [buscaSpec, setBuscaSpec] = useState("");
  const [modelo, setModelo] = useState<ModeloPlayground>("StatusHarmonia");
  const [jsonTexto, setJsonTexto] = useState<string>(() => gerarMockDeterministico("StatusHarmonia"));
  const [validacao, setValidacao] = useState<ResultadoValidacao | null>(null);
  const [baseURL, setBaseURL] = useState("https://localhost:7174");
  const [carregandoFetch, setCarregandoFetch] = useState(false);
  const [resultadoFetch, setResultadoFetch] = useState<ResultadoFetch | null>(null);

  const libsVisiveis = useMemo(() => {
    if (filtroLibs === "ativas") return LIBS_KUBB.filter((lib) => lib.status === "ativa");
    if (filtroLibs === "aguardando") return LIBS_KUBB.filter((lib) => lib.status === "aguardando");
    return LIBS_KUBB;
  }, [filtroLibs]);

  const endpointsFiltrados = useMemo(() => {
    const termo = buscaSpec.trim().toLowerCase();
    if (!termo) return ENDPOINTS_RECONHECIDOS;
    return ENDPOINTS_RECONHECIDOS.filter(
      (ep) =>
        ep.caminho.toLowerCase().includes(termo) ||
        ep.clientExport.toLowerCase().includes(termo) ||
        ep.dominio.toLowerCase().includes(termo),
    );
  }, [buscaSpec]);

  const schemasFiltrados = useMemo(() => {
    const termo = buscaSpec.trim().toLowerCase();
    if (!termo) return SCHEMAS_RECONHECIDOS;
    return SCHEMAS_RECONHECIDOS.filter((nome) => nome.toLowerCase().includes(termo));
  }, [buscaSpec]);

  function trocarModelo(novoModelo: ModeloPlayground) {
    setModelo(novoModelo);
    setJsonTexto(gerarMockDeterministico(novoModelo));
    setValidacao(null);
  }

  function gerarNovoMock() {
    setJsonTexto(gerarMockDeterministico(modelo));
    setValidacao(null);
  }

  function validarComZod() {
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonTexto);
    } catch (erro) {
      setValidacao({
        ok: false,
        mensagem: "JSON inválido",
        detalhes: erro instanceof Error ? erro.message : "Erro ao interpretar JSON.",
      });
      return;
    }

    const schema = modelo === "StatusHarmonia" ? statusHarmoniaSchema : resultadoAnaliseSchema;
    const resultado = schema.safeParse(parsed);
    if (resultado.success) {
      setValidacao({
        ok: true,
        mensagem: `Válido segundo ${modelo}Schema (Zod v4)`,
        detalhes: JSON.stringify(resultado.data, null, 2),
      });
      return;
    }

    setValidacao({
      ok: false,
      mensagem: `Falha na validação Zod (${resultado.error.issues.length} ocorrência(s))`,
      detalhes: resultado.error.issues
        .map((issue) => `${issue.path.join(".") || "(raiz)"}: ${issue.message}`)
        .join("\n"),
    });
  }

  async function simularFetchLocal() {
    setCarregandoFetch(true);
    try {
      const payload = createStatusHarmonia({
        referencia: createResumoReferenciaHarmonica({ versao: 1 }),
      });
      const clienteSimulado = createFetch({
        baseURL,
        transport: async (req) => {
          const webResponse = new Response(JSON.stringify(payload), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
          return {
            webResponse,
            request: new Request(req.url, { method: req.method }),
            response: webResponse,
          };
        },
      });
      const resposta = await getApiHarmoniaV1Status({
        client: clienteSimulado,
      });

      setResultadoFetch({
        modo: "simulado",
        ok: true,
        statusTexto: "HTTP 200 (transport simulado + validação Zod)",
        corpo: JSON.stringify(resposta, null, 2),
      });
    } catch (erro) {
      setResultadoFetch({
        modo: "simulado",
        ok: false,
        statusTexto: "Erro na simulação",
        corpo: erro instanceof Error ? erro.message : String(erro),
      });
    } finally {
      setCarregandoFetch(false);
    }
  }

  async function testarFetchReal() {
    setCarregandoFetch(true);
    try {
      const clienteReal = createFetch({ baseURL });
      const resposta = await getApiHarmoniaV1Status({
        client: clienteReal,
      });
      setResultadoFetch({
        modo: "real",
        ok: true,
        statusTexto: "HTTP 200 (backend real + validação Zod)",
        corpo: JSON.stringify(resposta, null, 2),
      });
    } catch (erro) {
      setResultadoFetch({
        modo: "real",
        ok: false,
        statusTexto: "Falha ao consultar backend real",
        corpo: erro instanceof Error ? erro.message : String(erro),
      });
    } finally {
      setCarregandoFetch(false);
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
          <span className="kubb-icone-topo" aria-hidden>
            <Icon name="lab" size={22} />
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
          <span className="kubb-badge">Etapa 1 ativa (5/12 libs)</span>
          <button
            type="button"
            className="kubb-btn"
            aria-label="Fechar Laboratório Kubb"
            onClick={onClose}
          >
            <Icon name="close" size={16} />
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

      {abaAtiva === "Status das Libs" && (
        <div role="tabpanel" aria-label="Status das Libs">
          <div className="kubb-filtros" style={{ marginBottom: 14 }}>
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
              Ativas na Etapa 1 (5)
            </button>
            <button
              type="button"
              className={`kubb-btn ${filtroLibs === "aguardando" ? "kubb-btn--primario" : ""}`}
              onClick={() => setFiltroLibs("aguardando")}
            >
              Aguardando validação (7)
            </button>
          </div>

          <div className="kubb-grid">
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
                  <span
                    className={`kubb-badge ${
                      lib.status === "ativa" ? "" : "kubb-badge--pendente"
                    }`}
                  >
                    {lib.status === "ativa" ? "Ativa" : "Aguardando validação"}
                  </span>
                </div>

                <dl className="kubb-detalhes">
                  <div>
                    <dt>Papel</dt>
                    <dd>{lib.papel}</dd>
                  </div>
                  <div>
                    <dt>O que foi reconhecido</dt>
                    <dd>{lib.reconhecido}</dd>
                  </div>
                  <div>
                    <dt>Uso no projeto</dt>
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
        <div role="tabpanel" aria-label="Playground Etapa 1" className="kubb-playground">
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

            <div className="kubb-lista-scroll" aria-label="Endpoints reconhecidos">
              {endpointsFiltrados.map((ep) => (
                <div key={ep.clientExport} className="kubb-item-spec">
                  <span>
                    <strong>{ep.metodo}</strong> <code>{ep.caminho}</code>
                  </span>
                  <code>{ep.clientExport}</code>
                </div>
              ))}
            </div>

            <div className="kubb-lista-scroll" aria-label="Schemas reconhecidos">
              {schemasFiltrados.map((nome) => (
                <div key={nome} className="kubb-item-spec">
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
              <button type="button" className="kubb-btn" onClick={gerarNovoMock}>
                <Icon name="refresh" size={15} />
                Gerar mock Faker
              </button>
              <button type="button" className="kubb-btn kubb-btn--primario" onClick={validarComZod}>
                <Icon name="check" size={15} />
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
                  <pre className="kubb-pre" style={{ marginTop: 8 }}>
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
                <Icon name="play" size={15} />
                Simular GET /status (transport local)
              </button>
              <button
                type="button"
                className="kubb-btn"
                disabled={carregandoFetch}
                onClick={testarFetchReal}
              >
                <Icon name="send" size={15} />
                Testar GET /status real
              </button>
            </div>

            {resultadoFetch && (
              <div>
                <span className={`kubb-badge ${resultadoFetch.ok ? "" : "kubb-badge--erro"}`}>
                  {resultadoFetch.statusTexto}
                </span>
                <pre className="kubb-pre" style={{ marginTop: 8 }}>
                  {resultadoFetch.corpo}
                </pre>
              </div>
            )}
          </section>
        </div>
      )}

      {abaAtiva === "Plano em Etapas" && (
        <div role="tabpanel" aria-label="Plano em Etapas" className="kubb-etapas">
          {ETAPAS_PLANO.map((item) => (
            <article
              key={item.etapa}
              className={`kubb-card ${item.etapa === 1 ? "kubb-card--ativa" : ""}`}
            >
              <div className="kubb-card-topo">
                <div>
                  <h2>{item.titulo}</h2>
                  <span className="kubb-versao">{item.libs.join(" · ")}</span>
                </div>
                <span
                  className={`kubb-badge ${item.etapa === 1 ? "" : "kubb-badge--pendente"}`}
                >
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
  );
}

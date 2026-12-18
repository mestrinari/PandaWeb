import * as kubbClients from "../../api/kubb/clients";
import * as kubbHooks from "../../api/kubb/hooks";
import * as kubbMocks from "../../api/kubb/mocks";
import * as kubbMsw from "../../api/kubb/msw";
import * as kubbZod from "../../api/kubb/zod";
import * as kubbKyClients from "../../api/kubb-ky/clients";
import * as kubbValibot from "../../api/kubb-ky/valibot";
import * as kubbValidonce from "../../api/kubb-validonce/validonce.gen";

export type StatusLibKubb = "ativa" | "aguardando";
export type TipoDuplicidadeLib = "unica" | "complementar" | "duplicada";
export type NivelRecomendacaoLib =
  | "Essencial no núcleo"
  | "Recomendada em produção"
  | "Comparativo (duplicada)"
  | "Uso pontual / sob demanda";

export interface EndpointReconhecido {
  metodo: "GET" | "POST";
  caminho: string;
  dominio: "Harmonia" | "Notas";
  clientExport: keyof typeof kubbClients;
}

export interface LibKubbInfo {
  nome: string;
  versao: string;
  etapa: 1 | 2 | 3 | 4;
  status: StatusLibKubb;
  papel: string;
  peerDependency: string;
  reconhecido: string;
  usadoNoProjeto: string;
  pastaSaida: string;
  contagemExportacoes: number;
  duplicidade: TipoDuplicidadeLib;
  concorreOuComplementa: string;
  recomendacaoNivel: NivelRecomendacaoLib;
  recomendacaoProjeto: string;
  resultadoEsperado: string;
  recursos: readonly string[];
  indicacoesGerais: string;
  indicacoesPontuais: string;
  locaisPossiveisNoProjeto: readonly string[];
}

export interface ParDuplicadoKubb {
  categoria: string;
  libs: readonly [string, string];
  resumo: string;
  ondeComparar: string;
}

export const MAPA_DUPLICIDADE_KUBB = {
  duplicadas: [
    {
      categoria: "Camada de Transporte HTTP",
      libs: ["@kubb/plugin-fetch", "@kubb/plugin-ky"] as const,
      resumo:
        "Ambas geram clients tipados com RequestResult; Fetch é nativo/zero-dependência e ideal para produção simples, enquanto Ky adiciona retries automáticos, timeout e hooks de ciclo de vida.",
      ondeComparar:
        "HarmonyTab / HarmoniaApiModal (upload de WAV longo), Pet/Transcrever (polling/retries) e KubbLab (Playground Final).",
    },
    {
      categoria: "Validação de Contrato em Runtime",
      libs: ["@kubb/plugin-zod", "@kubb/plugin-valibot"] as const,
      resumo:
        "Ambas validam payloads da API em runtime com Standard Schema; Zod v4 já é o padrão do app (inclusive com Validonce e React Hook Form), enquanto Valibot oferece bundle menor.",
      ondeComparar:
        "HarmonyTab (ResultadoAnalise), TunerTab / LabTab (notas/frequências) e Playground Final (Schemas 27).",
    },
  ] satisfies readonly ParDuplicadoKubb[],
  complementares: [
    "@kubb/plugin-react-query (orquestra cache/estado em cima de fetch ou ky)",
    "@kubb/plugin-msw (intercepta HTTP usando os mocks do plugin-faker)",
    "kubb-plugin-validonce (adiciona regras cross-field x-validonce em cima do plugin-zod)",
  ] as readonly string[],
  unicas: [
    "kubb (orquestrador CLI/config)",
    "@kubb/plugin-ts (tipagem estática pura)",
    "@kubb/plugin-faker (fábricas de dados mock)",
    "@kubb/plugin-redoc (documentação HTML estática)",
    "@kubb/plugin-mcp (ferramentas MCP para agentes IA)",
  ] as readonly string[],
} as const;

export const SPEC_INFO = {
  arquivo: "v1.json",
  openApi: "3.1.1",
  totalPaths: 21,
  totalSchemas: 27,
  arquivosGerados: 463,
} as const;

export const ENDPOINTS_RECONHECIDOS: readonly EndpointReconhecido[] = [
  { metodo: "GET", caminho: "/api/harmonia/v1/status", dominio: "Harmonia", clientExport: "getApiHarmoniaV1Status" },
  { metodo: "POST", caminho: "/api/harmonia/v1/analises", dominio: "Harmonia", clientExport: "postApiHarmoniaV1Analises" },
  { metodo: "GET", caminho: "/api/v1/notas", dominio: "Notas", clientExport: "getApiV1Notas" },
  { metodo: "GET", caminho: "/api/v1/notas/{id}", dominio: "Notas", clientExport: "getApiV1NotasId" },
  { metodo: "GET", caminho: "/api/v1/notas/por-cifra", dominio: "Notas", clientExport: "getApiV1NotasPorCifra" },
  { metodo: "GET", caminho: "/api/v1/notas/por-nome", dominio: "Notas", clientExport: "getApiV1NotasPorNome" },
  { metodo: "GET", caminho: "/api/v1/notas/midi/{midi}", dominio: "Notas", clientExport: "getApiV1NotasMidiMidi" },
  { metodo: "GET", caminho: "/api/v1/notas/midi/{midi}/principal", dominio: "Notas", clientExport: "getApiV1NotasMidiMidiPrincipal" },
  { metodo: "GET", caminho: "/api/v1/notas/oitava/{oitava}", dominio: "Notas", clientExport: "getApiV1NotasOitavaOitava" },
  { metodo: "GET", caminho: "/api/v1/notas/principais", dominio: "Notas", clientExport: "getApiV1NotasPrincipais" },
  { metodo: "GET", caminho: "/api/v1/notas/enarmonicas", dominio: "Notas", clientExport: "getApiV1NotasEnarmonicas" },
  { metodo: "GET", caminho: "/api/v1/notas/{id}/enarmonias", dominio: "Notas", clientExport: "getApiV1NotasIdEnarmonias" },
  { metodo: "GET", caminho: "/api/v1/notas/{id}/outras-oitavas", dominio: "Notas", clientExport: "getApiV1NotasIdOutrasOitavas" },
  { metodo: "GET", caminho: "/api/v1/notas/{id}/vizinhas", dominio: "Notas", clientExport: "getApiV1NotasIdVizinhas" },
  { metodo: "GET", caminho: "/api/v1/notas/{id}/frequencia", dominio: "Notas", clientExport: "getApiV1NotasIdFrequencia" },
  { metodo: "GET", caminho: "/api/v1/notas/{id}/deslocamento", dominio: "Notas", clientExport: "getApiV1NotasIdDeslocamento" },
  { metodo: "GET", caminho: "/api/v1/notas/por-frequencia", dominio: "Notas", clientExport: "getApiV1NotasPorFrequencia" },
  { metodo: "GET", caminho: "/api/v1/notas/classes-sonoras", dominio: "Notas", clientExport: "getApiV1NotasClassesSonoras" },
  { metodo: "GET", caminho: "/api/v1/notas/oitavas", dominio: "Notas", clientExport: "getApiV1NotasOitavas" },
  { metodo: "GET", caminho: "/api/v1/notas/comparar", dominio: "Notas", clientExport: "getApiV1NotasComparar" },
  { metodo: "POST", caminho: "/api/v1/notas/lote", dominio: "Notas", clientExport: "postApiV1NotasLote" },
] as const;

export const SCHEMAS_RECONHECIDOS: readonly string[] = [
  "ApiErroDto",
  "ClasseSonoraDto",
  "DeslocamentoCromaticoDto",
  "ErroMotor",
  "FrequenciaDto",
  "IFormFile",
  "ItemLoteNotaDto",
  "JsonElement",
  "NotaComparacaoDto",
  "NotaDto",
  "NotaPorFrequenciaDto",
  "NotasPorMidiDto",
  "NotasVizinhasDto",
  "NotaTranscrita",
  "ProblemDetails",
  "ProntidaoMotor",
  "RequisicaoLoteNotasDto",
  "RespostaListaNotasDto",
  "RespostaLoteNotasDto",
  "RespostaNotaDto",
  "ResultadoAnalise",
  "ResultadoMotor",
  "ResultadoTranscricao",
  "ResumoReferenciaHarmonica",
  "SegmentoAcorde",
  "StatusHarmonia",
  "VizinhaAlturaDto",
] as const;

const totalClientsGerados = Object.keys(kubbClients).length;
const totalHooksGerados = Object.keys(kubbHooks).length;
const totalMswGerados = Object.keys(kubbMsw).length;
const totalZodGerados = Object.keys(kubbZod).length;
const totalMocksGerados = Object.keys(kubbMocks).length;
const totalKyGerados = Object.keys(kubbKyClients).length;
const totalValibotGerados = Object.keys(kubbValibot).length;
const totalValidonceGerados = Object.keys(kubbValidonce).length;

export const LIBS_KUBB: readonly LibKubbInfo[] = [
  {
    nome: "kubb",
    versao: "5.41.7",
    etapa: 1,
    status: "ativa",
    papel:
      "Motor central e CLI que lê contratos OpenAPI (v1.json) em AST único e coordena todos os plugins em múltiplos alvos de saída.",
    peerDependency: "Nenhuma",
    reconhecido: "OpenAPI 3.1.1 (21 paths, 27 schemas)",
    usadoNoProjeto: "kubb.config.ts (5 alvos) + npm run kubb:generate gerando 463 arquivos.",
    pastaSaida: "src/api/kubb",
    contagemExportacoes: SPEC_INFO.arquivosGerados,
    duplicidade: "unica",
    concorreOuComplementa: "Única no stack (orquestrador de todas as demais libs Kubb).",
    recomendacaoNivel: "Essencial no núcleo",
    recomendacaoProjeto:
      "Manter como única fonte de verdade entre o Swagger do backend (.NET) e o frontend React.",
    resultadoEsperado:
      "Sincronia imediata quando o backend mudar rotas/DTOs, eliminando digitação manual de contratos.",
    recursos: [
      "Configuração multi-target (5 alvos isolados sem colisão de nomes)",
      "Barrels nomeados automáticos e limpeza determinística",
      "Diagnósticos de formatos OpenAPI 3.1.1 (uint8, int16)",
    ],
    indicacoesGerais:
      "Rodar npm run kubb:generate sempre que atualizar v1.json antes de desenvolver novas telas.",
    indicacoesPontuais:
      "Validar em CI/pre-build se todos os alvos compilam com tsc --noEmit.",
    locaisPossiveisNoProjeto: [
      "fonte-app/kubb.config.ts",
      "fonte-app/v1.json",
      "KubbLab (Playground Final)",
    ],
  },
  {
    nome: "@kubb/plugin-ts",
    versao: "6.0.14",
    etapa: 1,
    status: "ativa",
    papel:
      "Gera tipos e interfaces TypeScript puros para DTOs, parâmetros de path/query, payloads e uniões de respostas HTTP.",
    peerDependency: "Nenhuma",
    reconhecido: "27 schemas de domínio + tipos de query/path/response dos 21 endpoints",
    usadoNoProjeto: "Tipagem estática em src/api/kubb/types verificada com tsc --noEmit.",
    pastaSaida: "src/api/kubb/types",
    contagemExportacoes: SCHEMAS_RECONHECIDOS.length,
    duplicidade: "unica",
    concorreOuComplementa: "Única para tipos TypeScript puros (base para Fetch, Ky, Hooks e MSW).",
    recomendacaoNivel: "Essencial no núcleo",
    recomendacaoProjeto:
      "Usar diretamente em componentes, stores Zustand e serviços musicais para substituir tipos escritos à mão.",
    resultadoEsperado:
      "Autocomplete completo e erro em tempo de compilação caso algum campo de Harmonia ou Notas mude.",
    recursos: [
      "Zero overhead em runtime (apenas tipos TS)",
      "Tipagem granular por status HTTP (200, 400, 404, 422, 502..504)",
      "Tipos para multipart/form-data (IFormFile)",
    ],
    indicacoesGerais:
      "Importar DTOs como StatusHarmonia, ResultadoAnalise e NotaDto em toda a camada de UI.",
    indicacoesPontuais:
      "Tipar o estado da análise harmônica em HarmonyTab e parâmetros de notas em TunerTab/LabTab.",
    locaisPossiveisNoProjeto: [
      "HarmonyTab.tsx",
      "HarmoniaApiModal.tsx",
      "TunerTab.tsx",
      "LabTab.tsx",
      "src/api/musica/contrato.ts",
    ],
  },
  {
    nome: "@kubb/plugin-zod",
    versao: "5.14.2",
    etapa: 1,
    status: "ativa",
    papel:
      "Gera schemas Zod v4 com tipos inferidos para validar entradas de formulários, parâmetros e respostas JSON em runtime.",
    peerDependency: "zod@4.6.7 (satisfeita)",
    reconhecido: `${totalZodGerados} exports Zod (schemas de DTOs, requisições e respostas)`,
    usadoNoProjeto: "Validação de mocks e respostas no Playground e validador padrão do plugin-fetch.",
    pastaSaida: "src/api/kubb/zod",
    contagemExportacoes: totalZodGerados,
    duplicidade: "duplicada",
    concorreOuComplementa:
      "Duplicada/concorrente com @kubb/plugin-valibot (validação runtime); complementada por kubb-plugin-validonce.",
    recomendacaoNivel: "Recomendada em produção",
    recomendacaoProjeto:
      "Adotar como validador principal do Panda Metaleiro por já integrar com React Hook Form (@hookform/resolvers) e Validonce.",
    resultadoEsperado:
      "Respostas malformadas do backend ou entradas inválidas de usuário são bloqueadas com mensagens claras por campo.",
    recursos: [
      "Integração nativa com React Hook Form e Validonce",
      "Validação automática embutida nos clients Fetch e MCP",
      "Schemas por status de erro (ProblemDetails, ApiErroDto)",
    ],
    indicacoesGerais:
      "Validar respostas críticas da API e formulários com React Hook Form.",
    indicacoesPontuais:
      "Substituir schemas manuais em HarmoniaApiModal e validar envio em lote /api/v1/notas/lote.",
    locaisPossiveisNoProjeto: [
      "HarmoniaApiModal.tsx",
      "HarmonyTab.tsx",
      "LabTab.tsx",
      "Pet/CampoVivo.tsx",
      "KubbLab (Playground Final)",
    ],
  },
  {
    nome: "@kubb/plugin-faker",
    versao: "5.6.15",
    etapa: 1,
    status: "ativa",
    papel:
      "Gera fábricas determinísticas (seed: [42]) para produzir payloads realistas compatíveis com os 27 DTOs e 21 rotas.",
    peerDependency: "@faker-js/faker@10.6.0 (satisfeita)",
    reconhecido: `${totalMocksGerados} fábricas Faker (com normalizador para pattern inteiro do .NET)`,
    usadoNoProjeto: "Geração de dados simulados no Playground Final, MSW e suíte de testes Vitest.",
    pastaSaida: "src/api/kubb/mocks",
    contagemExportacoes: totalMocksGerados,
    duplicidade: "unica",
    concorreOuComplementa: "Única para geração de massa de dados fake; alimenta diretamente o @kubb/plugin-msw.",
    recomendacaoNivel: "Essencial no núcleo",
    recomendacaoProjeto:
      "Usar em modo offline/demo na UI e em todos os testes automatizados sem depender do servidor .NET ligado.",
    resultadoEsperado:
      "Testes reproduzíveis e prototipagem visual rápida de acordes, notas, vizinhas e erros de motor.",
    recursos: [
      "Seed fixa [42] para determinismo",
      "Aceita overrides parciais tipados (ex.: tonalidade: 'Dó maior')",
      "Fábricas dedicadas para respostas 200 e erros 4xx/5xx",
    ],
    indicacoesGerais:
      "Gerar fixtures em testes Vitest e popular estados iniciais de demonstração.",
    indicacoesPontuais:
      "Simular respostas parciais (502/503/504) em HarmonyTab e listas de notas em TunerTab.",
    locaisPossiveisNoProjeto: [
      "testes/*.test.tsx",
      "HarmonyTab.tsx (modo demo)",
      "RhythmTab.tsx / TranscriptionTab.tsx",
      "KubbLab (MSW + Playground Final)",
    ],
  },
  {
    nome: "@kubb/plugin-fetch",
    versao: "6.10.0",
    etapa: 1,
    status: "ativa",
    papel:
      "Gera clients HTTP baseados na Fetch API nativa, com suporte a baseURL, transport customizável, multipart e validação Zod.",
    peerDependency: "Nenhuma",
    reconhecido: `${totalClientsGerados} funções client para Harmonia e Notas`,
    usadoNoProjeto: "Clients principais em src/api/kubb/clients usados por React Query e MCP.",
    pastaSaida: "src/api/kubb/clients",
    contagemExportacoes: totalClientsGerados,
    duplicidade: "duplicada",
    concorreOuComplementa:
      "Duplicada/concorrente com @kubb/plugin-ky (camada HTTP); alimenta @kubb/plugin-react-query e @kubb/plugin-mcp.",
    recomendacaoNivel: "Recomendada em produção",
    recomendacaoProjeto:
      "Usar como cliente HTTP padrão para chamadas simples e consultas rápidas de notas por zero dependências extras.",
    resultadoEsperado:
      "Chamadas tipadas com validação de resposta e menor peso no bundle final.",
    recursos: [
      "Zero dependências externas (usa fetch do navegador)",
      "Suporte a transport injetável para simulações sem rede",
      "Upload multipart tipado para POST /api/harmonia/v1/analises",
    ],
    indicacoesGerais:
      "Consultas GET rápidas (/notas, /status, /frequencia) e chamadas pontuais.",
    indicacoesPontuais:
      "Comparar lado a lado com Ky em HarmonyTab (envio de WAV) e TunerTab (/por-frequencia).",
    locaisPossiveisNoProjeto: [
      "HarmoniaApiModal.tsx",
      "HarmonyTab.tsx",
      "TunerTab.tsx",
      "LabTab.tsx",
      "src/api/musica/http.ts",
    ],
  },
  {
    nome: "@kubb/plugin-react-query",
    versao: "5.14.12",
    etapa: 2,
    status: "ativa",
    papel:
      "Gera hooks useQuery/useMutation e fábricas queryOptions/mutationOptions integradas ao TanStack Query v5.",
    peerDependency: "@tanstack/react-query@5.108.7 (satisfeita)",
    reconhecido: `${totalHooksGerados} exports (hooks, queryOptions e queryKeys dos 21 endpoints)`,
    usadoNoProjeto: "Playground Etapa 2 e bateria completa no Playground Final com QueryClientProvider.",
    pastaSaida: "src/api/kubb/hooks",
    contagemExportacoes: totalHooksGerados,
    duplicidade: "complementar",
    concorreOuComplementa:
      "Complementa @kubb/plugin-fetch (ou Ky) adicionando cache, loading, erro e invalidação.",
    recomendacaoNivel: "Recomendada em produção",
    recomendacaoProjeto:
      "Adotar nas telas React que consultam catálogo de notas, status dos motores e análises repetidas.",
    resultadoEsperado:
      "Elimina useEffect manual de loading/erro, evita requisições duplicadas e mantém cache por queryKey.",
    recursos: [
      "queryKeys tipadas e consistentes para invalidação",
      "queryOptions reutilizáveis fora de hooks (fetchQuery)",
      "mutationOptions para POST /analises e POST /notas/lote",
    ],
    indicacoesGerais:
      "Toda listagem ou consulta reativa em componentes React dentro de QueryClientProvider.",
    indicacoesPontuais:
      "Polling de prontidão em HarmonyTab e busca em cache de notas/enarmonias em TunerTab e PandaTutorTab.",
    locaisPossiveisNoProjeto: [
      "HarmonyTab.tsx",
      "TunerTab.tsx",
      "PandaTutorTab.tsx",
      "LabTab.tsx",
      "Pet/Transcrever.tsx",
    ],
  },
  {
    nome: "@kubb/plugin-msw",
    versao: "6.4.6",
    etapa: 2,
    status: "ativa",
    papel:
      "Gera handlers Mock Service Worker (MSW v3) e helpers HttpResponse para interceptar requisições reais no navegador e Node/Vitest.",
    peerDependency: "msw@3.0.11 (satisfeita)",
    reconhecido: `${totalMswGerados} exports (21 handlers HTTP + helpers de resposta + createHandlers)`,
    usadoNoProjeto: "Service Worker em public/mockServiceWorker.js, msw-browser.ts e testes msw/node.",
    pastaSaida: "src/api/kubb/msw",
    contagemExportacoes: totalMswGerados,
    duplicidade: "complementar",
    concorreOuComplementa:
      "Complementa @kubb/plugin-faker conectando os mocks à camada de rede real (Service Worker / Node).",
    recomendacaoNivel: "Recomendada em produção",
    recomendacaoProjeto:
      "Manter ativo em desenvolvimento local e testes Vitest quando o backend .NET estiver desligado ou em manutenção.",
    resultadoEsperado:
      "Frontend continua 100% testável no navegador sem precisar alterar URLs nem criar ifs de mock no código de produção.",
    recursos: [
      "createHandlers({ baseURL }) configurável por ambiente",
      "Helpers get...HandlerResponse200 prontos para testes",
      "Funciona tanto no navegador (SW) quanto no Vitest (msw/node)",
    ],
    indicacoesGerais:
      "Desenvolvimento frontend desacoplado do backend e testes de integração HTTP.",
    indicacoesPontuais:
      "Simular erros 413/415/503 de upload WAV em HarmonyTab e testar fluxos de notas em TunerTab.",
    locaisPossiveisNoProjeto: [
      "KubbLab (ativar MSW no navegador)",
      "testes/kubb-etapa2.test.tsx",
      "HarmonyTab.tsx (testes de erro)",
      "Pet/Transcrever.tsx (testes)",
    ],
  },
  {
    nome: "@kubb/plugin-ky",
    versao: "0.9.0",
    etapa: 3,
    status: "ativa",
    papel:
      "Gera clients HTTP baseados no Ky, mantendo o mesmo contrato RequestResult do plugin-fetch, porém com suporte nativo a retry e timeout.",
    peerDependency: "ky@2.3.0 (satisfeita)",
    reconhecido: `${totalKyGerados} funções client para Harmonia e Notas validadas com Valibot`,
    usadoNoProjeto: "Alvo paralelo src/api/kubb-ky/clients para comparação com Fetch.",
    pastaSaida: "src/api/kubb-ky/clients",
    contagemExportacoes: totalKyGerados,
    duplicidade: "duplicada",
    concorreOuComplementa:
      "Duplicada/concorrente com @kubb/plugin-fetch (camada HTTP). Permite testar Ky vs Fetch em paralelo.",
    recomendacaoNivel: "Comparativo (duplicada)",
    recomendacaoProjeto:
      "Testar em paralelo nas chamadas sujeitas a instabilidade de rede ou timeout longo (ex.: análise de áudio e API pública).",
    resultadoEsperado:
      "Avaliar se retries automáticos e hooks do Ky trazem mais resiliência que Fetch puro antes de padronizar.",
    recursos: [
      "Mesmo contrato RequestResult do plugin-fetch (fácil troca)",
      "Retries configuráveis e timeout embutido do Ky",
      "Integrado com Standard Schema (Valibot ou Zod)",
    ],
    indicacoesGerais:
      "Endpoints remotos com latência alta, upload pesado ou necessidade de retry automático.",
    indicacoesPontuais:
      "Testar paralelamente ao Fetch em HarmoniaApiModal (API pública) e POST /api/harmonia/v1/analises.",
    locaisPossiveisNoProjeto: [
      "HarmoniaApiModal.tsx (API pública + teste de conexão)",
      "HarmonyTab.tsx (POST /analises)",
      "Pet/Transcrever.tsx",
      "KubbLab (Playground Final)",
    ],
  },
  {
    nome: "@kubb/plugin-valibot",
    versao: "0.4.15",
    etapa: 3,
    status: "ativa",
    papel:
      "Gera schemas modulares Valibot v1 (tree-shakeable) para validação de payloads e parâmetros em runtime com pegada mínima de bundle.",
    peerDependency: "valibot@1.6.0 (satisfeita)",
    reconhecido: `${totalValibotGerados} exports Valibot em src/api/kubb-ky/valibot`,
    usadoNoProjeto: "Validação em src/api/kubb-ky e comparativo Valibot vs Zod no KubbLab.",
    pastaSaida: "src/api/kubb-ky/valibot",
    contagemExportacoes: totalValibotGerados,
    duplicidade: "duplicada",
    concorreOuComplementa:
      "Duplicada/concorrente com @kubb/plugin-zod (validação runtime). Ideal para comparar tamanho de chunk e performance.",
    recomendacaoNivel: "Comparativo (duplicada)",
    recomendacaoProjeto:
      "Avaliar em módulos leves/isolados ou trabalhadores (Web Workers) onde tamanho de bundle seja crítico.",
    resultadoEsperado:
      "Comparação objetiva de velocidade de parse e tamanho de bundle frente ao Zod v4.",
    recursos: [
      "Funções puras altamente tree-shakeables",
      "Compatível com Standard Schema (usado pelo plugin-ky)",
      "Geração de tipos InferOutput equivalentes ao Zod",
    ],
    indicacoesGerais:
      "Módulos com foco em bundle mínimo ou comparação direta contra Zod.",
    indicacoesPontuais:
      "Validar respostas leves de /api/v1/notas/por-frequencia em TunerTab e lotes em LabTab.",
    locaisPossiveisNoProjeto: [
      "TunerTab.tsx",
      "MaestroV2Tab.tsx",
      "LabTab.tsx",
      "KubbLab (Playground Final)",
    ],
  },
  {
    nome: "kubb-plugin-validonce",
    versao: "0.7.1",
    etapa: 3,
    status: "ativa",
    papel:
      "Envolve schemas Zod gerados pelo @kubb/plugin-zod com regras de validação cruzada (x-validonce) declaradas no OpenAPI.",
    peerDependency: "validonce@0.7.0, zod@4.6.7 (satisfeitas)",
    reconhecido:
      "v1.json possui 0 regras x-validonce; alvo v1.validonce-demo.json gerou validonce.gen.ts (inicio <= fim em NotaTranscrita).",
    usadoNoProjeto: "Alvo demonstrativo src/api/kubb-validonce/validonce.gen.ts e testes cross-field.",
    pastaSaida: "src/api/kubb-validonce/validonce.gen.ts",
    contagemExportacoes: totalValidonceGerados,
    duplicidade: "complementar",
    concorreOuComplementa:
      "Complementa @kubb/plugin-zod (não concorre; adiciona regras entre múltiplos campos).",
    recomendacaoNivel: "Uso pontual / sob demanda",
    recomendacaoProjeto:
      "Manter pronto no alvo demonstrativo; migrar para v1.json assim que o backend .NET passar a emitir x-validonce.",
    resultadoEsperado:
      "Impedir envio de intervalos inválidos (ex.: inicio > fim ou midiInicial > midiFinal) antes mesmo de chamar a API.",
    recursos: [
      "Regras declarativas compare, required_when e all_or_none",
      "Gera hash de sincronia (Validonce-Rules header)",
      "Reaproveita os próprios schemas do plugin-zod",
    ],
    indicacoesGerais:
      "Formulários e filtros com dependência entre dois ou mais campos.",
    indicacoesPontuais:
      "Validar intervalos musicais (inicio <= fim em NotaTranscrita, midiInicial <= midiFinal em GET /notas/principais).",
    locaisPossiveisNoProjeto: [
      "StructureTab.tsx / TranscriptionTab.tsx (intervalos inicio/fim)",
      "UtilitiesTab.tsx (região de loop)",
      "LabTab.tsx (faixa MIDI inicial/final)",
    ],
  },
  {
    nome: "@kubb/plugin-redoc",
    versao: "5.2.21",
    etapa: 4,
    status: "ativa",
    papel:
      "Gera uma página HTML autônoma (standalone) com toda a referência interativa da API via Redoc a partir do v1.json.",
    peerDependency: "Nenhuma",
    reconhecido: "Referência HTML standalone de v1.json (21 endpoints, 27 schemas)",
    usadoNoProjeto: "Servido em /redoc-api.html e integrado ao Playground Etapa 4 e Playground Final.",
    pastaSaida: "public/redoc-api.html",
    contagemExportacoes: 1,
    duplicidade: "unica",
    concorreOuComplementa: "Única para documentação visual estática (não gera código TS).",
    recomendacaoNivel: "Uso pontual / sob demanda",
    recomendacaoProjeto:
      "Disponibilizar como documentação offline/estática para consulta rápida da equipe mesmo sem Swagger rodando.",
    resultadoEsperado:
      "Documentação sempre sincronizada com o frontend a cada execução do kubb:generate.",
    recursos: [
      "Arquivo HTML único sem passo extra de build",
      "Copiado automaticamente para dist/redoc-api.html no build Vite",
      "Navegação por endpoints, parâmetros e schemas do v1.json",
    ],
    indicacoesGerais:
      "Consulta de contratos por devs frontend/backend e compartilhamento estático da API.",
    indicacoesPontuais:
      "Link de apoio dentro do KubbLab e em modal de diagnóstico/API.",
    locaisPossiveisNoProjeto: [
      "public/redoc-api.html",
      "KubbLab (Playground Final / Etapa 4)",
      "HarmoniaApiModal.tsx (link de referência)",
    ],
  },
  {
    nome: "@kubb/plugin-mcp",
    versao: "5.9.13",
    etapa: 4,
    status: "ativa",
    papel:
      "Gera 21 handlers MCP (Model Context Protocol), server.ts, start.ts (stdio) e .mcp.json para expor a API a assistentes de IA.",
    peerDependency: "@modelcontextprotocol/server@2.6.0 (satisfeita)",
    reconhecido: "21 handlers MCP + server.ts + start.ts (stdio) + .mcp.json",
    usadoNoProjeto: "Alvo isolado src/api/kubb-mcp/mcp testado no Playground Final e Vitest.",
    pastaSaida: "src/api/kubb-mcp/mcp",
    contagemExportacoes: 21,
    duplicidade: "unica",
    concorreOuComplementa: "Única para protocolo MCP/IA (consome @kubb/plugin-fetch e @kubb/plugin-zod).",
    recomendacaoNivel: "Uso pontual / sob demanda",
    recomendacaoProjeto:
      "Manter isolado em src/api/kubb-mcp para uso com agentes/LLMs (stdio) sem contaminar o bundle web com módulos Node.",
    resultadoEsperado:
      "Assistentes de IA conseguem consultar notas, frequências e status de harmonia diretamente como ferramentas tipadas.",
    recursos: [
      "Gera servidor MCP completo pronto para Claude/Cursor/Antigravity",
      "Retorno padronizado CallToolResult com structuredContent",
      "Handlers individuais reutilizáveis em testes ou UI",
    ],
    indicacoesGerais:
      "Automação e integração da API Panda Metaleiro com agentes MCP externos.",
    indicacoesPontuais:
      "Expor ferramentas de teoria musical (/notas/*) e prontidão (/harmonia/v1/status) via .mcp.json.",
    locaisPossiveisNoProjeto: [
      "src/api/kubb-mcp/mcp/server.ts",
      "src/api/kubb-mcp/mcp/.mcp.json",
      "KubbLab (Playground Final / Etapa 4)",
    ],
  },
];

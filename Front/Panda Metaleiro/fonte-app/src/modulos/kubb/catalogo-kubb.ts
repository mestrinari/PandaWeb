import * as kubbClients from "../../api/kubb/clients";
import * as kubbHooks from "../../api/kubb/hooks";
import * as kubbMocks from "../../api/kubb/mocks";
import * as kubbMsw from "../../api/kubb/msw";
import * as kubbZod from "../../api/kubb/zod";
import * as kubbKyClients from "../../api/kubb-ky/clients";
import * as kubbValibot from "../../api/kubb-ky/valibot";
import * as kubbValidonce from "../../api/kubb-validonce/validonce.gen";

export type StatusLibKubb = "ativa" | "aguardando";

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
}

export const SPEC_INFO = {
  arquivo: "v1.json",
  openApi: "3.1.1",
  totalPaths: 21,
  totalSchemas: 27,
  arquivosGerados: 325,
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
    papel: "CLI e orquestrador central que lê v1.json e executa os plugins configurados.",
    peerDependency: "Nenhuma",
    reconhecido: "OpenAPI 3.1.1 (21 paths, 27 schemas)",
    usadoNoProjeto: "kubb.config.ts (3 alvos) + npm run kubb:generate gerando 325 arquivos.",
    pastaSaida: "src/api/kubb",
    contagemExportacoes: SPEC_INFO.arquivosGerados,
  },
  {
    nome: "@kubb/plugin-ts",
    versao: "6.0.14",
    etapa: 1,
    status: "ativa",
    papel: "Gera interfaces e tipos TypeScript estritos para payloads, parâmetros e respostas.",
    peerDependency: "Nenhuma",
    reconhecido: "27 schemas de domínio + tipos de query/path/response dos 21 endpoints",
    usadoNoProjeto: "Tipagem estática em src/api/kubb/types verificada com tsc --noEmit.",
    pastaSaida: "src/api/kubb/types",
    contagemExportacoes: SCHEMAS_RECONHECIDOS.length,
  },
  {
    nome: "@kubb/plugin-zod",
    versao: "5.14.2",
    etapa: 1,
    status: "ativa",
    papel: "Gera schemas Zod v4 com tipos inferidos para validar entradas e respostas em runtime.",
    peerDependency: "zod@4.6.7 (satisfeita)",
    reconhecido: `${totalZodGerados} exports Zod (schemas de DTOs, requisições e respostas)`,
    usadoNoProjeto: "Validação de mocks e respostas no Playground Etapa 1 e como validador do plugin-fetch.",
    pastaSaida: "src/api/kubb/zod",
    contagemExportacoes: totalZodGerados,
  },
  {
    nome: "@kubb/plugin-faker",
    versao: "5.6.15",
    etapa: 1,
    status: "ativa",
    papel: "Gera fábricas determinísticas (seed: [42]) para criar dados simulados compatíveis com o contrato.",
    peerDependency: "@faker-js/faker@10.6.0 (satisfeita)",
    reconhecido: `${totalMocksGerados} fábricas Faker (com override numérico para pattern inteiro do .NET)`,
    usadoNoProjeto: "Geração instantânea de StatusHarmonia e ResultadoAnalise para testes e simulações.",
    pastaSaida: "src/api/kubb/mocks",
    contagemExportacoes: totalMocksGerados,
  },
  {
    nome: "@kubb/plugin-fetch",
    versao: "6.10.0",
    etapa: 1,
    status: "ativa",
    papel: "Gera clients HTTP baseados em fetch com suporte a baseURL, transport customizado e Zod.",
    peerDependency: "Nenhuma",
    reconhecido: `${totalClientsGerados} funções client para Harmonia e Notas`,
    usadoNoProjeto: "getApiHarmoniaV1Status + createFetch com transport simulado ou chamada real.",
    pastaSaida: "src/api/kubb/clients",
    contagemExportacoes: totalClientsGerados,
  },
  {
    nome: "@kubb/plugin-react-query",
    versao: "5.14.12",
    etapa: 2,
    status: "ativa",
    papel: "Gera hooks useQuery e useMutation integrados ao TanStack Query.",
    peerDependency: "@tanstack/react-query@5.108.7 (satisfeita)",
    reconhecido: `${totalHooksGerados} exports (hooks, queryOptions e queryKeys dos 21 endpoints)`,
    usadoNoProjeto: "useGetApiHarmoniaV1Status integrado ao Playground Etapa 2 com QueryClientProvider.",
    pastaSaida: "src/api/kubb/hooks",
    contagemExportacoes: totalHooksGerados,
  },
  {
    nome: "@kubb/plugin-msw",
    versao: "6.4.6",
    etapa: 2,
    status: "ativa",
    papel: "Gera handlers Mock Service Worker para interceptar rotas HTTP em dev e testes.",
    peerDependency: "msw@3.0.11 (satisfeita)",
    reconhecido: `${totalMswGerados} exports (21 handlers HTTP + helpers de resposta + createHandlers)`,
    usadoNoProjeto: "Playground Etapa 2, public/mockServiceWorker.js e testes com msw/node.",
    pastaSaida: "src/api/kubb/msw",
    contagemExportacoes: totalMswGerados,
  },
  {
    nome: "@kubb/plugin-ky",
    versao: "0.9.0",
    etapa: 3,
    status: "ativa",
    papel: "Gera clients HTTP baseados em Ky no alvo paralelo kubb-ky com suporte a Standard Schema.",
    peerDependency: "ky@2.3.0 (satisfeita)",
    reconhecido: `${totalKyGerados} funções client para Harmonia e Notas validadas com Valibot`,
    usadoNoProjeto: "Comparativo Ky + Valibot vs Fetch + Zod no Playground Etapa 3.",
    pastaSaida: "src/api/kubb-ky/clients",
    contagemExportacoes: totalKyGerados,
  },
  {
    nome: "@kubb/plugin-valibot",
    versao: "0.4.15",
    etapa: 3,
    status: "ativa",
    papel: "Gera schemas Valibot v1 ultraleves como alternativa ao Zod para validação em runtime.",
    peerDependency: "valibot@1.6.0 (satisfeita)",
    reconhecido: `${totalValibotGerados} exports Valibot em src/api/kubb-ky/valibot`,
    usadoNoProjeto: "Validação comparativa Valibot vs Zod e validador padrão do plugin-ky.",
    pastaSaida: "src/api/kubb-ky/valibot",
    contagemExportacoes: totalValibotGerados,
  },
  {
    nome: "kubb-plugin-validonce",
    versao: "0.7.1",
    etapa: 3,
    status: "ativa",
    papel: "Envolve schemas Zod do @kubb/plugin-zod com regras cross-field x-validonce do OpenAPI em validonce.gen.ts.",
    peerDependency: "validonce@0.7.0, zod@4.6.7 (satisfeitas)",
    reconhecido: "v1.json possui 0 regras x-validonce; alvo v1.validonce-demo.json gerou validonce.gen.ts (inicio <= fim em NotaTranscrita).",
    usadoNoProjeto: "Validação cross-field no Playground Etapa 3 e testes automatizados.",
    pastaSaida: "src/api/kubb-validonce/validonce.gen.ts",
    contagemExportacoes: totalValidonceGerados,
  },
  {
    nome: "@kubb/plugin-redoc",
    versao: "5.2.21",
    etapa: 4,
    status: "aguardando",
    papel: "Gera documentação HTML interativa da API diretamente a partir do v1.json.",
    peerDependency: "Nenhuma",
    reconhecido: "Instalada no package.json; prevista para documentação offline na Etapa 4.",
    usadoNoProjeto: "Aguardando validação das etapas anteriores.",
    pastaSaida: "docs/redoc (planejado)",
    contagemExportacoes: 0,
  },
  {
    nome: "@kubb/plugin-mcp",
    versao: "5.9.13",
    etapa: 4,
    status: "aguardando",
    papel: "Gera ferramentas Model Context Protocol para expor os endpoints da API a agentes.",
    peerDependency: "@modelcontextprotocol/server@^2.0.0 (ausente — instalar na Etapa 4)",
    reconhecido: "Instalada no package.json; prevista para integração MCP na Etapa 4.",
    usadoNoProjeto: "Aguardando validação das etapas anteriores.",
    pastaSaida: "src/api/kubb/mcp (planejado)",
    contagemExportacoes: 0,
  },
];

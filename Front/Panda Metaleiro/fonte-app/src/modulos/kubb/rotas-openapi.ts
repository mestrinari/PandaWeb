import especificacao from "../../../v1.json";

export type DominioEndpoint =
  | "Catálogos"
  | "Escalas"
  | "Intervalos"
  | "Notas"
  | "Teoria Musical"
  | "Harmonia";

export const DOMINIOS_ENDPOINT: readonly DominioEndpoint[] = [
  "Catálogos",
  "Escalas",
  "Intervalos",
  "Notas",
  "Teoria Musical",
  "Harmonia",
];

export interface ParametroRotaOpenApi {
  nome: string;
  local: "path" | "query" | "body";
  tipo: "string" | "number" | "boolean" | "json" | "file";
  obrigatorio?: boolean;
  valorPadrao: string;
  descricao?: string;
}

export interface RotaOpenApi {
  id: string;
  metodo: "GET" | "POST";
  caminho: string;
  dominio: DominioEndpoint;
  resumo: string;
  semParametros: boolean;
  parametros: ParametroRotaOpenApi[];
}

export function dominioDoCaminho(caminho: string): DominioEndpoint {
  if (caminho.startsWith("/api/harmonia/")) return "Harmonia";
  if (caminho.startsWith("/api/v1/catalogos")) return "Catálogos";
  if (caminho.startsWith("/api/v1/escalas")) return "Escalas";
  if (caminho.startsWith("/api/v1/intervalos")) return "Intervalos";
  if (caminho.startsWith("/api/v1/teoria-musical")) return "Teoria Musical";
  return "Notas";
}

function pascal(segmento: string): string {
  return segmento
    .split("-")
    .filter(Boolean)
    .map((parte) => parte.charAt(0).toUpperCase() + parte.slice(1))
    .join("");
}

export function idClientKubb(metodo: "GET" | "POST", caminho: string): string {
  const partes = caminho
    .split("/")
    .filter(Boolean)
    .map((seg) => {
      if (seg.startsWith("{") && seg.endsWith("}")) {
        const nome = seg.slice(1, -1);
        return nome.charAt(0).toUpperCase() + nome.slice(1).toLowerCase();
      }
      return pascal(seg);
    });
  return `${metodo.toLowerCase()}${partes.join("")}`;
}

const PADROES_PARAMETRO: Record<string, string> = {
  referenciaHz: "440",
  id: "1",
  formaId: "1",
  direcaoId: "1",
  escalaId: "1",
  classificacaoId: "",
  notaId: "60",
  tonicaId: "60",
  notaInicialId: "60",
  notaFinalId: "67",
  midi: "60",
  oitava: "4",
  grau: "5",
  semitons: "7",
  quantidade: "2",
  oitavasAdicionais: "1",
  hz: "261.63",
  midiInicial: "60",
  midiFinal: "72",
  cifra: "C",
  nome: "DO",
  simbolo: "5J",
  incluirEnarmonias: "true",
  incluirFechamento: "true",
};

const BODIES_PADRAO: Record<string, string> = {
  postApiV1NotasLote: JSON.stringify({ ids: [60, 64, 67], referenciaHz: 440 }, null, 2),
  postApiV1IntervalosCompararLote: JSON.stringify(
    { pares: [{ notaInicialId: 60, notaFinalId: 64 }], referenciaHz: 440 },
    null,
    2,
  ),
  postApiV1EscalasComparar: JSON.stringify(
    { formaAId: 1, formaBId: 2, tonicaAId: 60, tonicaBId: 69 },
    null,
    2,
  ),
};

interface ParametroBruto {
  name: string;
  in: string;
  required?: boolean;
  schema?: { type?: string | string[]; format?: string };
}

interface OperacaoBruta {
  summary?: string;
  parameters?: ParametroBruto[];
  requestBody?: unknown;
}

function tipoDoSchema(schema?: { type?: string | string[] }): ParametroRotaOpenApi["tipo"] {
  const tipos = Array.isArray(schema?.type) ? schema.type : schema?.type ? [schema.type] : [];
  if (tipos.includes("boolean")) return "boolean";
  if (tipos.includes("integer") || tipos.includes("number")) return "number";
  return "string";
}

function construirRotas(): RotaOpenApi[] {
  const caminhos = (especificacao as { paths: Record<string, Record<string, OperacaoBruta>> }).paths;
  const rotas: RotaOpenApi[] = [];

  for (const [caminho, operacoes] of Object.entries(caminhos)) {
    for (const metodoMin of ["get", "post"] as const) {
      const operacao = operacoes[metodoMin];
      if (!operacao) continue;
      const metodo = metodoMin.toUpperCase() as "GET" | "POST";
      const id = idClientKubb(metodo, caminho);

      const parametros: ParametroRotaOpenApi[] = [];
      for (const p of operacao.parameters ?? []) {
        if (p.in !== "path" && p.in !== "query") continue;
        parametros.push({
          nome: p.name,
          local: p.in,
          tipo: tipoDoSchema(p.schema),
          obrigatorio: p.in === "path" ? true : p.required,
          valorPadrao: PADROES_PARAMETRO[p.name] ?? "",
        });
      }

      if (metodo === "POST") {
        if (id === "postApiHarmoniaV1Analises") {
          parametros.push({
            nome: "audio",
            local: "body",
            tipo: "file",
            obrigatorio: true,
            valorPadrao: "amostra-kubb.wav",
            descricao: "Arquivo WAV PCM (campo multipart audio)",
          });
        } else {
          parametros.push({
            nome: "body",
            local: "body",
            tipo: "json",
            obrigatorio: true,
            valorPadrao: BODIES_PADRAO[id] ?? "{}",
          });
        }
      }

      rotas.push({
        id,
        metodo,
        caminho,
        dominio: dominioDoCaminho(caminho),
        resumo: operacao.summary ?? id,
        semParametros: parametros.length === 0,
        parametros,
      });
    }
  }

  return rotas;
}

export const ROTAS_OPENAPI: readonly RotaOpenApi[] = construirRotas();

export const NOMES_SCHEMAS_OPENAPI: readonly string[] = Object.keys(
  (especificacao as { components: { schemas: Record<string, unknown> } }).components.schemas,
).sort((a, b) => a.localeCompare(b));

export const CONTAGEM_POR_DOMINIO: Readonly<Record<DominioEndpoint, number>> = DOMINIOS_ENDPOINT.reduce(
  (acc, dominio) => {
    acc[dominio] = ROTAS_OPENAPI.filter((r) => r.dominio === dominio).length;
    return acc;
  },
  {} as Record<DominioEndpoint, number>,
);

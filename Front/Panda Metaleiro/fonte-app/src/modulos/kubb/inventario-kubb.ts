/// <reference types="vite/client" />
import type { ServerContext } from "@modelcontextprotocol/server";
import type { QueryClient } from "@tanstack/react-query";
import * as v from "valibot";
import { z } from "zod";
import { createFetch } from "../../api/kubb/.kubb/client";
import * as kubbClients from "../../api/kubb/clients";
import * as kubbHooks from "../../api/kubb/hooks";
import * as kubbMocks from "../../api/kubb/mocks";
import * as kubbMsw from "../../api/kubb/msw";
import * as kubbZod from "../../api/kubb/zod";
import { createKy } from "../../api/kubb-ky/.kubb/client";
import * as kubbKyClients from "../../api/kubb-ky/clients";
import * as kubbValibot from "../../api/kubb-ky/valibot";
import {
  client as mcpClient,
  defaultTransport as defaultMcpTransport,
} from "../../api/kubb-mcp/.kubb/client";
import { getApiHarmoniaV1StatusHandler as mcpGetApiHarmoniaV1Status } from "../../api/kubb-mcp/mcp/getApiHarmoniaV1Status";
import { getApiV1NotasHandler as mcpGetApiV1Notas } from "../../api/kubb-mcp/mcp/getApiV1Notas";
import { getApiV1NotasClassesSonorasHandler as mcpGetApiV1NotasClassesSonoras } from "../../api/kubb-mcp/mcp/getApiV1NotasClassesSonoras";
import { getApiV1NotasCompararHandler as mcpGetApiV1NotasComparar } from "../../api/kubb-mcp/mcp/getApiV1NotasComparar";
import { getApiV1NotasEnarmonicasHandler as mcpGetApiV1NotasEnarmonicas } from "../../api/kubb-mcp/mcp/getApiV1NotasEnarmonicas";
import { getApiV1NotasIdHandler as mcpGetApiV1NotasId } from "../../api/kubb-mcp/mcp/getApiV1NotasId";
import { getApiV1NotasIdDeslocamentoHandler as mcpGetApiV1NotasIdDeslocamento } from "../../api/kubb-mcp/mcp/getApiV1NotasIdDeslocamento";
import { getApiV1NotasIdEnarmoniasHandler as mcpGetApiV1NotasIdEnarmonias } from "../../api/kubb-mcp/mcp/getApiV1NotasIdEnarmonias";
import { getApiV1NotasIdFrequenciaHandler as mcpGetApiV1NotasIdFrequencia } from "../../api/kubb-mcp/mcp/getApiV1NotasIdFrequencia";
import { getApiV1NotasIdOutrasOitavasHandler as mcpGetApiV1NotasIdOutrasOitavas } from "../../api/kubb-mcp/mcp/getApiV1NotasIdOutrasOitavas";
import { getApiV1NotasIdVizinhasHandler as mcpGetApiV1NotasIdVizinhas } from "../../api/kubb-mcp/mcp/getApiV1NotasIdVizinhas";
import { getApiV1NotasMidiMidiHandler as mcpGetApiV1NotasMidiMidi } from "../../api/kubb-mcp/mcp/getApiV1NotasMidiMidi";
import { getApiV1NotasMidiMidiPrincipalHandler as mcpGetApiV1NotasMidiMidiPrincipal } from "../../api/kubb-mcp/mcp/getApiV1NotasMidiMidiPrincipal";
import { getApiV1NotasOitavaOitavaHandler as mcpGetApiV1NotasOitavaOitava } from "../../api/kubb-mcp/mcp/getApiV1NotasOitavaOitava";
import { getApiV1NotasOitavasHandler as mcpGetApiV1NotasOitavas } from "../../api/kubb-mcp/mcp/getApiV1NotasOitavas";
import { getApiV1NotasPorCifraHandler as mcpGetApiV1NotasPorCifra } from "../../api/kubb-mcp/mcp/getApiV1NotasPorCifra";
import { getApiV1NotasPorFrequenciaHandler as mcpGetApiV1NotasPorFrequencia } from "../../api/kubb-mcp/mcp/getApiV1NotasPorFrequencia";
import { getApiV1NotasPorNomeHandler as mcpGetApiV1NotasPorNome } from "../../api/kubb-mcp/mcp/getApiV1NotasPorNome";
import { getApiV1NotasPrincipaisHandler as mcpGetApiV1NotasPrincipais } from "../../api/kubb-mcp/mcp/getApiV1NotasPrincipais";
import { postApiHarmoniaV1AnalisesHandler as mcpPostApiHarmoniaV1Analises } from "../../api/kubb-mcp/mcp/postApiHarmoniaV1Analises";
import { postApiV1NotasLoteHandler as mcpPostApiV1NotasLote } from "../../api/kubb-mcp/mcp/postApiV1NotasLote";
import { notaTranscritaSchema as validonceNotaTranscritaSchema } from "../../api/kubb-validonce/validonce.gen";
import { NOMES_SCHEMAS_OPENAPI, ROTAS_OPENAPI, type DominioEndpoint } from "./rotas-openapi";

export type ModoExecucaoEndpoint = "simulado" | "real";

export interface ParametroEndpointSpec {
  nome: string;
  local: "path" | "query" | "body";
  tipo: "string" | "number" | "boolean" | "json" | "file";
  obrigatorio?: boolean;
  valorPadrao: string;
  descricao?: string;
}

export interface EndpointInventario {
  id: keyof typeof kubbClients;
  metodo: "GET" | "POST";
  caminho: string;
  dominio: DominioEndpoint;
  resumo: string;
  semParametros?: boolean;
  parametros: readonly ParametroEndpointSpec[];
  exports: {
    ts: string;
    fetch: string;
    ky: string;
    reactQuery: string;
    msw: string;
    faker: string;
    zod: string;
    valibot: string;
    mcp: string;
  };
  gerarRespostaMock200: () => unknown;
}

export interface ResultadoValidacaoSchema {
  ok: boolean;
  mensagem: string;
  detalhes?: string;
}

export interface SchemaInventario {
  nome: string;
  chaveZod: string;
  chaveValibot: string;
  chaveFaker: string;
  isBinary?: boolean;
  temValidonce?: boolean;
  gerarMock: () => unknown;
  validarZod: (valor: unknown) => ResultadoValidacaoSchema;
  validarValibot: (valor: unknown) => ResultadoValidacaoSchema;
  validarValidonce?: (valor: unknown) => ResultadoValidacaoSchema;
}

export interface ResultadoExecucaoLib {
  lib: string;
  ok: boolean;
  modo: ModoExecucaoEndpoint | "local";
  statusCodigo: number | null;
  resumo: string;
  duracaoMs: number;
  meta?: string;
  corpo: string;
}

export interface ResultadoBateria {
  lib: string;
  total: number;
  aprovados: number;
  falhas: number;
  duracaoMs: number;
  detalhes: Array<{
    item: string;
    ok: boolean;
    mensagem: string;
  }>;
}

function jsonSeguro(valor: unknown, replacer?: null, espaco?: number): string {
  return JSON.stringify(valor, (_chave, v) => (typeof v === "bigint" ? v.toString() : v), espaco);
}

const REGEX_NUMERO_DOTNET = /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/;

function valorNumericoSeguroPorChave(chave: string): number {
  const k = chave.toLowerCase();
  if (k.includes("midi")) return 60;
  if (k.includes("oitava")) return 4;
  if (k.includes("hz") || k.includes("frequencia")) return 440;
  if (k.includes("classesonora") || k.includes("semitons") || k.includes("distancia")) return 0;
  if (k.includes("inicio")) return 0.5;
  if (k.includes("fim")) return 1.5;
  if (
    k === "id" ||
    k.includes("idsolicitado") ||
    k.includes("versao") ||
    k.includes("quantidade") ||
    k.includes("total") ||
    k.includes("indice")
  ) {
    return 1;
  }
  return 0;
}

function clampPorChave(chave: string, num: number): number {
  const k = chave.toLowerCase();
  if (k.includes("midi")) return Math.max(0, Math.min(127, Math.trunc(num)));
  if (k.includes("oitava")) return Math.max(0, Math.min(8, Math.trunc(num)));
  if (k.includes("classesonora") || k.includes("semitons") || k.includes("distancia")) {
    return Math.max(0, Math.min(11, Math.trunc(num)));
  }
  if (k === "status") return 400;
  if (
    k === "id" ||
    k.includes("idsolicitado") ||
    k.includes("versao") ||
    k.includes("quantidade") ||
    k.includes("total") ||
    k.includes("indice")
  ) {
    return Math.max(0, Math.min(999, Math.trunc(num)));
  }
  if (!Number.isFinite(num)) return 0;
  return num;
}

/**
 * Normaliza mocks gerados pelo `@kubb/plugin-faker` para o contrato `.NET` OpenAPI 3.1.1,
 * corrigindo strings geradas por `fromRegExp` e mantendo inteiros dentro dos limites do Zod/Valibot.
 */
export function normalizarPayloadDotNet(valor: unknown, chave = ""): unknown {
  if (valor === undefined || valor === null) return valor;
  if (typeof valor === "bigint") return String(valor);
  if (typeof Blob !== "undefined" && valor instanceof Blob) return valor;
  if (Array.isArray(valor)) {
    return valor.map((item) => normalizarPayloadDotNet(item, chave));
  }
  if (typeof valor === "number") {
    return clampPorChave(chave, valor);
  }
  if (typeof valor === "string") {
    const k = chave.toLowerCase();
    const pareceCampoNumerico =
      k.includes("midi") ||
      k.includes("oitava") ||
      k.includes("hz") ||
      k.includes("frequencia") ||
      k.includes("versao") ||
      k === "id" ||
      k.includes("idsolicitado") ||
      k.includes("quantidade") ||
      k.includes("total") ||
      k.includes("indice") ||
      k.includes("classesonora") ||
      k.includes("semitons") ||
      k.includes("distancia") ||
      k.includes("inicio") ||
      k.includes("fim") ||
      k === "status" ||
      k.includes("cents") ||
      k.includes("desvio");

    if (pareceCampoNumerico && !REGEX_NUMERO_DOTNET.test(valor)) {
      return valorNumericoSeguroPorChave(chave);
    }
    if (valor.includes("(?:") || valor.includes("[0-9]")) {
      return valorNumericoSeguroPorChave(chave);
    }
    return valor;
  }
  if (typeof valor === "object") {
    const entrada = valor as Record<string, unknown>;
    const saida: Record<string, unknown> = {};
    for (const [prop, val] of Object.entries(entrada)) {
      saida[prop] =
        val === undefined && prop === "bruto" ? null : normalizarPayloadDotNet(val, prop);
    }
    return saida;
  }
  return valor;
}

function criarWavSintetico(): File {
  const buffer = new ArrayBuffer(44);
  const view = new DataView(buffer);
  const escrever = (offset: number, texto: string) => {
    for (let i = 0; i < texto.length; i += 1) {
      view.setUint8(offset + i, texto.charCodeAt(i));
    }
  };
  escrever(0, "RIFF");
  view.setUint32(4, 36, true);
  escrever(8, "WAVE");
  escrever(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 44100, true);
  view.setUint32(28, 88200, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  escrever(36, "data");
  view.setUint32(40, 0, true);
  return new File([buffer], "amostra-kubb.wav", { type: "audio/wav" });
}

function pascalParaCamel(nome: string): string {
  return nome.charAt(0).toLowerCase() + nome.slice(1);
}

const NOMES_SCHEMAS = NOMES_SCHEMAS_OPENAPI;

export const INVENTARIO_SCHEMAS: readonly SchemaInventario[] = NOMES_SCHEMAS.map((nome) => {
  const chaveSchema = `${pascalParaCamel(nome)}Schema`;
  const chaveFaker = `create${nome}`;

  const schemaZod = (kubbZod as Record<string, z.ZodTypeAny>)[chaveSchema];
  const schemaValibot = (kubbValibot as Record<string, v.BaseSchema<unknown, unknown, v.BaseIssue<unknown>>>)[
    chaveSchema
  ];
  const fabricaFaker = (kubbMocks as Record<string, () => unknown>)[chaveFaker];

  const validarZod = (valor: unknown): ResultadoValidacaoSchema => {
    if (!schemaZod) {
      return { ok: false, mensagem: `Schema ${chaveSchema} não encontrado no Zod.` };
    }
    const res = schemaZod.safeParse(valor);
    if (res.success) {
      return {
        ok: true,
        mensagem: `Válido segundo ${chaveSchema} (Zod v4)`,
        detalhes:
          valor instanceof Blob
            ? `Blob (${valor.size} bytes, ${valor.type || "binário"})`
            : jsonSeguro(res.data, null, 2),
      };
    }
    return {
      ok: false,
      mensagem: `Falha Zod (${res.error.issues.length} ocorrência(s))`,
      detalhes: res.error.issues
        .map((issue) => `${issue.path.join(".") || "(raiz)"}: ${issue.message}`)
        .join("\n"),
    };
  };

  const validarValibot = (valor: unknown): ResultadoValidacaoSchema => {
    if (!schemaValibot) {
      return { ok: false, mensagem: `Schema ${chaveSchema} não encontrado no Valibot.` };
    }
    const res = v.safeParse(schemaValibot, valor);
    if (res.success) {
      return {
        ok: true,
        mensagem: `Válido segundo ${chaveSchema} (Valibot v1)`,
        detalhes:
          valor instanceof Blob
            ? `Blob (${valor.size} bytes, ${valor.type || "binário"})`
            : jsonSeguro(res.output, null, 2),
      };
    }
    return {
      ok: false,
      mensagem: `Falha Valibot (${res.issues.length} ocorrência(s))`,
      detalhes: res.issues
        .map((issue) => `${issue.path?.map((p) => String(p.key)).join(".") || "(raiz)"}: ${issue.message}`)
        .join("\n"),
    };
  };

  const item: SchemaInventario = {
    nome,
    chaveZod: chaveSchema,
    chaveValibot: chaveSchema,
    chaveFaker,
    isBinary: nome === "IFormFile",
    temValidonce: nome === "NotaTranscrita",
    gerarMock: () => {
      if (!fabricaFaker) return undefined;
      return normalizarPayloadDotNet(fabricaFaker(), nome);
    },
    validarZod,
    validarValibot,
  };

  if (nome === "NotaTranscrita") {
    item.validarValidonce = (valor: unknown): ResultadoValidacaoSchema => {
      const res = validonceNotaTranscritaSchema.safeParse(valor);
      if (res.success) {
        return {
          ok: true,
          mensagem: "Válido com regra x-validonce (inicio <= fim)",
          detalhes: jsonSeguro(res.data, null, 2),
        };
      }
      return {
        ok: false,
        mensagem: `Rejeitado pelo Validonce (${res.error.issues.length} ocorrência)`,
        detalhes: res.error.issues
          .map((issue) => `${issue.path.join(".") || "(raiz)"}: ${issue.message}`)
          .join("\n"),
      };
    };
  }

  return item;
});

function criarSpecEndpoint(
  config: Omit<EndpointInventario, "exports" | "gerarRespostaMock200">,
): EndpointInventario {
  const base = String(config.id);
  const pascal = base.charAt(0).toUpperCase() + base.slice(1);
  const jsonMockKey = `create${pascal}Status200Json`;
  const respMockKey = `create${pascal}Response`;

  return {
    ...config,
    exports: {
      ts: pascal,
      fetch: base,
      ky: base,
      reactQuery: config.metodo === "GET" ? `use${pascal}` : `use${pascal}`,
      msw: `${base}Handler`,
      faker: jsonMockKey,
      zod: `${base}ResponseSchema`,
      valibot: `${base}ResponseSchema`,
      mcp: `${base}Handler`,
    },
    gerarRespostaMock200: () => {
      const fnJson = (kubbMocks as Record<string, () => unknown>)[jsonMockKey];
      const fnResp = (kubbMocks as Record<string, () => unknown>)[respMockKey];
      const bruto = fnJson ? fnJson() : fnResp ? fnResp() : {};
      return normalizarPayloadDotNet(bruto, base);
    },
  };
}

const ENDPOINTS_MANUAIS: readonly EndpointInventario[] = [
  criarSpecEndpoint({
    id: "getApiHarmoniaV1Status",
    metodo: "GET",
    caminho: "/api/harmonia/v1/status",
    dominio: "Harmonia",
    resumo: "Consultar prontidão dos motores",
    semParametros: true,
    parametros: [],
  }),
  criarSpecEndpoint({
    id: "postApiHarmoniaV1Analises",
    metodo: "POST",
    caminho: "/api/harmonia/v1/analises",
    dominio: "Harmonia",
    resumo: "Reconhecer acordes e transcrever notas de um WAV",
    parametros: [
      {
        nome: "audio",
        local: "body",
        tipo: "file",
        obrigatorio: true,
        valorPadrao: "amostra-kubb.wav",
        descricao: "Arquivo WAV PCM (campo multipart audio)",
      },
    ],
  }),
  criarSpecEndpoint({
    id: "getApiV1Notas",
    metodo: "GET",
    caminho: "/api/v1/notas",
    dominio: "Notas",
    resumo: "N01 — Consultar notas com filtros combinados",
    parametros: [
      { nome: "Nome", local: "query", tipo: "string", valorPadrao: "" },
      { nome: "Cifra", local: "query", tipo: "string", valorPadrao: "C4" },
      { nome: "Midi", local: "query", tipo: "number", valorPadrao: "" },
      { nome: "MidiInicial", local: "query", tipo: "number", valorPadrao: "" },
      { nome: "MidiFinal", local: "query", tipo: "number", valorPadrao: "" },
      { nome: "Oitava", local: "query", tipo: "number", valorPadrao: "" },
      { nome: "SomentePrincipais", local: "query", tipo: "boolean", valorPadrao: "" },
      { nome: "SomenteNaturais", local: "query", tipo: "boolean", valorPadrao: "" },
      { nome: "Acidente", local: "query", tipo: "string", valorPadrao: "" },
      { nome: "ReferenciaHz", local: "query", tipo: "number", valorPadrao: "440" },
    ],
  }),
  criarSpecEndpoint({
    id: "getApiV1NotasId",
    metodo: "GET",
    caminho: "/api/v1/notas/{id}",
    dominio: "Notas",
    resumo: "N02 — Obter nota por ID",
    parametros: [
      { nome: "id", local: "path", tipo: "number", obrigatorio: true, valorPadrao: "60" },
      { nome: "referenciaHz", local: "query", tipo: "number", valorPadrao: "440" },
    ],
  }),
  criarSpecEndpoint({
    id: "getApiV1NotasPorCifra",
    metodo: "GET",
    caminho: "/api/v1/notas/por-cifra",
    dominio: "Notas",
    resumo: "N03 — Consultar notas pela grafia exata (cifra)",
    parametros: [
      { nome: "cifra", local: "query", tipo: "string", valorPadrao: "C" },
      { nome: "oitava", local: "query", tipo: "number", valorPadrao: "4" },
      { nome: "referenciaHz", local: "query", tipo: "number", valorPadrao: "440" },
    ],
  }),
  criarSpecEndpoint({
    id: "getApiV1NotasPorNome",
    metodo: "GET",
    caminho: "/api/v1/notas/por-nome",
    dominio: "Notas",
    resumo: "N04 — Consultar notas pela nomenclatura exata (nome)",
    parametros: [
      { nome: "nome", local: "query", tipo: "string", valorPadrao: "Dó" },
      { nome: "oitava", local: "query", tipo: "number", valorPadrao: "4" },
      { nome: "referenciaHz", local: "query", tipo: "number", valorPadrao: "440" },
    ],
  }),
  criarSpecEndpoint({
    id: "getApiV1NotasMidiMidi",
    metodo: "GET",
    caminho: "/api/v1/notas/midi/{midi}",
    dominio: "Notas",
    resumo: "N05 — Obter nota principal e todas as representações de um MIDI",
    parametros: [
      { nome: "midi", local: "path", tipo: "number", obrigatorio: true, valorPadrao: "60" },
      { nome: "referenciaHz", local: "query", tipo: "number", valorPadrao: "440" },
    ],
  }),
  criarSpecEndpoint({
    id: "getApiV1NotasMidiMidiPrincipal",
    metodo: "GET",
    caminho: "/api/v1/notas/midi/{midi}/principal",
    dominio: "Notas",
    resumo: "N06 — Obter a nota principal de um MIDI",
    parametros: [
      { nome: "midi", local: "path", tipo: "number", obrigatorio: true, valorPadrao: "60" },
      { nome: "referenciaHz", local: "query", tipo: "number", valorPadrao: "440" },
    ],
  }),
  criarSpecEndpoint({
    id: "getApiV1NotasOitavaOitava",
    metodo: "GET",
    caminho: "/api/v1/notas/oitava/{oitava}",
    dominio: "Notas",
    resumo: "N07 — Consultar notas por oitava escrita",
    parametros: [
      { nome: "oitava", local: "path", tipo: "number", obrigatorio: true, valorPadrao: "4" },
      { nome: "referenciaHz", local: "query", tipo: "number", valorPadrao: "440" },
    ],
  }),
  criarSpecEndpoint({
    id: "getApiV1NotasPrincipais",
    metodo: "GET",
    caminho: "/api/v1/notas/principais",
    dominio: "Notas",
    resumo: "N08 — Listar representações principais (ID 0–127)",
    parametros: [
      { nome: "midiInicial", local: "query", tipo: "number", valorPadrao: "60" },
      { nome: "midiFinal", local: "query", tipo: "number", valorPadrao: "72" },
      { nome: "referenciaHz", local: "query", tipo: "number", valorPadrao: "440" },
    ],
  }),
  criarSpecEndpoint({
    id: "getApiV1NotasEnarmonicas",
    metodo: "GET",
    caminho: "/api/v1/notas/enarmonicas",
    dominio: "Notas",
    resumo: "N09 — Listar grafias enarmônicas adicionais (ID >= 128)",
    parametros: [
      { nome: "midiInicial", local: "query", tipo: "number", valorPadrao: "60" },
      { nome: "midiFinal", local: "query", tipo: "number", valorPadrao: "72" },
      { nome: "referenciaHz", local: "query", tipo: "number", valorPadrao: "440" },
    ],
  }),
  criarSpecEndpoint({
    id: "getApiV1NotasIdEnarmonias",
    metodo: "GET",
    caminho: "/api/v1/notas/{id}/enarmonias",
    dominio: "Notas",
    resumo: "N10 — Listar outras grafias do mesmo MIDI (excluindo o ID consultado)",
    parametros: [
      { nome: "id", local: "path", tipo: "number", obrigatorio: true, valorPadrao: "61" },
      { nome: "referenciaHz", local: "query", tipo: "number", valorPadrao: "440" },
    ],
  }),
  criarSpecEndpoint({
    id: "getApiV1NotasIdOutrasOitavas",
    metodo: "GET",
    caminho: "/api/v1/notas/{id}/outras-oitavas",
    dominio: "Notas",
    resumo: "N11 — Listar a mesma cifra nas demais oitavas",
    parametros: [
      { nome: "id", local: "path", tipo: "number", obrigatorio: true, valorPadrao: "60" },
      { nome: "referenciaHz", local: "query", tipo: "number", valorPadrao: "440" },
    ],
  }),
  criarSpecEndpoint({
    id: "getApiV1NotasIdVizinhas",
    metodo: "GET",
    caminho: "/api/v1/notas/{id}/vizinhas",
    dominio: "Notas",
    resumo: "N12 — Obter alturas vizinhas abaixo e acima por distância MIDI",
    parametros: [
      { nome: "id", local: "path", tipo: "number", obrigatorio: true, valorPadrao: "60" },
      { nome: "quantidade", local: "query", tipo: "number", valorPadrao: "2" },
      { nome: "referenciaHz", local: "query", tipo: "number", valorPadrao: "440" },
    ],
  }),
  criarSpecEndpoint({
    id: "getApiV1NotasIdFrequencia",
    metodo: "GET",
    caminho: "/api/v1/notas/{id}/frequencia",
    dominio: "Notas",
    resumo: "N13 — Calcular frequência da nota na referência solicitada",
    parametros: [
      { nome: "id", local: "path", tipo: "number", obrigatorio: true, valorPadrao: "69" },
      { nome: "referenciaHz", local: "query", tipo: "number", valorPadrao: "440" },
    ],
  }),
  criarSpecEndpoint({
    id: "getApiV1NotasIdDeslocamento",
    metodo: "GET",
    caminho: "/api/v1/notas/{id}/deslocamento",
    dominio: "Notas",
    resumo: "N14 — Calcular deslocamento cromático em semitons a partir da nota",
    parametros: [
      { nome: "id", local: "path", tipo: "number", obrigatorio: true, valorPadrao: "60" },
      { nome: "semitons", local: "query", tipo: "number", valorPadrao: "7" },
      { nome: "referenciaHz", local: "query", tipo: "number", valorPadrao: "440" },
    ],
  }),
  criarSpecEndpoint({
    id: "getApiV1NotasPorFrequencia",
    metodo: "GET",
    caminho: "/api/v1/notas/por-frequencia",
    dominio: "Notas",
    resumo: "N15 — Identificar nota temperada mais próxima de uma frequência",
    parametros: [
      { nome: "hz", local: "query", tipo: "number", valorPadrao: "440" },
      { nome: "referenciaHz", local: "query", tipo: "number", valorPadrao: "440" },
    ],
  }),
  criarSpecEndpoint({
    id: "getApiV1NotasClassesSonoras",
    metodo: "GET",
    caminho: "/api/v1/notas/classes-sonoras",
    dominio: "Notas",
    resumo: "N16 — Listar os 12 grupos de classes sonoras (0–11)",
    semParametros: true,
    parametros: [],
  }),
  criarSpecEndpoint({
    id: "getApiV1NotasOitavas",
    metodo: "GET",
    caminho: "/api/v1/notas/oitavas",
    dominio: "Notas",
    resumo: "N17 — Listar oitavas escritas distintas disponíveis",
    semParametros: true,
    parametros: [],
  }),
  criarSpecEndpoint({
    id: "getApiV1NotasComparar",
    metodo: "GET",
    caminho: "/api/v1/notas/comparar",
    dominio: "Notas",
    resumo: "N18 — Comparar identidade escrita e sonora entre duas notas",
    parametros: [
      { nome: "notaInicialId", local: "query", tipo: "number", valorPadrao: "60" },
      { nome: "notaFinalId", local: "query", tipo: "number", valorPadrao: "67" },
      { nome: "referenciaHz", local: "query", tipo: "number", valorPadrao: "440" },
    ],
  }),
  criarSpecEndpoint({
    id: "postApiV1NotasLote",
    metodo: "POST",
    caminho: "/api/v1/notas/lote",
    dominio: "Notas",
    resumo: "N19 — Consultar notas em lote preservando ordem e ausências",
    parametros: [
      {
        nome: "body",
        local: "body",
        tipo: "json",
        obrigatorio: true,
        valorPadrao: jsonSeguro({ ids: [60, 64, 67], referenciaHz: 440 }, null, 2),
      },
    ],
  }),
];

const MAPA_ENDPOINTS_MANUAIS = new Map(ENDPOINTS_MANUAIS.map((ep) => [String(ep.id), ep]));

export const INVENTARIO_ENDPOINTS: readonly EndpointInventario[] = ROTAS_OPENAPI.map(
  (rota) =>
    MAPA_ENDPOINTS_MANUAIS.get(rota.id) ??
    criarSpecEndpoint({
      id: rota.id as keyof typeof kubbClients,
      metodo: rota.metodo,
      caminho: rota.caminho,
      dominio: rota.dominio,
      resumo: rota.resumo,
      semParametros: rota.semParametros,
      parametros: rota.parametros,
    }),
);

const HANDLERS_MCP_GLOB = Object.fromEntries(
  Object.entries(
    import.meta.glob<Record<string, (...args: any[]) => Promise<unknown>>>(
      "../../api/kubb-mcp/mcp/*.ts",
      { eager: true },
    ),
  ).flatMap(([arquivo, modulo]) => {
    const id = arquivo.split("/").pop()!.replace(/\.ts$/, "");
    const handler = modulo[`${id}Handler`];
    return handler ? [[id, handler] as const] : [];
  }),
) as Record<string, (...args: any[]) => Promise<unknown>>;

const HANDLERS_MCP: Record<string, (...args: any[]) => Promise<unknown>> = {
  ...HANDLERS_MCP_GLOB,
  getApiHarmoniaV1Status: mcpGetApiHarmoniaV1Status,
  postApiHarmoniaV1Analises: mcpPostApiHarmoniaV1Analises,
  getApiV1Notas: mcpGetApiV1Notas,
  getApiV1NotasId: mcpGetApiV1NotasId,
  getApiV1NotasPorCifra: mcpGetApiV1NotasPorCifra,
  getApiV1NotasPorNome: mcpGetApiV1NotasPorNome,
  getApiV1NotasMidiMidi: mcpGetApiV1NotasMidiMidi,
  getApiV1NotasMidiMidiPrincipal: mcpGetApiV1NotasMidiMidiPrincipal,
  getApiV1NotasOitavaOitava: mcpGetApiV1NotasOitavaOitava,
  getApiV1NotasPrincipais: mcpGetApiV1NotasPrincipais,
  getApiV1NotasEnarmonicas: mcpGetApiV1NotasEnarmonicas,
  getApiV1NotasIdEnarmonias: mcpGetApiV1NotasIdEnarmonias,
  getApiV1NotasIdOutrasOitavas: mcpGetApiV1NotasIdOutrasOitavas,
  getApiV1NotasIdVizinhas: mcpGetApiV1NotasIdVizinhas,
  getApiV1NotasIdFrequencia: mcpGetApiV1NotasIdFrequencia,
  getApiV1NotasIdDeslocamento: mcpGetApiV1NotasIdDeslocamento,
  getApiV1NotasPorFrequencia: mcpGetApiV1NotasPorFrequencia,
  getApiV1NotasClassesSonoras: mcpGetApiV1NotasClassesSonoras,
  getApiV1NotasOitavas: mcpGetApiV1NotasOitavas,
  getApiV1NotasComparar: mcpGetApiV1NotasComparar,
  postApiV1NotasLote: mcpPostApiV1NotasLote,
};

export function valoresIniciaisEndpoint(endpoint: EndpointInventario): Record<string, string> {
  const mapa: Record<string, string> = {};
  for (const param of endpoint.parametros) {
    mapa[param.nome] = param.valorPadrao;
  }
  return mapa;
}

export function montarOpcoesEndpoint(
  endpoint: EndpointInventario,
  valores: Record<string, string>,
  arquivoWav?: File | null,
): { path?: Record<string, unknown>; query?: Record<string, unknown>; body?: unknown } {
  const pathObj: Record<string, unknown> = {};
  const queryObj: Record<string, unknown> = {};
  let bodyVal: unknown = undefined;

  for (const param of endpoint.parametros) {
    const bruto = (valores[param.nome] ?? param.valorPadrao).trim();

    if (param.local === "body") {
      if (param.tipo === "file") {
        bodyVal = { audio: arquivoWav ?? criarWavSintetico() };
      } else if (param.tipo === "json") {
        bodyVal = bruto ? JSON.parse(bruto) : null;
      } else {
        bodyVal = bruto;
      }
      continue;
    }

    if (!bruto && !param.obrigatorio) continue;

    let convertido: unknown = bruto;
    if (param.tipo === "number") {
      const n = Number(bruto);
      convertido = Number.isFinite(n) ? n : 0;
    } else if (param.tipo === "boolean") {
      if (bruto === "true") convertido = true;
      else if (bruto === "false") convertido = false;
      else continue;
    }

    if (param.local === "path") {
      pathObj[param.nome] = convertido;
    } else if (param.local === "query") {
      queryObj[param.nome] = convertido;
    }
  }

  const resultado: { path?: Record<string, unknown>; query?: Record<string, unknown>; body?: unknown } = {};
  if (Object.keys(pathObj).length > 0) resultado.path = pathObj;
  if (Object.keys(queryObj).length > 0) resultado.query = queryObj;
  if (bodyVal !== undefined) resultado.body = bodyVal;
  return resultado;
}

function criarTransportSimulado(endpoint: EndpointInventario) {
  const payload = endpoint.gerarRespostaMock200();
  return async (req: { url: string; method: string }) => {
    const webResponse = new Response(jsonSeguro(payload), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
    return {
      webResponse,
      request: new Request(req.url, { method: req.method }),
      response: webResponse,
    };
  };
}

export async function executarViaFetch(
  endpoint: EndpointInventario,
  valores: Record<string, string>,
  opcoesExec: { baseURL: string; modo: ModoExecucaoEndpoint; arquivoWav?: File | null },
): Promise<ResultadoExecucaoLib> {
  const inicio = performance.now();
  try {
    const cliente =
      opcoesExec.modo === "simulado"
        ? createFetch({ baseURL: opcoesExec.baseURL, transport: criarTransportSimulado(endpoint) })
        : createFetch({ baseURL: opcoesExec.baseURL });

    const fn = (kubbClients as Record<string, (opts: any) => Promise<any>>)[endpoint.id];
    const params = montarOpcoesEndpoint(endpoint, valores, opcoesExec.arquivoWav);
    const res = await fn({ ...params, client: cliente });
    return {
      lib: "@kubb/plugin-fetch",
      ok: true,
      modo: opcoesExec.modo,
      statusCodigo: res.response?.status ?? 200,
      resumo: `HTTP ${res.response?.status ?? 200} via Fetch + Zod`,
      duracaoMs: Number((performance.now() - inicio).toFixed(2)),
      corpo: jsonSeguro(res.data, null, 2),
    };
  } catch (erro) {
    return {
      lib: "@kubb/plugin-fetch",
      ok: false,
      modo: opcoesExec.modo,
      statusCodigo: null,
      resumo: "Erro ao executar Fetch + Zod",
      duracaoMs: Number((performance.now() - inicio).toFixed(2)),
      corpo: erro instanceof Error ? erro.message : String(erro),
    };
  }
}

export async function executarViaKy(
  endpoint: EndpointInventario,
  valores: Record<string, string>,
  opcoesExec: { baseURL: string; modo: ModoExecucaoEndpoint; arquivoWav?: File | null },
): Promise<ResultadoExecucaoLib> {
  const inicio = performance.now();
  try {
    const cliente =
      opcoesExec.modo === "simulado"
        ? createKy({ baseURL: opcoesExec.baseURL, transport: criarTransportSimulado(endpoint) })
        : createKy({ baseURL: opcoesExec.baseURL });

    const fn = (kubbKyClients as Record<string, (opts: any) => Promise<any>>)[endpoint.id];
    const params = montarOpcoesEndpoint(endpoint, valores, opcoesExec.arquivoWav);
    const res = await fn({ ...params, client: cliente });
    return {
      lib: "@kubb/plugin-ky",
      ok: true,
      modo: opcoesExec.modo,
      statusCodigo: res.response?.status ?? 200,
      resumo: `HTTP ${res.response?.status ?? 200} via Ky + Valibot`,
      duracaoMs: Number((performance.now() - inicio).toFixed(2)),
      corpo: jsonSeguro(res.data, null, 2),
    };
  } catch (erro) {
    return {
      lib: "@kubb/plugin-ky",
      ok: false,
      modo: opcoesExec.modo,
      statusCodigo: null,
      resumo: "Erro ao executar Ky + Valibot",
      duracaoMs: Number((performance.now() - inicio).toFixed(2)),
      corpo: erro instanceof Error ? erro.message : String(erro),
    };
  }
}

export async function executarViaReactQuery(
  endpoint: EndpointInventario,
  valores: Record<string, string>,
  queryClient: QueryClient,
  opcoesExec: { baseURL: string; modo: ModoExecucaoEndpoint; arquivoWav?: File | null },
): Promise<ResultadoExecucaoLib> {
  const inicio = performance.now();
  try {
    const cliente =
      opcoesExec.modo === "simulado"
        ? createFetch({ baseURL: opcoesExec.baseURL, transport: criarTransportSimulado(endpoint) })
        : createFetch({ baseURL: opcoesExec.baseURL });
    const params = montarOpcoesEndpoint(endpoint, valores, opcoesExec.arquivoWav);

    if (endpoint.metodo === "GET") {
      const queryOptionsFn = (kubbHooks as Record<string, (...args: any[]) => any>)[
        `${endpoint.id}QueryOptions`
      ];
      const qOpts = endpoint.semParametros
        ? queryOptionsFn({ client: cliente })
        : queryOptionsFn(params, { client: cliente });
      const data = await queryClient.fetchQuery({ ...qOpts, staleTime: 0 });
      return {
        lib: "@kubb/plugin-react-query",
        ok: true,
        modo: opcoesExec.modo,
        statusCodigo: 200,
        resumo: "Query executada com cache TanStack Query",
        duracaoMs: Number((performance.now() - inicio).toFixed(2)),
        meta: `queryKey: ${jsonSeguro(qOpts.queryKey)}`,
        corpo: jsonSeguro(data, null, 2),
      };
    }

    const mutationOptionsFn = (kubbHooks as Record<string, (cfg?: any) => any>)[
      `${endpoint.id}MutationOptions`
    ];
    const mOpts = mutationOptionsFn({ client: cliente });
    const data = await mOpts.mutationFn(params);
    return {
      lib: "@kubb/plugin-react-query",
      ok: true,
      modo: opcoesExec.modo,
      statusCodigo: 200,
      resumo: "Mutation executada via mutationOptions",
      duracaoMs: Number((performance.now() - inicio).toFixed(2)),
      meta: `mutationKey: ${jsonSeguro(mOpts.mutationKey)}`,
      corpo: jsonSeguro(data, null, 2),
    };
  } catch (erro) {
    return {
      lib: "@kubb/plugin-react-query",
      ok: false,
      modo: opcoesExec.modo,
      statusCodigo: null,
      resumo: "Erro ao executar TanStack Query",
      duracaoMs: Number((performance.now() - inicio).toFixed(2)),
      corpo: erro instanceof Error ? erro.message : String(erro),
    };
  }
}

export async function executarViaMsw(endpoint: EndpointInventario): Promise<ResultadoExecucaoLib> {
  const inicio = performance.now();
  try {
    const fnResp = (kubbMsw as unknown as Record<string, (data?: unknown) => Response>)[
      `${endpoint.id}HandlerResponse200`
    ];
    const payload = endpoint.gerarRespostaMock200();
    const resp = fnResp(payload);
    const texto = await resp.text();
    return {
      lib: "@kubb/plugin-msw",
      ok: true,
      modo: "local",
      statusCodigo: resp.status,
      resumo: `Handler MSW HTTP ${resp.status}`,
      duracaoMs: Number((performance.now() - inicio).toFixed(2)),
      meta: `Content-Type: ${resp.headers.get("Content-Type") ?? "application/json"}`,
      corpo: jsonSeguro(JSON.parse(texto), null, 2),
    };
  } catch (erro) {
    return {
      lib: "@kubb/plugin-msw",
      ok: false,
      modo: "local",
      statusCodigo: null,
      resumo: "Erro no helper MSW",
      duracaoMs: Number((performance.now() - inicio).toFixed(2)),
      corpo: erro instanceof Error ? erro.message : String(erro),
    };
  }
}

export async function executarViaMcp(
  endpoint: EndpointInventario,
  valores: Record<string, string>,
  opcoesExec: { baseURL: string; modo: ModoExecucaoEndpoint; arquivoWav?: File | null },
): Promise<ResultadoExecucaoLib> {
  const inicio = performance.now();
  const controller = new AbortController();
  const ctx = { mcpReq: { signal: controller.signal } } as ServerContext;

  // Os handlers MCP gerados fazem JSON.stringify do corpo validado; campos int64 (bigint) do
  // contrato .NET exigem um toJSON temporário para serem serializáveis durante a execução.
  const protoBigInt = BigInt.prototype as unknown as { toJSON?: () => string };
  const toJsonOriginal = protoBigInt.toJSON;
  protoBigInt.toJSON = function toJSON(this: bigint) {
    return this.toString();
  };

  try {
    mcpClient.setConfig(
      opcoesExec.modo === "simulado"
        ? { baseURL: opcoesExec.baseURL, transport: criarTransportSimulado(endpoint) as any }
        : { baseURL: opcoesExec.baseURL, transport: defaultMcpTransport },
    );

    const handler = HANDLERS_MCP[endpoint.id];
    const params = montarOpcoesEndpoint(endpoint, valores, opcoesExec.arquivoWav);
    const resultado = endpoint.semParametros
      ? await handler(ctx)
      : await handler(params, ctx);

    return {
      lib: "@kubb/plugin-mcp",
      ok: true,
      modo: opcoesExec.modo,
      statusCodigo: 200,
      resumo: "CallToolResult OK",
      duracaoMs: Number((performance.now() - inicio).toFixed(2)),
      corpo: jsonSeguro(resultado, null, 2),
    };
  } catch (erro) {
    return {
      lib: "@kubb/plugin-mcp",
      ok: false,
      modo: opcoesExec.modo,
      statusCodigo: null,
      resumo: "Erro ao executar tool MCP",
      duracaoMs: Number((performance.now() - inicio).toFixed(2)),
      corpo: erro instanceof Error ? erro.message : String(erro),
    };
  } finally {
    if (toJsonOriginal) protoBigInt.toJSON = toJsonOriginal;
    else delete protoBigInt.toJSON;
    mcpClient.setConfig({
      baseURL: opcoesExec.baseURL,
      transport: defaultMcpTransport,
    });
  }
}

export function validarRespostaEndpoint(endpoint: EndpointInventario): ResultadoExecucaoLib {
  const inicio = performance.now();
  const payload = endpoint.gerarRespostaMock200();
  const zodSchema = (kubbZod as Record<string, z.ZodTypeAny>)[`${endpoint.id}ResponseSchema`];
  const valibotSchema = (
    kubbValibot as Record<string, v.BaseSchema<unknown, unknown, v.BaseIssue<unknown>>>
  )[`${endpoint.id}ResponseSchema`];

  const resZod = zodSchema ? zodSchema.safeParse(payload) : { success: false };
  const resValibot = valibotSchema ? v.safeParse(valibotSchema, payload) : { success: false };
  const ok = Boolean(resZod.success && resValibot.success);

  return {
    lib: "Faker + Zod + Valibot",
    ok,
    modo: "local",
    statusCodigo: ok ? 200 : null,
    resumo: `Zod v4: ${resZod.success ? "OK" : "Falhou"} · Valibot: ${resValibot.success ? "OK" : "Falhou"}`,
    duracaoMs: Number((performance.now() - inicio).toFixed(2)),
    corpo: jsonSeguro(payload, null, 2),
  };
}

export function testarTodosSchemasZod(): ResultadoBateria {
  const inicio = performance.now();
  const detalhes = INVENTARIO_SCHEMAS.map((item) => {
    const res = item.validarZod(item.gerarMock());
    return { item: item.nome, ok: res.ok, mensagem: res.mensagem };
  });
  const aprovados = detalhes.filter((d) => d.ok).length;
  return {
    lib: "@kubb/plugin-zod",
    total: detalhes.length,
    aprovados,
    falhas: detalhes.length - aprovados,
    duracaoMs: Number((performance.now() - inicio).toFixed(2)),
    detalhes,
  };
}

export function testarTodosSchemasValibot(): ResultadoBateria {
  const inicio = performance.now();
  const detalhes = INVENTARIO_SCHEMAS.map((item) => {
    const res = item.validarValibot(item.gerarMock());
    return { item: item.nome, ok: res.ok, mensagem: res.mensagem };
  });
  const aprovados = detalhes.filter((d) => d.ok).length;
  return {
    lib: "@kubb/plugin-valibot",
    total: detalhes.length,
    aprovados,
    falhas: detalhes.length - aprovados,
    duracaoMs: Number((performance.now() - inicio).toFixed(2)),
    detalhes,
  };
}

export async function testarTodosEndpointsFetch(baseURL = "https://localhost:7174"): Promise<ResultadoBateria> {
  const inicio = performance.now();
  const detalhes: ResultadoBateria["detalhes"] = [];
  for (const ep of INVENTARIO_ENDPOINTS) {
    const res = await executarViaFetch(ep, valoresIniciaisEndpoint(ep), {
      baseURL,
      modo: "simulado",
    });
    detalhes.push({
      item: `${ep.metodo} ${ep.caminho}`,
      ok: res.ok,
      mensagem: res.ok ? res.resumo : `${res.resumo}: ${res.corpo}`,
    });
  }
  const aprovados = detalhes.filter((d) => d.ok).length;
  return {
    lib: "@kubb/plugin-fetch",
    total: detalhes.length,
    aprovados,
    falhas: detalhes.length - aprovados,
    duracaoMs: Number((performance.now() - inicio).toFixed(2)),
    detalhes,
  };
}

export async function testarTodosEndpointsKy(baseURL = "https://localhost:7174"): Promise<ResultadoBateria> {
  const inicio = performance.now();
  const detalhes: ResultadoBateria["detalhes"] = [];
  for (const ep of INVENTARIO_ENDPOINTS) {
    const res = await executarViaKy(ep, valoresIniciaisEndpoint(ep), {
      baseURL,
      modo: "simulado",
    });
    detalhes.push({
      item: `${ep.metodo} ${ep.caminho}`,
      ok: res.ok,
      mensagem: res.ok ? res.resumo : `${res.resumo}: ${res.corpo}`,
    });
  }
  const aprovados = detalhes.filter((d) => d.ok).length;
  return {
    lib: "@kubb/plugin-ky",
    total: detalhes.length,
    aprovados,
    falhas: detalhes.length - aprovados,
    duracaoMs: Number((performance.now() - inicio).toFixed(2)),
    detalhes,
  };
}

export async function testarTodosEndpointsReactQuery(
  queryClient: QueryClient,
  baseURL = "https://localhost:7174",
): Promise<ResultadoBateria> {
  const inicio = performance.now();
  const detalhes: ResultadoBateria["detalhes"] = [];
  for (const ep of INVENTARIO_ENDPOINTS) {
    const res = await executarViaReactQuery(ep, valoresIniciaisEndpoint(ep), queryClient, {
      baseURL,
      modo: "simulado",
    });
    detalhes.push({
      item: `${ep.metodo} ${ep.caminho}`,
      ok: res.ok,
      mensagem: res.ok ? res.resumo : `${res.resumo}: ${res.corpo}`,
    });
  }
  const aprovados = detalhes.filter((d) => d.ok).length;
  return {
    lib: "@kubb/plugin-react-query",
    total: detalhes.length,
    aprovados,
    falhas: detalhes.length - aprovados,
    duracaoMs: Number((performance.now() - inicio).toFixed(2)),
    detalhes,
  };
}

export async function testarTodosEndpointsMsw(): Promise<ResultadoBateria> {
  const inicio = performance.now();
  const detalhes: ResultadoBateria["detalhes"] = [];
  for (const ep of INVENTARIO_ENDPOINTS) {
    const res = await executarViaMsw(ep);
    detalhes.push({
      item: `${ep.metodo} ${ep.caminho}`,
      ok: res.ok,
      mensagem: res.ok ? res.resumo : `${res.resumo}: ${res.corpo}`,
    });
  }
  const aprovados = detalhes.filter((d) => d.ok).length;
  return {
    lib: "@kubb/plugin-msw",
    total: detalhes.length,
    aprovados,
    falhas: detalhes.length - aprovados,
    duracaoMs: Number((performance.now() - inicio).toFixed(2)),
    detalhes,
  };
}

export async function testarTodosEndpointsMcp(baseURL = "https://localhost:7174"): Promise<ResultadoBateria> {
  const inicio = performance.now();
  const detalhes: ResultadoBateria["detalhes"] = [];
  for (const ep of INVENTARIO_ENDPOINTS) {
    const res = await executarViaMcp(ep, valoresIniciaisEndpoint(ep), {
      baseURL,
      modo: "simulado",
    });
    detalhes.push({
      item: `${ep.metodo} ${ep.caminho}`,
      ok: res.ok,
      mensagem: res.ok ? res.resumo : `${res.resumo}: ${res.corpo}`,
    });
  }
  const aprovados = detalhes.filter((d) => d.ok).length;
  return {
    lib: "@kubb/plugin-mcp",
    total: detalhes.length,
    aprovados,
    falhas: detalhes.length - aprovados,
    duracaoMs: Number((performance.now() - inicio).toFixed(2)),
    detalhes,
  };
}

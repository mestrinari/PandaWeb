import { z } from "zod";
import type { SessaoAnotacoes } from "../anotacoes/contratos";
import type { EnvioPlano } from "../planos/api";

const progresso = z.object({ total: z.number().int(), concluidas: z.number().int(), pendentes: z.number().int(), percentual: z.number(), duracaoPlanejadaConhecidaSegundos: z.number().nullable(), itensSemDuracaoPlanejada: z.number().int(), duracaoRealConhecidaSegundos: z.number().nullable(), itensSemMedicao: z.number().int(), duracaoRelogioSegundos: z.number().nullable(), inconsistente: z.boolean() });
const resumo = z.object({ publicId: z.uuid(), planoPublicId: z.uuid(), tituloAtualPlano: z.string(), dataReferencia: z.string(), horarioPrevisto: z.string().nullable(), fusoHorario: z.string(), iniciadoEm: z.string().nullable(), finalizadoEm: z.string().nullable(), versao: z.string(), estado: z.enum(["PENDENTE", "EM_ANDAMENTO", "CONCLUIDA"]), progresso });
const atividade = z.object({ publicId: z.uuid(), planoAtividadePublicId: z.uuid(), exercicioPublicId: z.uuid().nullable(), exercicioDisponivel: z.boolean(), titulo: z.string(), descricao: z.string().nullable(), ordem: z.number().int(), duracaoPlanejadaSegundos: z.number().nullable(), duracaoRealSegundos: z.number().nullable(), bpmPlanejado: z.number().nullable(), bpmRealizado: z.number().nullable(), concluidoEm: z.string().nullable(), observacao: z.string().nullable() });
const detalhe = z.object({ sessao: resumo, criadoEm: z.string(), atividades: z.array(atividade) });
const ocorrencia = z.object({ planoPublicId: z.uuid(), tituloAtualPlano: z.string(), agendaPublicId: z.uuid().nullable(), dataReferencia: z.string(), horarioPrevisto: z.string().nullable(), fusoHorario: z.string(), sessaoPublicId: z.uuid().nullable(), estado: z.string(), previsao: z.boolean() });
export type SessaoExecucao = z.infer<typeof detalhe>;
export type ResumoSessao = z.infer<typeof resumo>;
export type AtividadeSessao = z.infer<typeof atividade>;
export type OcorrenciaEstudo = z.infer<typeof ocorrencia>;
export type EnvioSessao = EnvioPlano;
export class ErroSessao extends Error { constructor(readonly status: number, message: string) { super(message); } }
export function criarApiSessoes(sessao: SessaoAnotacoes, signal: AbortSignal) {
  async function request(rota: string, metodo = "GET", body?: unknown, envio?: EnvioSessao) {
    for (let tentativa = 0; tentativa < 2; tentativa++) {
      const headers: Record<string, string> = { Authorization: "Bearer " + await sessao.obterToken(tentativa === 1) };
      if (body !== undefined) headers["Content-Type"] = "application/json";
      if (envio) { headers["Idempotency-Key"] = envio.chave; if (envio.versao) headers["If-Match"] = '"' + envio.versao + '"'; }
      const response = await fetch(sessao.ambiente + "/api/v1/" + rota, { method: metodo, headers, signal, cache: "no-store", body: body === undefined ? undefined : JSON.stringify(body) });
      if (response.status === 401 && tentativa === 0) continue;
      if (!response.ok) { let mensagem = ""; try { const r = await response.json(); if (typeof r.mensagem === "string" && r.mensagem.length <= 500) mensagem = r.mensagem; } catch { /* sem envelope */ } throw new ErroSessao(response.status, response.status === 412 ? "A execução foi alterada. Suas medidas foram preservadas; releia a versão atual antes de uma nova intenção." : mensagem || "Operação não confirmada (" + response.status + ")."); }
      return response.json();
    }
    throw new ErroSessao(401, "Entre novamente com Google.");
  }
  return {
    historico: async (pagina: number, estado: string, inicio: string, fim: string, plano?: string) => { const q = new URLSearchParams({ pagina: String(pagina), estado }); if (inicio) q.set("dataInicio", inicio); if (fim) q.set("dataFim", fim); if (plano) q.set("planoPublicId", plano); return z.object({ itens: z.array(resumo), total: z.number().int(), pagina: z.number().int(), tamanho: z.number().int() }).parse(await request("sessoes-estudo?" + q)); },
    calendario: async (inicio: string, fim: string, plano?: string) => { const q = new URLSearchParams({ dataInicio: inicio, dataFim: fim }); if (plano) q.set("planoPublicId", plano); return z.object({ dataInicio: z.string(), dataFim: z.string(), itens: z.array(ocorrencia) }).parse(await request("estudos/calendario?" + q)); },
    obter: async (id: string) => detalhe.parse(await request("sessoes-estudo/" + id)),
    plano: async (id: string) => z.object({ plano: z.object({ publicId: z.uuid(), versao: z.string(), fusoHorario: z.string().nullable() }) }).parse(await request("planos-estudo/" + id)),
    enviar: async (envio: EnvioSessao) => z.object({ operacaoId: z.uuid(), recursoPublicId: z.uuid(), status: z.enum(["CRIADO", "OK"]) }).parse(await request(envio.rota, envio.metodo, envio.corpo, envio)),
  };
}

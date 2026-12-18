import type { Plano } from "../planos/api"
import type { SessaoExecucao } from "./api"

export function criarSessaoLocal(
  plano: Plano,
  publicId: string,
  data: string,
  fuso: string,
  agenda?: string | null,
): SessaoExecucao {
  const a = plano.atividades.map((x) => ({
    publicId: x.publicId,
    planoAtividadePublicId: x.publicId,
    exercicioPublicId: x.exercicioPublicId,
    exercicioDisponivel: x.exercicioDisponivel,
    titulo: x.titulo,
    descricao: x.descricao,
    ordem: x.ordem,
    duracaoPlanejadaSegundos: x.duracaoSegundos,
    duracaoRealSegundos: null,
    bpmPlanejado: x.bpm,
    bpmRealizado: null,
    concluidoEm: null,
    observacao: null,
  }))
  const metas = a.filter((x) => x.duracaoPlanejadaSegundos !== null)
  return {
    criadoEm: new Date().toISOString(),
    sessao: {
      publicId,
      planoPublicId: plano.plano.publicId,
      tituloAtualPlano: plano.plano.titulo,
      dataReferencia: data,
      horarioPrevisto: plano.agenda.find((x) => x.publicId === agenda)?.horario ?? null,
      fusoHorario: fuso,
      iniciadoEm: null,
      finalizadoEm: null,
      versao: "LOCAL",
      estado: "PENDENTE",
      progresso: {
        total: a.length,
        concluidas: 0,
        pendentes: a.length,
        percentual: 0,
        duracaoPlanejadaConhecidaSegundos: metas.length
          ? metas.reduce((s, x) => s + x.duracaoPlanejadaSegundos!, 0)
          : null,
        itensSemDuracaoPlanejada: a.length - metas.length,
        duracaoRealConhecidaSegundos: null,
        itensSemMedicao: a.length,
        duracaoRelogioSegundos: null,
        inconsistente: a.length === 0,
      },
    },
    atividades: a,
  }
}

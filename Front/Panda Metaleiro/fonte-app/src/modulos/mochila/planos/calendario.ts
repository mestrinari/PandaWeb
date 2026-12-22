import type { Plano } from "./api"

export type PrevisaoAgenda = {
  chave: string
  planoPublicId: string
  agendaPublicId: string
  titulo: string
  data: string
  horario: string | null
  fusoHorario: string
}
/** Expande datas locais. Nao converte slots em instantes nem cria sessoes. */
export function expandirAgenda(planos: Plano[], inicio: string, dias: number): PrevisaoAgenda[] {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(inicio) ||
    inicio.startsWith("0000") ||
    !Number.isInteger(dias) ||
    dias < 1 ||
    dias > 92
  )
    throw new Error("Informe data válida e período de 1 a 92 dias.")
  const date = new Date(inicio + "T12:00:00Z")
  if (Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== inicio)
    throw new Error("Data inválida.")
  const result: PrevisaoAgenda[] = []
  for (let i = 0; i < dias; i++, date.setUTCDate(date.getUTCDate() + 1)) {
    if (date.getUTCFullYear() > 9999) throw new Error("Período excede o limite de datas.")
    const data = date.toISOString().slice(0, 10)
    const dia = date.getUTCDay() || 7
    for (const p of planos) {
      if (
        !p.plano.ativo ||
        p.plano.arquivadoEm ||
        p.plano.tipoPlanoId !== 3 ||
        !p.plano.fusoHorario ||
        (p.plano.dataInicio && data < p.plano.dataInicio) ||
        (p.plano.dataFim && data > p.plano.dataFim)
      )
        continue
      for (const s of p.agenda)
        if (s.ativo && s.diaSemana === dia)
          result.push({
            chave: [p.plano.publicId, s.publicId, data].join("/"),
            planoPublicId: p.plano.publicId,
            agendaPublicId: s.publicId,
            titulo: p.plano.titulo,
            data,
            horario: s.horario,
            fusoHorario: p.plano.fusoHorario,
          })
    }
  }
  return result.sort(
    (a, b) =>
      a.data.localeCompare(b.data) ||
      (a.horario || "").localeCompare(b.horario || "") ||
      a.chave.localeCompare(b.chave),
  )
}

import type { SessaoAnotacoes } from "../../src/modulos/mochila/anotacoes/contratos"
import { criarApiExercicios } from "../../src/modulos/mochila/exercicios/api"
import { criarApiPlanos } from "../../src/modulos/mochila/planos/api"
import { criarApiSessoes } from "../../src/modulos/mochila/sessoes/api"
import { xmlRotina } from "./estudoIntegrado"

export async function rotinaGuitarra(sessao: SessaoAnotacoes) {
  const signal = new AbortController().signal
  const ex = criarApiExercicios(sessao, signal),
    pl = criarApiPlanos(sessao, signal),
    se = criarApiSessoes(sessao, signal)
  await pl.provisionar()
  await Promise.all([
    ex.catalogo("instrumentos"),
    ex.catalogo("estilos-musicais"),
    ex.catalogo("categorias-exercicio"),
  ])
  const eid = crypto.randomUUID(),
    pid = crypto.randomUUID()
  await ex.enviar({
    metodo: "POST",
    rota: "exercicios",
    chave: crypto.randomUUID(),
    corpo: {
      publicId: eid,
      titulo: "Cromático 1–2–3–4",
      categoriaId: 1,
      duracaoSegundos: 480,
      bpm: 60,
      instrumentoIds: [1, 2],
      estiloMusicalIds: [2],
      conteudos: [
        {
          publicId: crypto.randomUUID(),
          tipoConteudoId: 1,
          titulo: "Instruções",
          conteudo: "Praticar cada corda.",
          ordem: 1,
        },
        {
          publicId: crypto.randomUUID(),
          tipoConteudoId: 1,
          titulo: "Objetivo",
          conteudo: "Alternar os dedos.",
          ordem: 2,
        },
        {
          publicId: crypto.randomUUID(),
          tipoConteudoId: 3,
          titulo: "Partitura",
          conteudo: xmlRotina,
          ordem: 3,
        },
      ],
    },
  })
  const agenda = [1, 3, 5].map((d) => ({
    publicId: crypto.randomUUID(),
    diaSemana: d,
    horario: d === 5 ? null : "19:00:00",
    ativo: true,
  }))
  await pl.enviar({
    metodo: "POST",
    rota: "planos-estudo",
    chave: crypto.randomUUID(),
    corpo: {
      publicId: pid,
      titulo: "Rotina de guitarra — Rock",
      tipoPlanoId: 3,
      fusoHorario: "America/Sao_Paulo",
      instrumentoIds: [2],
      estiloMusicalIds: [2],
      atividades: [
        {
          publicId: crypto.randomUUID(),
          exercicioPublicId: eid,
          titulo: "Cromático",
          descricao: "Executar alternância",
          ordem: 1,
          duracaoSegundos: 600,
          bpm: 72,
        },
        {
          publicId: crypto.randomUUID(),
          titulo: "Acordes",
          descricao: null,
          ordem: 2,
          duracaoSegundos: 300,
          bpm: 60,
        },
        {
          publicId: crypto.randomUUID(),
          titulo: "Improviso",
          descricao: null,
          ordem: 3,
          duracaoSegundos: null,
          bpm: null,
        },
      ],
      agenda,
    },
  })
  const plano = await pl.obter(pid)
  const calendario = await se.calendario("2026-12-21", "2026-12-27", pid)
  const sid = crypto.randomUUID()
  await se.enviar({
    metodo: "POST",
    rota: `planos-estudo/${pid}/sessoes`,
    chave: crypto.randomUUID(),
    corpo: {
      publicId: sid,
      agendaPublicId: agenda[2].publicId,
      dataReferencia: "2026-12-25",
      versaoPlanoEsperada: plano.plano.versao,
      fusoHorario: "America/Sao_Paulo",
    },
  })
  let s = await se.obter(sid)
  const mutar = async (suffix: string, corpo?: unknown, metodo: "PUT" | "PATCH" = "PUT") => {
    await se.enviar({
      metodo,
      rota: `sessoes-estudo/${sid}${suffix}`,
      corpo,
      versao: s.sessao.versao,
      chave: crypto.randomUUID(),
    })
    s = await se.obter(sid)
  }
  await mutar("/inicio")
  await mutar(
    `/atividades/${s.atividades[0].publicId}/medicao`,
    { duracaoRealSegundos: 580, bpmRealizado: 70, observacao: "Prática individual" },
    "PATCH",
  )
  for (const a of s.atividades.slice(0, 2))
    await mutar(`/atividades/${a.publicId}/conclusao`, { concluido: true })
  const parcial = structuredClone(s)
  const ultimo = {
    metodo: "PUT" as const,
    rota: `sessoes-estudo/${sid}/atividades/${s.atividades[2].publicId}/conclusao`,
    corpo: { concluido: true },
    versao: s.sessao.versao,
    chave: crypto.randomUUID(),
  }
  await se.enviar(ultimo)
  const final = await se.obter(sid)
  await se.enviar(ultimo)
  const replay = await se.obter(sid)
  await pl.enviar({
    metodo: "PATCH",
    rota: `planos-estudo/${pid}/atividades/${plano.atividades[0].publicId}`,
    corpo: { bpm: 80 },
    versao: plano.plano.versao,
    chave: crypto.randomUUID(),
  })
  const proximo = crypto.randomUUID()
  const atualizado = await pl.obter(pid)
  await se.enviar({
    metodo: "POST",
    rota: `planos-estudo/${pid}/sessoes`,
    corpo: {
      publicId: proximo,
      agendaPublicId: agenda[2].publicId,
      dataReferencia: "2027-01-01",
      versaoPlanoEsperada: atualizado.plano.versao,
      fusoHorario: "America/Sao_Paulo",
    },
    chave: crypto.randomUUID(),
  })
  return {
    eid,
    pid,
    sid,
    plano: atualizado,
    calendario,
    parcial,
    final,
    replay,
    anterior: await se.obter(sid),
    proxima: await se.obter(proximo),
  }
}

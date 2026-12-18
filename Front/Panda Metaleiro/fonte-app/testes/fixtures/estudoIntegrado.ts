import { HttpResponse, delay, http } from "msw"

import { UEU02ObterPerfilHandler } from "../../src/api/estudo-gerado/msw/UEU02ObterPerfilHandler"

export const baseEstudo = "http://127.0.0.1:45994"
export const versao = "AAAAAAAAAAE="
const data = "2026-12-18T12:00:00Z"
export const xmlRotina =
  '<score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Guitarra</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions></attributes><note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note></measure></part></score-partwise>'
export function fixtureEstudo() {
  const perfil = {
    nome: "Guitarrista",
    email: "teste@example.invalid",
    ativo: true,
    criadoEm: data,
    atualizadoEm: data,
    ultimoAcessoEm: null,
    versao,
  }
  const exercicios = new Map<string, any>()
  const planos = new Map<string, any>()
  const sessoes = new Map<string, any>()
  const operacoes = new Map<string, { hash: string; valor: any; status: number }>()
  const chamadas: { metodo: string; rota: string; corpo: any }[] = []
  let contador = 1
  const falhas = { status: 0, atraso: 0, perder: false }
  const proxima = () => btoa(String(++contador).padStart(8, "0"))
  const refs: Record<string, any[]> = {
    instrumentos: [
      { id: 1, codigo: "VIOLAO", nome: "Violão", ativo: true, descricao: null },
      { id: 2, codigo: "GUITARRA", nome: "Guitarra", ativo: true, descricao: null },
    ],
    "estilos-musicais": [{ id: 2, codigo: "ROCK", nome: "Rock", ativo: true, descricao: null }],
    "categorias-exercicio": [
      { id: 1, codigo: "TECNICA", nome: "Técnica", ativo: true, descricao: null },
    ],
    "tipos-conteudo": [
      { id: 1, codigo: "TEXTO", nome: "Texto", ativo: true, descricao: null },
      { id: 2, codigo: "MARKDOWN", nome: "Markdown", ativo: true, descricao: null },
      { id: 3, codigo: "MUSICXML", nome: "MusicXML", ativo: true, descricao: null },
    ],
    "tipos-plano": [
      { id: 1, codigo: "PONTUAL", nome: "Pontual", ativo: true, descricao: null },
      { id: 2, codigo: "FIXO", nome: "Fixo", ativo: true, descricao: null },
      { id: 3, codigo: "RECORRENTE", nome: "Recorrente", ativo: true, descricao: null },
    ],
  }
  const erro = (status: number) =>
    HttpResponse.json(
      {
        status,
        codigo: status === 412 ? "VERSAO_CONFLITANTE" : "ERRO_TESTE",
        mensagem: "Operação de teste recusada",
        detalhes: null,
        correlacaoId: "correlacao-fixture",
      },
      { status },
    )
  async function tratar({ request }: { request: Request }) {
    const u = new URL(request.url)
    const rota = u.pathname.replace("/api/v1/", "")
    const metodo = request.method
    const p = rota.split("/")
    const b =
      metodo === "GET" || metodo === "DELETE"
        ? null
        : ((await request.json().catch(() => null)) as any)
    chamadas.push({ metodo, rota, corpo: b })
    if (falhas.atraso) await delay(falhas.atraso)
    if (request.headers.get("Authorization") !== "Bearer fixture-integracao-a")
      return erro(request.headers.get("Authorization") ? 404 : 401)
    if (falhas.status) return erro(falhas.status)
    if (rota === "usuarios/me/provisionar") return HttpResponse.json(perfil)
    if (metodo === "GET") {
      if (rota === "usuarios/me") return HttpResponse.json(perfil)
      if (p[0] === "catalogos") return HttpResponse.json(refs[p[1]] || [])
      if (rota === "estudos/calendario")
        return HttpResponse.json({
          dataInicio: u.searchParams.get("dataInicio"),
          dataFim: u.searchParams.get("dataFim"),
          itens: [...planos.values()]
            .filter((x) => x.plano.tipoPlanoId === 3)
            .map((x) => ({
              planoPublicId: x.plano.publicId,
              tituloAtualPlano: x.plano.titulo,
              agendaPublicId: x.agenda.find((a: any) => a.diaSemana === 5)?.publicId || null,
              dataReferencia: "2026-12-25",
              horarioPrevisto: null,
              fusoHorario: "America/Sao_Paulo",
              sessaoPublicId: null,
              estado: "PREVISTA",
              previsao: true,
            })),
        })
      const mapa = p[0] === "exercicios" ? exercicios : p[0] === "planos-estudo" ? planos : sessoes
      if (!p[1])
        return HttpResponse.json({
          itens: [...mapa.values()].map((x) => x.ficha || x.plano || x.sessao),
          pagina: 1,
          tamanho: 20,
          total: mapa.size,
        })
      const d = mapa.get(p[1])
      if (!d) return erro(404)
      if (p[2] === "conteudos") return HttpResponse.json(d.materiais)
      if (p[2] === "progresso") return HttpResponse.json(d.sessao.progresso)
      return HttpResponse.json(d)
    }
    const chave = request.headers.get("Idempotency-Key")!
    const hash = JSON.stringify([metodo, rota, b, request.headers.get("If-Match")])
    const anterior = operacoes.get(chave)
    if (anterior)
      return anterior.hash === hash
        ? HttpResponse.json(anterior.valor, { status: anterior.status })
        : erro(409)
    let id = b?.publicId || p[1]
    let status = metodo === "POST" ? 201 : 200
    if (rota === "usuarios/me") {
      if (request.headers.get("If-Match") !== '"' + perfil.versao + '"') return erro(412)
      perfil.nome = b.nome
      perfil.versao = proxima()
      id = null
    } else if (rota === "exercicios")
      exercicios.set(id, {
        ficha: {
          publicId: id,
          origem: "PESSOAL",
          codigo: null,
          categoriaId: b.categoriaId,
          titulo: b.titulo,
          descricao: b.descricao || null,
          duracaoSegundos: b.duracaoSegundos,
          bpm: b.bpm,
          ativo: true,
          atualizadoEm: data,
          versao: proxima(),
        },
        objetivo: b.objetivo || null,
        criadoEm: data,
        instrumentoIds: b.instrumentoIds,
        estiloMusicalIds: b.estiloMusicalIds,
        conteudos: b.conteudos.map(({ conteudo, ...x }: any) => x),
        materiais: b.conteudos,
      })
    else if (rota === "planos-estudo")
      planos.set(id, {
        plano: {
          publicId: id,
          titulo: b.titulo,
          tipoPlanoId: b.tipoPlanoId,
          ativo: true,
          dataInicio: b.dataInicio || null,
          dataFim: b.dataFim || null,
          fusoHorario: b.fusoHorario,
          arquivadoEm: null,
          atualizadoEm: data,
          versao: proxima(),
          duracaoPrevistaSegundos: b.atividades.reduce(
            (n: number, a: any) => n + (a.duracaoSegundos || 0),
            0,
          ),
        },
        descricao: b.descricao || null,
        objetivo: b.objetivo || null,
        criadoEm: data,
        instrumentoIds: b.instrumentoIds || [],
        estiloMusicalIds: b.estiloMusicalIds || [],
        atividades: b.atividades.map((a: any) => ({
          ...a,
          vinculada: !!a.exercicioPublicId,
          exercicioDisponivel: !!a.exercicioPublicId,
          exercicioPublicId: a.exercicioPublicId || null,
          descricao: a.descricao || null,
        })),
        agenda: b.agenda,
      })
    else if (p[0] === "planos-estudo" && p[2] === "sessoes") {
      const d = planos.get(p[1])
      sessoes.set(id, {
        sessao: {
          publicId: id,
          planoPublicId: p[1],
          tituloAtualPlano: d.plano.titulo,
          dataReferencia: b.dataReferencia,
          horarioPrevisto: null,
          fusoHorario: d.plano.fusoHorario,
          iniciadoEm: null,
          finalizadoEm: null,
          versao: proxima(),
          estado: "PENDENTE",
          progresso: {},
        },
        criadoEm: data,
        atividades: d.atividades.map((a: any) => ({
          publicId: crypto.randomUUID(),
          planoAtividadePublicId: a.publicId,
          exercicioPublicId: a.exercicioPublicId,
          exercicioDisponivel: a.exercicioDisponivel,
          titulo: a.titulo,
          descricao: a.descricao,
          ordem: a.ordem,
          duracaoPlanejadaSegundos: a.duracaoSegundos,
          duracaoRealSegundos: null,
          bpmPlanejado: a.bpm,
          bpmRealizado: null,
          concluidoEm: null,
          observacao: null,
        })),
      })
    } else if (p[0] === "planos-estudo" && p[2] === "atividades") {
      const d = planos.get(p[1])
      Object.assign(
        d.atividades.find((a: any) => a.publicId === p[3]),
        b,
      )
      d.plano.versao = proxima()
      id = p[1]
    } else if (p[0] === "sessoes-estudo") {
      id = p[1]
      const d = sessoes.get(id)
      if (p[4] === "conclusao")
        d.atividades.find((a: any) => a.publicId === p[3]).concluidoEm = b.concluido ? data : null
      if (p[4] === "medicao")
        Object.assign(
          d.atividades.find((a: any) => a.publicId === p[3]),
          b,
        )
      d.sessao.iniciadoEm ||= data
      d.sessao.versao = proxima()
    } else return erro(404)
    for (const d of sessoes.values()) {
      const feitas = d.atividades.filter((a: any) => a.concluidoEm).length
      const medidas = d.atividades.filter((a: any) => a.duracaoRealSegundos !== null)
      d.sessao.finalizadoEm = feitas === d.atividades.length ? data : null
      d.sessao.estado = d.sessao.finalizadoEm
        ? "CONCLUIDA"
        : d.sessao.iniciadoEm
          ? "EM_ANDAMENTO"
          : "PENDENTE"
      d.sessao.progresso = {
        total: d.atividades.length,
        concluidas: feitas,
        pendentes: d.atividades.length - feitas,
        percentual: (100 * feitas) / d.atividades.length,
        duracaoPlanejadaConhecidaSegundos: d.atividades.reduce(
          (n: number, a: any) => n + (a.duracaoPlanejadaSegundos || 0),
          0,
        ),
        itensSemDuracaoPlanejada: d.atividades.filter(
          (a: any) => a.duracaoPlanejadaSegundos === null,
        ).length,
        duracaoRealConhecidaSegundos: medidas.length
          ? medidas.reduce((n: number, a: any) => n + a.duracaoRealSegundos, 0)
          : null,
        itensSemMedicao: d.atividades.length - medidas.length,
        duracaoRelogioSegundos: null,
        inconsistente: false,
      }
    }
    const valor = {
      operacaoId: chave,
      recursoPublicId: id,
      status: status === 201 ? "CRIADO" : "OK",
    }
    operacoes.set(chave, { hash, valor, status })
    if (falhas.perder) {
      falhas.perder = false
      return HttpResponse.error()
    }
    return HttpResponse.json(valor, { status })
  }
  return {
    perfil,
    exercicios,
    planos,
    sessoes,
    operacoes,
    chamadas,
    falhas,
    refs,
    handlers: [
      UEU02ObterPerfilHandler(tratar, { baseURL: baseEstudo }),
      http.all(baseEstudo + "/api/v1/*", tratar),
    ],
  }
}

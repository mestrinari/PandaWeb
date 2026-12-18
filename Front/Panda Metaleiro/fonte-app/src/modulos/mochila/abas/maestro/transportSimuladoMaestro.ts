import type { Transport } from "../../../../api/kubb/.kubb/client"
import type { ApiErroDto } from "../../../../api/kubb/types/ApiErroDto"
import type { ElementoEscalaDto } from "../../../../api/kubb/types/ElementoEscalaDto"
import type { EscalaComparacaoDto } from "../../../../api/kubb/types/EscalaComparacaoDto"
import type { EscalaMaterializadaDto } from "../../../../api/kubb/types/EscalaMaterializadaDto"
import type { InicializacaoTeoriaDto } from "../../../../api/kubb/types/InicializacaoTeoriaDto"
import type { IntervaloAplicacaoDto } from "../../../../api/kubb/types/IntervaloAplicacaoDto"
import type { IntervaloComparacaoDto } from "../../../../api/kubb/types/IntervaloComparacaoDto"
import type { IntervaloDto } from "../../../../api/kubb/types/IntervaloDto"
import type { IntervaloTransformacaoDto } from "../../../../api/kubb/types/IntervaloTransformacaoDto"
import type { NotaDto } from "../../../../api/kubb/types/NotaDto"
import type { NotaPorFrequenciaDto } from "../../../../api/kubb/types/NotaPorFrequenciaDto"
import type { NotasVizinhasDto } from "../../../../api/kubb/types/NotasVizinhasDto"
import type { PertencimentoDto } from "../../../../api/kubb/types/PertencimentoDto"
import type { RespostaListaNotasDto } from "../../../../api/kubb/types/RespostaListaNotasDto"
import type { RespostaLoteIntervalosDto } from "../../../../api/kubb/types/RespostaLoteIntervalosDto"
import type { ResumoTeoriaDto } from "../../../../api/kubb/types/ResumoTeoriaDto"
import type { TeclaDto } from "../../../../api/kubb/types/TeclaDto"
import type { TecladoDto } from "../../../../api/kubb/types/TecladoDto"
import { normalizarReferenciaMaestro } from "../../../../api/maestro/cliente"

const CLASSES_PRINCIPAIS = [
  { cifra: "C", nome: "DO", preta: false },
  { cifra: "C#", nome: "DO#", preta: true },
  { cifra: "D", nome: "RE", preta: false },
  { cifra: "Eb", nome: "MIb", preta: true },
  { cifra: "E", nome: "MI", preta: false },
  { cifra: "F", nome: "FA", preta: false },
  { cifra: "F#", nome: "FA#", preta: true },
  { cifra: "G", nome: "SOL", preta: false },
  { cifra: "G#", nome: "SOL#", preta: true },
  { cifra: "A", nome: "LA", preta: false },
  { cifra: "Bb", nome: "SIb", preta: true },
  { cifra: "B", nome: "SI", preta: false },
] as const

const ENARMONIAS_EXTRA: Record<
  number,
  Array<{ id: number; cifra: string; nome: string; oitava: number }>
> = {
  59: [{ id: 159, cifra: "Cb", nome: "DOb", oitava: 4 }],
  60: [{ id: 160, cifra: "B#", nome: "SI#", oitava: 3 }],
  61: [{ id: 161, cifra: "Db", nome: "REb", oitava: 4 }],
  64: [{ id: 164, cifra: "Fb", nome: "FAb", oitava: 4 }],
  65: [{ id: 165, cifra: "E#", nome: "MI#", oitava: 4 }],
  66: [{ id: 166, cifra: "Gb", nome: "SOLb", oitava: 4 }],
  71: [{ id: 171, cifra: "Cb", nome: "DOb", oitava: 5 }],
  72: [{ id: 172, cifra: "B#", nome: "SI#", oitava: 4 }],
}

interface DefinicaoEscalaSimulada {
  escalaId: number
  formaId: number
  nome: string
  direcaoId: number | null
  semitons: number[]
  formulaTextual: string
}

const ESCALAS_SIMULADAS: DefinicaoEscalaSimulada[] = [
  {
    escalaId: 1,
    formaId: 1,
    nome: "Maior",
    direcaoId: null,
    semitons: [0, 2, 4, 5, 7, 9, 11],
    formulaTextual: "1J 2M 3M 4J 5J 6M 7M",
  },
  {
    escalaId: 2,
    formaId: 2,
    nome: "Menor natural",
    direcaoId: null,
    semitons: [0, 2, 3, 5, 7, 8, 10],
    formulaTextual: "1J 2M 3m 4J 5J 6m 7m",
  },
  {
    escalaId: 4,
    formaId: 4,
    nome: "Menor melódica",
    direcaoId: 1,
    semitons: [0, 2, 3, 5, 7, 9, 11],
    formulaTextual: "1J 2M 3m 4J 5J 6M 7M",
  },
  {
    escalaId: 4,
    formaId: 5,
    nome: "Menor melódica",
    direcaoId: 2,
    semitons: [0, 2, 3, 5, 7, 8, 10],
    formulaTextual: "1J 2M 3m 4J 5J 6m 7m",
  },
]

function calcularHz(midi: number, referenciaHz: number): number {
  return referenciaHz * 2 ** ((midi - 69) / 12)
}

function criarNotaPorMidi(midi: number, referenciaHz: number): NotaDto {
  const classe = ((midi % 12) + 12) % 12
  const oitava = Math.floor(midi / 12) - 1
  const info = CLASSES_PRINCIPAIS[classe]
  return {
    id: midi,
    nome: info.nome,
    cifra: info.cifra,
    midi,
    hz: calcularHz(midi, referenciaHz),
    oitava,
  }
}

function resolverNotaPorId(id: number, referenciaHz: number): NotaDto | null {
  for (const [midiStr, lista] of Object.entries(ENARMONIAS_EXTRA)) {
    const midi = Number(midiStr)
    const achado = lista.find((e) => e.id === id)
    if (achado) {
      return {
        id: achado.id,
        nome: achado.nome,
        cifra: achado.cifra,
        midi,
        hz: calcularHz(midi, referenciaHz),
        oitava: achado.oitava,
      }
    }
  }
  if (id >= 0 && id <= 127) {
    return criarNotaPorMidi(id, referenciaHz)
  }
  return null
}

const INTERVALOS_SIMULADOS: IntervaloDto[] = [
  { id: 1, nome: "Uníssono justo", simbolo: "1J", semitons: 0, grau: 1 },
  { id: 2, nome: "Segunda menor", simbolo: "2m", semitons: 1, grau: 2 },
  { id: 3, nome: "Segunda maior", simbolo: "2M", semitons: 2, grau: 2 },
  { id: 4, nome: "Terça menor", simbolo: "3m", semitons: 3, grau: 3 },
  { id: 5, nome: "Terça maior", simbolo: "3M", semitons: 4, grau: 3 },
  { id: 6, nome: "Quarta justa", simbolo: "4J", semitons: 5, grau: 4 },
  { id: 9, nome: "Quinta justa", simbolo: "5J", semitons: 7, grau: 5 },
  { id: 13, nome: "Oitava justa", simbolo: "8J", semitons: 12, grau: 8 },
  { id: 15, nome: "Nona maior", simbolo: "9M", semitons: 14, grau: 9 },
]

function lerCorpoJson(request: { body?: unknown }): Record<string, unknown> {
  if (!request.body) return {}
  if (typeof request.body === "string") {
    try {
      return JSON.parse(request.body) as Record<string, unknown>
    } catch {
      return {}
    }
  }
  if (typeof request.body === "object") return request.body as Record<string, unknown>
  return {}
}

function compararParSimulado(
  notaInicialId: number,
  notaFinalId: number,
  referenciaHz: number,
): IntervaloComparacaoDto | null {
  const notaInicial = resolverNotaPorId(notaInicialId, referenciaHz)
  const notaFinal = resolverNotaPorId(notaFinalId, referenciaHz)
  if (!notaInicial || !notaFinal) return null

  const diferencaMidi = Number(notaFinal.midi) - Number(notaInicial.midi)
  const semitons = Math.abs(diferencaMidi)
  const simples = semitons % 12
  const direcao =
    diferencaMidi === 0
      ? null
      : {
          direcaoId: diferencaMidi > 0 ? 1 : 2,
          nomeDirecao: diferencaMidi > 0 ? "Ascendente" : "Descendente",
        }
  const extensao =
    semitons > 12
      ? { extensaoId: 2, nomeExtensao: "Composto", quantidade: 1 }
      : { extensaoId: 1, nomeExtensao: "Simples", quantidade: 0 }

  // Caso clássico não catalogado: Eb4 (63) -> E4 (64) (grau 1, semitons 1)
  if (notaInicialId === 63 && notaFinalId === 64) {
    return {
      notaInicial,
      notaFinal,
      diferencaMidi,
      semitons,
      grau: 1,
      diferencaDiatonica: 0,
      classificacao: { direcao, extensao },
      estado: "naoCatalogado",
      intervalo: null,
      candidatosSonoros: INTERVALOS_SIMULADOS.filter((i) => Number(i.semitons) === 1),
      referenciaHz,
    }
  }

  // Caso grafia não suportada: B#3 (160) -> Cb4 (159)
  if (notaInicialId === 160 && notaFinalId === 159) {
    return {
      notaInicial,
      notaFinal,
      diferencaMidi,
      semitons,
      grau: 1,
      diferencaDiatonica: 0,
      classificacao: { direcao, extensao },
      estado: "grafiaNaoSuportada",
      intervalo: null,
      candidatosSonoros: [],
      referenciaHz,
    }
  }

  const achado =
    INTERVALOS_SIMULADOS.find((i) => Number(i.semitons) === semitons) ??
    INTERVALOS_SIMULADOS.find((i) => Number(i.semitons) === simples) ??
    null

  return {
    notaInicial,
    notaFinal,
    diferencaMidi,
    semitons,
    grau: achado ? Number(achado.grau) : 1,
    diferencaDiatonica: achado ? Number(achado.grau) - 1 : 0,
    classificacao: { direcao, extensao },
    estado: achado ? "catalogado" : "naoCatalogado",
    intervalo: achado,
    candidatosSonoros: achado ? [achado] : [],
    referenciaHz,
  }
}

function respostaJson(requestUrl: string, method: string, status: number, payload: unknown) {
  const nativeRequest = new Request(requestUrl, { method })
  const response = new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  })
  return { webResponse: response, request: nativeRequest, response }
}

export function criarTransportSimuladoMaestro(): Transport {
  return async (request) => {
    const url = new URL(request.url)
    const path = url.pathname
    const refParam = Number(url.searchParams.get("referenciaHz") ?? 440)
    const referenciaHz = normalizarReferenciaMaestro(refParam)

    const CARDINALIDADE_HEPTATONICA = { id: 7, nome: "heptatônica", quantidade: 7 }

    if (path.endsWith("/teoria-musical/resumo")) {
      const payload: ResumoTeoriaDto = {
        tabelas: [
          { schema: "teoria", tabela: "notas", quantidade: "180" },
          { schema: "teoria", tabela: "escalas", quantidade: "12" },
          { schema: "teoria", tabela: "intervalos", quantidade: "28" },
        ],
        totalRegistros: "1280",
        catalogos: {
          graus: [],
          direcoes: [
            { direcaoId: 1, nomeDirecao: "Ascendente" },
            { direcaoId: 2, nomeDirecao: "Descendente" },
          ],
          extensoes: [],
          cardinalidades: [CARDINALIDADE_HEPTATONICA],
          classificacoes: [],
        },
      }
      return respostaJson(request.url, request.method, 200, payload)
    }

    if (path.endsWith("/teoria-musical/inicializacao")) {
      const payload: InicializacaoTeoriaDto = {
        escalas: [
          {
            id: 1,
            nome: "Maior",
            formas: [
              {
                id: 1,
                escalaId: 1,
                direcaoId: null,
                cardinalidade: { quantidade: 7, termo: CARDINALIDADE_HEPTATONICA },
                classificacoes: [],
              },
            ],
          },
          {
            id: 2,
            nome: "Menor natural",
            formas: [
              {
                id: 2,
                escalaId: 2,
                direcaoId: null,
                cardinalidade: { quantidade: 7, termo: CARDINALIDADE_HEPTATONICA },
                classificacoes: [],
              },
            ],
          },
          {
            id: 4,
            nome: "Menor melódica",
            formas: [
              {
                id: 4,
                escalaId: 4,
                direcaoId: 1,
                cardinalidade: { quantidade: 7, termo: CARDINALIDADE_HEPTATONICA },
                classificacoes: [],
              },
              {
                id: 5,
                escalaId: 4,
                direcaoId: 2,
                cardinalidade: { quantidade: 7, termo: CARDINALIDADE_HEPTATONICA },
                classificacoes: [],
              },
            ],
          },
        ],
        intervalos: INTERVALOS_SIMULADOS,
        catalogos: {
          graus: [],
          direcoes: [
            { direcaoId: 1, nomeDirecao: "Ascendente" },
            { direcaoId: 2, nomeDirecao: "Descendente" },
          ],
          extensoes: [],
          cardinalidades: [CARDINALIDADE_HEPTATONICA],
          classificacoes: [],
        },
        afinacao: { padraoHz: 440, minimaHz: 420, maximaHz: 460 },
      }
      return respostaJson(request.url, request.method, 200, payload)
    }

    if (path.endsWith("/teoria-musical/teclado")) {
      const midiInicial = Math.max(
        0,
        Math.min(127, Number(url.searchParams.get("midiInicial") ?? 60)),
      )
      const midiFinal = Math.max(
        midiInicial,
        Math.min(127, Number(url.searchParams.get("midiFinal") ?? 72)),
      )
      const incluirEnarmonias = url.searchParams.get("incluirEnarmonias") !== "false"

      const teclas: TeclaDto[] = []
      for (let midi = midiInicial; midi <= midiFinal; midi += 1) {
        const classe = midi % 12
        const info = CLASSES_PRINCIPAIS[classe]
        const principal = criarNotaPorMidi(midi, referenciaHz)
        const extras = incluirEnarmonias
          ? (ENARMONIAS_EXTRA[midi] ?? []).map((e) => ({
              id: e.id,
              nome: e.nome,
              cifra: e.cifra,
              midi,
              hz: calcularHz(midi, referenciaHz),
              oitava: e.oitava,
            }))
          : null

        teclas.push({
          midi,
          classeSonora: classe,
          notaPrincipal: principal,
          enarmonias: extras,
          tipo: info.preta ? "preta" : "branca",
        })
      }

      const payload: TecladoDto = {
        midiInicial,
        midiFinal,
        referenciaHz,
        teclas,
      }
      return respostaJson(request.url, request.method, 200, payload)
    }

    if (path.endsWith("/notas/por-cifra") || path.endsWith("/notas/por-nome")) {
      const cifraParam = url.searchParams.get("cifra") ?? url.searchParams.get("nome") ?? "C"
      const encontradoIdx = CLASSES_PRINCIPAIS.findIndex(
        (c) =>
          c.cifra.toUpperCase() === cifraParam.toUpperCase() ||
          c.nome.toUpperCase() === cifraParam.toUpperCase(),
      )
      const classe = encontradoIdx >= 0 ? encontradoIdx : 0
      const oitavas = [3, 4, 5]
      const itens: NotaDto[] = oitavas.map((oitava) =>
        criarNotaPorMidi((oitava + 1) * 12 + classe, referenciaHz),
      )
      const payload: RespostaListaNotasDto = { itens, referenciaHz }
      return respostaJson(request.url, request.method, 200, payload)
    }

    // N15: Identificar nota temperada mais próxima de uma frequência
    if (path.endsWith("/notas/por-frequencia")) {
      const hzInformado = Number(url.searchParams.get("hz"))
      if (!Number.isFinite(hzInformado) || hzInformado <= 0) {
        return respostaJson(request.url, request.method, 400, {
          status: 400,
          codigo: "PARAMETRO_INVALIDO",
          mensagem: "A frequência (hz) deve ser positiva e finita.",
          detalhes: { hz: ["Deve ser > 0"] },
          correlacaoId: "sim-400-hz",
        })
      }

      const midiReal = 69 + 12 * Math.log2(hzInformado / referenciaHz)
      const piso = Math.floor(midiReal)
      const fracao = midiReal - piso
      // Desempate do meio semitom escolhendo a altura superior (tolerância 1e-12)
      const midiEscolhido = fracao >= 0.5 - 1e-12 ? Math.ceil(midiReal) : piso
      const midiMaisProximo = Math.max(0, Math.min(127, midiEscolhido))

      const notaPrincipal = criarNotaPorMidi(midiMaisProximo, referenciaHz)
      const enarmonias = (ENARMONIAS_EXTRA[midiMaisProximo] ?? []).map((e) => ({
        id: e.id,
        nome: e.nome,
        cifra: e.cifra,
        midi: midiMaisProximo,
        hz: calcularHz(midiMaisProximo, referenciaHz),
        oitava: e.oitava,
      }))
      const hzDaNota = Number(notaPrincipal.hz)
      const desvioHz = hzInformado - hzDaNota
      const desvioCents = 1200 * Math.log2(hzInformado / hzDaNota)

      const payload: NotaPorFrequenciaDto = {
        hzInformado,
        referenciaHz,
        midiReal,
        midiMaisProximo,
        notaPrincipal,
        enarmonias,
        hzDaNota,
        desvioHz,
        desvioCents,
      }
      return respostaJson(request.url, request.method, 200, payload)
    }

    // N12: Alturas vizinhas abaixo e acima por distância MIDI
    const matchVizinhas = path.match(/\/notas\/(\d+)\/vizinhas$/)
    if (matchVizinhas) {
      const id = Number(matchVizinhas[1])
      const quantidade = Math.max(1, Math.min(127, Number(url.searchParams.get("quantidade") ?? 2)))
      const notaBase = resolverNotaPorId(id, referenciaHz)
      if (!notaBase) {
        return respostaJson(request.url, request.method, 404, {
          status: 404,
          codigo: "RECURSO_NAO_ENCONTRADO",
          mensagem: "Nota base não encontrada.",
          detalhes: null,
          correlacaoId: "sim-404-viz",
        })
      }

      const midiBase = Number(notaBase.midi)
      const abaixo = []
      for (let d = 1; d <= quantidade && midiBase - d >= 0; d += 1) {
        const m = midiBase - d
        const principal = criarNotaPorMidi(m, referenciaHz)
        abaixo.push({
          midi: m,
          distanciaSemitons: d,
          notaPrincipal: principal,
          representacoes: [principal],
        })
      }
      const acima = []
      for (let d = 1; d <= quantidade && midiBase + d <= 127; d += 1) {
        const m = midiBase + d
        const principal = criarNotaPorMidi(m, referenciaHz)
        acima.push({
          midi: m,
          distanciaSemitons: d,
          notaPrincipal: principal,
          representacoes: [principal],
        })
      }

      const payload: NotasVizinhasDto = {
        notaBase,
        quantidadeSolicitada: quantidade,
        limiteInferiorAtingido: midiBase - quantidade < 0,
        limiteSuperiorAtingido: midiBase + quantidade > 127,
        abaixo,
        acima,
        referenciaHz,
      }
      return respostaJson(request.url, request.method, 200, payload)
    }

    const matchEscala = path.match(/\/escalas\/formas\/(\d+)\/gerar$/)
    if (matchEscala) {
      const formaId = Number(matchEscala[1])
      const tonicaId = Number(url.searchParams.get("tonicaId") ?? 60)
      const direcaoParam = url.searchParams.get("direcaoId")
      const incluirFechamento = url.searchParams.get("incluirFechamento") !== "false"

      const def = ESCALAS_SIMULADAS.find((e) => e.formaId === formaId) ?? ESCALAS_SIMULADAS[0]
      const tonica = resolverNotaPorId(tonicaId, referenciaHz)

      if (!tonica) {
        const err404: ApiErroDto = {
          status: 404,
          codigo: "RECURSO_NAO_ENCONTRADO",
          mensagem: `Tônica ID ${tonicaId} não encontrada.`,
          detalhes: null,
          correlacaoId: "sim-404",
        }
        return respostaJson(request.url, request.method, 404, err404)
      }

      if (tonica.id === 160 && formaId === 1) {
        const err422: ApiErroDto = {
          status: 422,
          codigo: "RESULTADO_NAO_REPRESENTAVEL",
          mensagem: `A escala Maior a partir de ${tonica.cifra}${tonica.oitava} exige acidente triplo no 7º grau.`,
          detalhes: { ordem: ["7"] },
          correlacaoId: "sim-422",
        }
        return respostaJson(request.url, request.method, 422, err422)
      }

      const direcaoId = direcaoParam !== null ? Number(direcaoParam) : (def.direcaoId ?? 1)
      const descendente = direcaoId === 2
      const semitonsBase = def.semitons

      const elementos: ElementoEscalaDto[] = []
      if (!descendente) {
        semitonsBase.forEach((s, idx) => {
          const midiNota = Number(tonica.midi) + s
          const nota = idx === 0 ? tonica : criarNotaPorMidi(midiNota, referenciaHz)
          elementos.push({
            ordem: idx + 1,
            ordemEstrutura: idx + 1,
            nota,
            intervaloEstrutura: null,
            semitonsEstrutura: s,
            semitonsDaTonica: s,
            semitonsDaNotaAnterior: idx === 0 ? null : s - semitonsBase[idx - 1],
            isFechamento: false,
          })
        })
        if (incluirFechamento) {
          const notaFech = criarNotaPorMidi(Number(tonica.midi) + 12, referenciaHz)
          elementos.push({
            ordem: elementos.length + 1,
            ordemEstrutura: null,
            nota: notaFech,
            intervaloEstrutura: null,
            semitonsEstrutura: null,
            semitonsDaTonica: 12,
            semitonsDaNotaAnterior: 12 - semitonsBase[semitonsBase.length - 1],
            isFechamento: true,
          })
        }
      } else {
        // Na descida, a tônica selecionada é a 1ª nota executada (sem subir 1 oitava automaticamente).
        elementos.push({
          ordem: 1,
          ordemEstrutura: 1,
          nota: tonica,
          intervaloEstrutura: null,
          semitonsEstrutura: 0,
          semitonsDaTonica: 0,
          semitonsDaNotaAnterior: null,
          isFechamento: false,
        })
        let midiAnterior = Number(tonica.midi)
        for (let idx = semitonsBase.length - 1; idx >= 1; idx -= 1) {
          const desloc = semitonsBase[idx] - 12
          const midiNota = Number(tonica.midi) + desloc
          const nota = criarNotaPorMidi(midiNota, referenciaHz)
          elementos.push({
            ordem: elementos.length + 1,
            ordemEstrutura: idx + 1,
            nota,
            intervaloEstrutura: null,
            semitonsEstrutura: semitonsBase[idx],
            semitonsDaTonica: desloc,
            semitonsDaNotaAnterior: Math.abs(midiAnterior - midiNota),
            isFechamento: false,
          })
          midiAnterior = midiNota
        }
        if (incluirFechamento) {
          const notaFech = criarNotaPorMidi(Number(tonica.midi) - 12, referenciaHz)
          elementos.push({
            ordem: elementos.length + 1,
            ordemEstrutura: null,
            nota: notaFech,
            intervaloEstrutura: null,
            semitonsEstrutura: null,
            semitonsDaTonica: -12,
            semitonsDaNotaAnterior: Math.abs(midiAnterior - Number(notaFech.midi)),
            isFechamento: true,
          })
        }
      }

      const payload: EscalaMaterializadaDto = {
        escalaId: def.escalaId,
        nomeEscala: def.nome,
        escalaFormaId: def.formaId,
        direcao: {
          direcaoId,
          nomeDirecao: descendente ? "Descendente" : "Ascendente",
        },
        tonica,
        referenciaHz,
        cardinalidade: semitonsBase.length,
        cardinalidadeTermo: { id: 7, nome: "heptatônica", quantidade: semitonsBase.length },
        classificacoes: [],
        formula: {
          escalaFormaId: def.formaId,
          intervalos: INTERVALOS_SIMULADOS,
          cardinalidade: semitonsBase.length,
          semitonsAcumulados: semitonsBase,
          semitonsConsecutivos: semitonsBase.map((s, i) =>
            i === semitonsBase.length - 1 ? 12 - s : semitonsBase[i + 1] - s,
          ),
          formulaTextual: def.formulaTextual,
        },
        incluirFechamento,
        notas: elementos,
      }
      return respostaJson(request.url, request.method, 200, payload)
    }

    // I11: Aplicar intervalo preservando escrita
    const matchAplicar = path.match(/\/intervalos\/(\d+)\/aplicar$/)
    if (matchAplicar) {
      const id = Number(matchAplicar[1])
      const notaId = Number(url.searchParams.get("notaId") ?? 60)
      const direcaoIdParam = url.searchParams.get("direcaoId")
      const direcaoId = direcaoIdParam !== null ? Number(direcaoIdParam) : null
      const intervalo = INTERVALOS_SIMULADOS.find((i) => Number(i.id) === id)
      const notaInicial = resolverNotaPorId(notaId, referenciaHz)

      if (!intervalo || !notaInicial) {
        return respostaJson(request.url, request.method, 404, {
          status: 404,
          codigo: "RECURSO_NAO_ENCONTRADO",
          mensagem: "Intervalo ou nota inicial não encontrados.",
          detalhes: null,
          correlacaoId: "sim-404",
        })
      }

      if (notaInicial.id === 160 && Number(intervalo.id) === 9) {
        return respostaJson(request.url, request.method, 422, {
          status: 422,
          codigo: "RESULTADO_NAO_REPRESENTAVEL",
          mensagem: "A aplicação de 5J em B#3 exige acidente triplo.",
          detalhes: { nota: ["B#3"] },
          correlacaoId: "sim-422-int",
        })
      }

      const sinal = direcaoId === 2 ? -1 : 1
      const midiFinal = Number(notaInicial.midi) + sinal * Number(intervalo.semitons)
      const notaResultante =
        notaInicial.id === 66 && Number(intervalo.id) === 9 && sinal === 1
          ? {
              id: 73,
              nome: "DO#",
              cifra: "C#",
              midi: 73,
              hz: calcularHz(73, referenciaHz),
              oitava: 5,
            }
          : criarNotaPorMidi(Math.max(0, Math.min(127, midiFinal)), referenciaHz)

      const payload: IntervaloAplicacaoDto = {
        notaInicial,
        notaResultante,
        intervalo,
        classificacao: {
          direcao:
            Number(intervalo.semitons) === 0
              ? null
              : {
                  direcaoId: sinal === 1 ? 1 : 2,
                  nomeDirecao: sinal === 1 ? "Ascendente" : "Descendente",
                },
          extensao:
            Number(intervalo.semitons) > 12
              ? { extensaoId: 2, nomeExtensao: "Composto", quantidade: 1 }
              : { extensaoId: 1, nomeExtensao: "Simples", quantidade: 0 },
        },
        direcaoSolicitada: direcaoId,
        referenciaHz,
      }
      return respostaJson(request.url, request.method, 200, payload)
    }

    // I10: Comparar duas notas
    if (path.endsWith("/intervalos/comparar")) {
      const notaInicialId = Number(url.searchParams.get("notaInicialId") ?? 60)
      const notaFinalId = Number(url.searchParams.get("notaFinalId") ?? 67)
      const comparacao = compararParSimulado(notaInicialId, notaFinalId, referenciaHz)
      if (!comparacao) {
        return respostaJson(request.url, request.method, 404, {
          status: 404,
          codigo: "RECURSO_NAO_ENCONTRADO",
          mensagem: "Uma das notas não foi encontrada.",
          detalhes: null,
          correlacaoId: "sim-404",
        })
      }
      return respostaJson(request.url, request.method, 200, comparacao)
    }

    // I12 / I13 / I14: Transformações
    const matchTransf = path.match(/\/intervalos\/(\d+)\/(inversao|reduzir|expandir)$/)
    if (matchTransf) {
      const id = Number(matchTransf[1])
      const op = matchTransf[2]
      const original = INTERVALOS_SIMULADOS.find((i) => Number(i.id) === id)
      if (!original) {
        return respostaJson(request.url, request.method, 404, {
          status: 404,
          codigo: "RECURSO_NAO_ENCONTRADO",
          mensagem: "Intervalo não encontrado.",
          detalhes: null,
          correlacaoId: "sim-404",
        })
      }

      if (op === "inversao") {
        const semInv = (12 - (Number(original.semitons) % 12)) % 12
        const grauInv = 9 - Number(original.grau)
        const res = INTERVALOS_SIMULADOS.find((i) => Number(i.semitons) === semInv) ?? null
        const payload: IntervaloTransformacaoDto = {
          intervaloOriginal: original,
          operacao: "inversao",
          grauResultado: String(grauInv),
          semitonsResultado: String(semInv),
          oitavasAdicionais: null,
          oitavasRetiradas: null,
          estado: res ? "catalogado" : "naoCatalogado",
          intervaloResultado: res,
          extensaoResultado: { extensaoId: 1, nomeExtensao: "Simples", quantidade: 0 },
        }
        return respostaJson(request.url, request.method, 200, payload)
      }

      if (op === "reduzir") {
        const semRed = Number(original.semitons) % 12
        const oitavasRetiradas = Math.floor(Number(original.semitons) / 12)
        const res = INTERVALOS_SIMULADOS.find((i) => Number(i.semitons) === semRed) ?? original
        const payload: IntervaloTransformacaoDto = {
          intervaloOriginal: original,
          operacao: "reduzir",
          grauResultado: String(res.grau),
          semitonsResultado: String(semRed),
          oitavasAdicionais: null,
          oitavasRetiradas,
          estado: "catalogado",
          intervaloResultado: res,
          extensaoResultado: { extensaoId: 1, nomeExtensao: "Simples", quantidade: 0 },
        }
        return respostaJson(request.url, request.method, 200, payload)
      }

      const oitavasAdicionais = Math.max(0, Number(url.searchParams.get("oitavasAdicionais") ?? 1))
      const semExp = Number(original.semitons) + oitavasAdicionais * 12
      const grauExp = Number(original.grau) + oitavasAdicionais * 7
      const res =
        oitavasAdicionais >= 2
          ? null
          : (INTERVALOS_SIMULADOS.find((i) => Number(i.semitons) === semExp) ?? null)
      const payload: IntervaloTransformacaoDto = {
        intervaloOriginal: original,
        operacao: "expandir",
        grauResultado: String(grauExp),
        semitonsResultado: String(semExp),
        oitavasAdicionais,
        oitavasRetiradas: null,
        estado: res ? "catalogado" : "naoCatalogado",
        intervaloResultado: res,
        extensaoResultado:
          semExp > 12
            ? { extensaoId: 2, nomeExtensao: "Composto", quantidade: 1 }
            : { extensaoId: 1, nomeExtensao: "Simples", quantidade: 0 },
      }
      return respostaJson(request.url, request.method, 200, payload)
    }

    // I15: Comparar lote de intervalos
    if (path.endsWith("/intervalos/comparar-lote")) {
      const body = lerCorpoJson(request)
      const pares = Array.isArray(body.pares) ? body.pares : []
      const refLote = normalizarReferenciaMaestro(Number(body.referenciaHz ?? 440))
      const itens = pares.map((par: any) => {
        const ini = par?.notaInicialId ?? null
        const fim = par?.notaFinalId ?? null
        if (ini === null || fim === null) {
          return {
            notaInicialId: ini,
            notaFinalId: fim,
            status: 400,
            codigo: "PARAMETRO_INVALIDO",
            mensagem: "Par incompleto.",
            resultado: null,
          }
        }
        const comp = compararParSimulado(Number(ini), Number(fim), refLote)
        if (!comp) {
          return {
            notaInicialId: Number(ini),
            notaFinalId: Number(fim),
            status: 404,
            codigo: "RECURSO_NAO_ENCONTRADO",
            mensagem: "Nota não encontrada para o par.",
            resultado: null,
          }
        }
        return {
          notaInicialId: Number(ini),
          notaFinalId: Number(fim),
          status: 200,
          codigo: "OK",
          mensagem: null,
          resultado: comp,
        }
      })
      const payload: RespostaLoteIntervalosDto = { itens, referenciaHz: refLote }
      return respostaJson(request.url, request.method, 200, payload)
    }

    // E13: Pertencimento sonoro e escrito (referencia fixa 440 Hz)
    const matchPertence = path.match(/\/escalas\/formas\/(\d+)\/pertence$/)
    if (matchPertence) {
      const formaId = Number(matchPertence[1])
      const tonicaId = Number(url.searchParams.get("tonicaId") ?? 60)
      const notaId = Number(url.searchParams.get("notaId") ?? 67)
      const def = ESCALAS_SIMULADAS.find((e) => e.formaId === formaId) ?? ESCALAS_SIMULADAS[0]
      const tonica = resolverNotaPorId(tonicaId, 440)
      const notaConsultada = resolverNotaPorId(notaId, 440)
      if (!tonica || !notaConsultada) {
        return respostaJson(request.url, request.method, 404, {
          status: 404,
          codigo: "RECURSO_NAO_ENCONTRADO",
          mensagem: "Tônica ou nota consultada não encontradas.",
          detalhes: null,
          correlacaoId: "sim-404",
        })
      }

      const classeRelativa = (((Number(notaConsultada.midi) - Number(tonica.midi)) % 12) + 12) % 12
      const pertenceSonoramente = def.semitons.includes(classeRelativa)

      let pertenceNaEscrita: boolean | null = pertenceSonoramente
      let estado = pertenceSonoramente ? "pertenceNaEscrita" : "naoPertence"
      let grafiaEsperada: string | null = pertenceSonoramente ? notaConsultada.cifra : null

      if (notaId === 160) {
        pertenceNaEscrita = false
        estado = "enarmoniaSonora"
        grafiaEsperada = "C"
      } else if (notaId === 165) {
        pertenceNaEscrita = null
        estado = "grafiaNaoRepresentavel"
        grafiaEsperada = null
      }

      const payload: PertencimentoDto = {
        escalaFormaId: def.formaId,
        tonica,
        notaConsultada,
        classeRelativa,
        pertenceSonoramente,
        pertenceNaEscrita,
        correspondencia: null,
        grafiaEsperada,
        estado,
        referenciaHz: 440,
      }
      return respostaJson(request.url, request.method, 200, payload)
    }

    // E16: Comparar escalas
    if (path.endsWith("/escalas/comparar")) {
      const body = lerCorpoJson(request)
      const formaAId = Number(body.formaAId ?? 1)
      const formaBId = Number(body.formaBId ?? 2)
      const tonicaAId =
        body.tonicaAId !== undefined && body.tonicaAId !== null ? Number(body.tonicaAId) : null
      const tonicaBId =
        body.tonicaBId !== undefined && body.tonicaBId !== null ? Number(body.tonicaBId) : null

      const defA = ESCALAS_SIMULADAS.find((e) => e.formaId === formaAId) ?? ESCALAS_SIMULADAS[0]
      const defB = ESCALAS_SIMULADAS.find((e) => e.formaId === formaBId) ?? ESCALAS_SIMULADAS[1]

      const setB = new Set(defB.semitons)
      const semitonsEmComum = defA.semitons.filter((s) => setB.has(s))
      const exclusivosA = defA.semitons.filter((s) => !setB.has(s))
      const exclusivosB = defB.semitons.filter((s) => !defA.semitons.includes(s))

      const tonicaA = tonicaAId !== null ? resolverNotaPorId(tonicaAId, 440) : null
      const tonicaB = tonicaBId !== null ? resolverNotaPorId(tonicaBId, 440) : null

      let comparacaoAbsoluta: EscalaComparacaoDto["comparacaoAbsoluta"] = null
      if (tonicaA && tonicaB) {
        const classesA = defA.semitons.map((s) => (Number(tonicaA.midi) + s) % 12)
        const classesB = defB.semitons.map((s) => (Number(tonicaB.midi) + s) % 12)
        const classesEmComum = classesA.filter((c) => classesB.includes(c))
        const excAbsA = classesA.filter((c) => !classesB.includes(c))
        const excAbsB = classesB.filter((c) => !classesA.includes(c))
        comparacaoAbsoluta = {
          classesEmComum,
          exclusivosA: excAbsA,
          exclusivosB: excAbsB,
          totalEmComum: classesEmComum.length,
          totalExclusivosA: excAbsA.length,
          totalExclusivosB: excAbsB.length,
          mesmasClassesSonoras: excAbsA.length === 0 && excAbsB.length === 0,
        }
      }

      const payload: EscalaComparacaoDto = {
        modo: tonicaA && tonicaB ? "classesSonoras" : "estrutural",
        formaA: {
          id: defA.formaId,
          escalaId: defA.escalaId,
          nomeEscala: defA.nome,
          direcaoId: defA.direcaoId,
        },
        formaB: {
          id: defB.formaId,
          escalaId: defB.escalaId,
          nomeEscala: defB.nome,
          direcaoId: defB.direcaoId,
        },
        cardinalidadeA: defA.semitons.length,
        cardinalidadeB: defB.semitons.length,
        mesmaEstruturaCromatica:
          defA.semitons.length === defB.semitons.length && exclusivosA.length === 0,
        mesmaEstruturaIntervalar: defA.formaId === defB.formaId,
        semitonsEmComum,
        exclusivosA,
        exclusivosB,
        totalEmComum: semitonsEmComum.length,
        totalExclusivosA: exclusivosA.length,
        totalExclusivosB: exclusivosB.length,
        tonicaA,
        tonicaB,
        comparacaoAbsoluta,
        referenciaHz: 440,
      }
      return respostaJson(request.url, request.method, 200, payload)
    }

    return respostaJson(request.url, request.method, 404, {
      status: 404,
      codigo: "RECURSO_NAO_ENCONTRADO",
      mensagem: `Rota simulada não mapeada: ${path}`,
      detalhes: null,
      correlacaoId: "sim-404",
    })
  }
}

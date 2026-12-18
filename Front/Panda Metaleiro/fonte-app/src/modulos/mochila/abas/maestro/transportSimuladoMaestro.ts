import type { Transport } from "../../../../api/kubb/.kubb/client";
import type { ApiErroDto } from "../../../../api/kubb/types/ApiErroDto";
import type { ElementoEscalaDto } from "../../../../api/kubb/types/ElementoEscalaDto";
import type { EscalaMaterializadaDto } from "../../../../api/kubb/types/EscalaMaterializadaDto";
import type { InicializacaoTeoriaDto } from "../../../../api/kubb/types/InicializacaoTeoriaDto";
import type { NotaDto } from "../../../../api/kubb/types/NotaDto";
import type { RespostaListaNotasDto } from "../../../../api/kubb/types/RespostaListaNotasDto";
import type { ResumoTeoriaDto } from "../../../../api/kubb/types/ResumoTeoriaDto";
import type { TeclaDto } from "../../../../api/kubb/types/TeclaDto";
import type { TecladoDto } from "../../../../api/kubb/types/TecladoDto";
import { normalizarReferenciaMaestro } from "../../../../api/maestro/cliente";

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
] as const;

const ENARMONIAS_EXTRA: Record<number, Array<{ id: number; cifra: string; nome: string; oitava: number }>> = {
  59: [{ id: 159, cifra: "Cb", nome: "DOb", oitava: 4 }],
  60: [{ id: 160, cifra: "B#", nome: "SI#", oitava: 3 }],
  61: [{ id: 161, cifra: "Db", nome: "REb", oitava: 4 }],
  64: [{ id: 164, cifra: "Fb", nome: "FAb", oitava: 4 }],
  65: [{ id: 165, cifra: "E#", nome: "MI#", oitava: 4 }],
  66: [{ id: 166, cifra: "Gb", nome: "SOLb", oitava: 4 }],
  71: [{ id: 171, cifra: "Cb", nome: "DOb", oitava: 5 }],
  72: [{ id: 172, cifra: "B#", nome: "SI#", oitava: 4 }],
};

interface DefinicaoEscalaSimulada {
  escalaId: number;
  formaId: number;
  nome: string;
  direcaoId: number | null;
  semitons: number[];
  formulaTextual: string;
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
];

function calcularHz(midi: number, referenciaHz: number): number {
  return referenciaHz * 2 ** ((midi - 69) / 12);
}

function criarNotaPorMidi(midi: number, referenciaHz: number): NotaDto {
  const classe = ((midi % 12) + 12) % 12;
  const oitava = Math.floor(midi / 12) - 1;
  const info = CLASSES_PRINCIPAIS[classe];
  return {
    id: midi,
    nome: info.nome,
    cifra: info.cifra,
    midi,
    hz: calcularHz(midi, referenciaHz),
    oitava,
  };
}

function resolverNotaPorId(id: number, referenciaHz: number): NotaDto | null {
  for (const [midiStr, lista] of Object.entries(ENARMONIAS_EXTRA)) {
    const midi = Number(midiStr);
    const achado = lista.find((e) => e.id === id);
    if (achado) {
      return {
        id: achado.id,
        nome: achado.nome,
        cifra: achado.cifra,
        midi,
        hz: calcularHz(midi, referenciaHz),
        oitava: achado.oitava,
      };
    }
  }
  if (id >= 0 && id <= 127) {
    return criarNotaPorMidi(id, referenciaHz);
  }
  return null;
}

function respostaJson(requestUrl: string, method: string, status: number, payload: unknown) {
  const nativeRequest = new Request(requestUrl, { method });
  const response = new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
  return { webResponse: response, request: nativeRequest, response };
}

export function criarTransportSimuladoMaestro(): Transport {
  return async (request) => {
    const url = new URL(request.url);
    const path = url.pathname;
    const refParam = Number(url.searchParams.get("referenciaHz") ?? 440);
    const referenciaHz = normalizarReferenciaMaestro(refParam);

const CARDINALIDADE_HEPTATONICA = { id: 7, nome: "heptatônica", quantidade: 7 };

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
      };
      return respostaJson(request.url, request.method, 200, payload);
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
        intervalos: [],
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
      };
      return respostaJson(request.url, request.method, 200, payload);
    }

    if (path.endsWith("/teoria-musical/teclado")) {
      const midiInicial = Math.max(0, Math.min(127, Number(url.searchParams.get("midiInicial") ?? 60)));
      const midiFinal = Math.max(midiInicial, Math.min(127, Number(url.searchParams.get("midiFinal") ?? 72)));
      const incluirEnarmonias = url.searchParams.get("incluirEnarmonias") !== "false";

      const teclas: TeclaDto[] = [];
      for (let midi = midiInicial; midi <= midiFinal; midi += 1) {
        const classe = midi % 12;
        const info = CLASSES_PRINCIPAIS[classe];
        const principal = criarNotaPorMidi(midi, referenciaHz);
        const extras = incluirEnarmonias
          ? (ENARMONIAS_EXTRA[midi] ?? []).map((e) => ({
              id: e.id,
              nome: e.nome,
              cifra: e.cifra,
              midi,
              hz: calcularHz(midi, referenciaHz),
              oitava: e.oitava,
            }))
          : null;

        teclas.push({
          midi,
          classeSonora: classe,
          notaPrincipal: principal,
          enarmonias: extras,
          tipo: info.preta ? "preta" : "branca",
        });
      }

      const payload: TecladoDto = {
        midiInicial,
        midiFinal,
        referenciaHz,
        teclas,
      };
      return respostaJson(request.url, request.method, 200, payload);
    }

    if (path.endsWith("/notas/por-cifra") || path.endsWith("/notas/por-nome")) {
      const cifraParam = url.searchParams.get("cifra") ?? url.searchParams.get("nome") ?? "C";
      const encontradoIdx = CLASSES_PRINCIPAIS.findIndex(
        (c) =>
          c.cifra.toUpperCase() === cifraParam.toUpperCase() ||
          c.nome.toUpperCase() === cifraParam.toUpperCase(),
      );
      const classe = encontradoIdx >= 0 ? encontradoIdx : 0;
      const oitavas = [3, 4, 5];
      const itens: NotaDto[] = oitavas.map((oitava) =>
        criarNotaPorMidi((oitava + 1) * 12 + classe, referenciaHz),
      );
      const payload: RespostaListaNotasDto = { itens, referenciaHz };
      return respostaJson(request.url, request.method, 200, payload);
    }

    const matchEscala = path.match(/\/escalas\/formas\/(\d+)\/gerar$/);
    if (matchEscala) {
      const formaId = Number(matchEscala[1]);
      const tonicaId = Number(url.searchParams.get("tonicaId") ?? 60);
      const direcaoParam = url.searchParams.get("direcaoId");
      const incluirFechamento = url.searchParams.get("incluirFechamento") !== "false";

      const def = ESCALAS_SIMULADAS.find((e) => e.formaId === formaId) ?? ESCALAS_SIMULADAS[0];
      const tonica = resolverNotaPorId(tonicaId, referenciaHz);

      if (!tonica) {
        const err404: ApiErroDto = {
          status: 404,
          codigo: "RECURSO_NAO_ENCONTRADO",
          mensagem: `Tônica ID ${tonicaId} não encontrada.`,
          detalhes: null,
          correlacaoId: "sim-404",
        };
        return respostaJson(request.url, request.method, 404, err404);
      }

      if (tonica.id === 160 && formaId === 1) {
        const err422: ApiErroDto = {
          status: 422,
          codigo: "RESULTADO_NAO_REPRESENTAVEL",
          mensagem: `A escala Maior a partir de ${tonica.cifra}${tonica.oitava} exige acidente triplo no 7º grau.`,
          detalhes: { ordem: ["7"] },
          correlacaoId: "sim-422",
        };
        return respostaJson(request.url, request.method, 422, err422);
      }

      const direcaoId = direcaoParam !== null ? Number(direcaoParam) : (def.direcaoId ?? 1);
      const descendente = direcaoId === 2;
      const semitonsBase = def.semitons;

      const elementos: ElementoEscalaDto[] = [];
      if (!descendente) {
        semitonsBase.forEach((s, idx) => {
          const midiNota = Number(tonica.midi) + s;
          const nota = idx === 0 ? tonica : criarNotaPorMidi(midiNota, referenciaHz);
          elementos.push({
            ordem: idx + 1,
            ordemEstrutura: idx + 1,
            nota,
            intervaloEstrutura: null,
            semitonsEstrutura: s,
            semitonsDaTonica: s,
            semitonsDaNotaAnterior: idx === 0 ? null : s - semitonsBase[idx - 1],
            isFechamento: false,
          });
        });
        if (incluirFechamento) {
          const notaFech = criarNotaPorMidi(Number(tonica.midi) + 12, referenciaHz);
          elementos.push({
            ordem: elementos.length + 1,
            ordemEstrutura: null,
            nota: notaFech,
            intervaloEstrutura: null,
            semitonsEstrutura: null,
            semitonsDaTonica: 12,
            semitonsDaNotaAnterior: 12 - semitonsBase[semitonsBase.length - 1],
            isFechamento: true,
          });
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
        });
        let midiAnterior = Number(tonica.midi);
        for (let idx = semitonsBase.length - 1; idx >= 1; idx -= 1) {
          const desloc = semitonsBase[idx] - 12;
          const midiNota = Number(tonica.midi) + desloc;
          const nota = criarNotaPorMidi(midiNota, referenciaHz);
          elementos.push({
            ordem: elementos.length + 1,
            ordemEstrutura: idx + 1,
            nota,
            intervaloEstrutura: null,
            semitonsEstrutura: semitonsBase[idx],
            semitonsDaTonica: desloc,
            semitonsDaNotaAnterior: Math.abs(midiAnterior - midiNota),
            isFechamento: false,
          });
          midiAnterior = midiNota;
        }
        if (incluirFechamento) {
          const notaFech = criarNotaPorMidi(Number(tonica.midi) - 12, referenciaHz);
          elementos.push({
            ordem: elementos.length + 1,
            ordemEstrutura: null,
            nota: notaFech,
            intervaloEstrutura: null,
            semitonsEstrutura: null,
            semitonsDaTonica: -12,
            semitonsDaNotaAnterior: Math.abs(midiAnterior - Number(notaFech.midi)),
            isFechamento: true,
          });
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
          intervalos: [],
          cardinalidade: semitonsBase.length,
          semitonsAcumulados: semitonsBase,
          semitonsConsecutivos: semitonsBase.map((s, i) =>
            i === semitonsBase.length - 1 ? 12 - s : semitonsBase[i + 1] - s,
          ),
          formulaTextual: def.formulaTextual,
        },
        incluirFechamento,
        notas: elementos,
      };
      return respostaJson(request.url, request.method, 200, payload);
    }

    return respostaJson(request.url, request.method, 404, {
      status: 404,
      codigo: "RECURSO_NAO_ENCONTRADO",
      mensagem: `Rota simulada não mapeada: ${path}`,
      detalhes: null,
      correlacaoId: "sim-404",
    });
  };
}

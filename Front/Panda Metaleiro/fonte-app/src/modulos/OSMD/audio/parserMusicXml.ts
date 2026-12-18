import type { FontePartitura } from "maestro-partitura";
import { formatarCifraPitch, pitchParaMidi } from "./afinacao";
import { ehAssinaturaZip, extrairXmlDeMxl } from "./mxl";
import type {
  CompassoTimeline,
  EventoNotaTimeline,
  ParteTimeline,
  TimelinePartitura,
} from "./tipos";

const DINAMICA_VELOCITY: Record<string, number> = {
  ppp: 0.25,
  pp: 0.35,
  p: 0.48,
  mp: 0.62,
  mf: 0.75,
  f: 0.86,
  ff: 0.94,
  fff: 0.98,
};

function textoFilho(el: Element | null, tag: string): string | null {
  if (!el) return null;
  for (const child of Array.from(el.children)) {
    if (child.tagName === tag) return child.textContent?.trim() ?? null;
  }
  return null;
}

function primeiroFilho(el: Element | null, tag: string): Element | null {
  if (!el) return null;
  for (const child of Array.from(el.children)) {
    if (child.tagName === tag) return child;
  }
  return null;
}

function filhosPorTag(el: Element | null, tag: string): Element[] {
  if (!el) return [];
  return Array.from(el.children).filter((child) => child.tagName === tag);
}

function lerNumero(texto: string | null | undefined, padrao: number): number {
  if (!texto) return padrao;
  const n = Number(texto);
  return Number.isFinite(n) ? n : padrao;
}

function lerBpmDoCompasso(measure: Element): number | null {
  for (const child of Array.from(measure.children)) {
    if (child.tagName === "sound") {
      const tempoAttr = child.getAttribute("tempo");
      if (tempoAttr) {
        const bpm = Number(tempoAttr);
        if (Number.isFinite(bpm) && bpm > 0) return bpm;
      }
    }
    if (child.tagName === "direction") {
      const sound = primeiroFilho(child, "sound");
      const tempoAttr = sound?.getAttribute("tempo");
      if (tempoAttr) {
        const bpm = Number(tempoAttr);
        if (Number.isFinite(bpm) && bpm > 0) return bpm;
      }
      const dirType = primeiroFilho(child, "direction-type");
      const metronome = primeiroFilho(dirType, "metronome");
      const perMin = lerNumero(textoFilho(metronome, "per-minute"), 0);
      if (perMin > 0) return perMin;
    }
  }
  return null;
}

function lerDinamicaDoElemento(direction: Element): number | null {
  const dirType = primeiroFilho(direction, "direction-type");
  const dynamics = primeiroFilho(dirType, "dynamics");
  if (!dynamics) return null;
  for (const child of Array.from(dynamics.children)) {
    const vel = DINAMICA_VELOCITY[child.tagName.toLowerCase()];
    if (vel !== undefined) return vel;
  }
  return null;
}

function lerPartes(root: Element): ParteTimeline[] {
  const partList = primeiroFilho(root, "part-list");
  const scoreParts = filhosPorTag(partList, "score-part");
  if (scoreParts.length === 0) return [];
  return scoreParts.map((sp, idx) => ({
    id: sp.getAttribute("id") || `P${idx + 1}`,
    nome: textoFilho(sp, "part-name") || `Parte ${idx + 1}`,
    instrumento: textoFilho(primeiroFilho(sp, "score-instrument"), "instrument-name") ?? undefined,
  }));
}

interface LimiteRepeticao {
  inicioIdx: number;
  fimIdx: number;
}

function detectarRepeticoes(measures: Element[]): LimiteRepeticao[] {
  const repeticoes: LimiteRepeticao[] = [];
  let inicioAtual = 0;

  measures.forEach((measure, idx) => {
    const barlines = filhosPorTag(measure, "barline");
    for (const bar of barlines) {
      const repeat = primeiroFilho(bar, "repeat");
      const dir = repeat?.getAttribute("direction");
      if (dir === "forward") inicioAtual = idx;
      if (dir === "backward") {
        repeticoes.push({ inicioIdx: inicioAtual, fimIdx: idx });
        inicioAtual = idx + 1;
      }
    }
  });

  return repeticoes;
}

function expandirOrdemCompassos(measures: Element[]): number[] {
  const repeticoes = detectarRepeticoes(measures);
  if (repeticoes.length === 0) return measures.map((_, i) => i);

  const ordem: number[] = [];
  const jaRepetido = new Set<number>();

  let i = 0;
  let guarda = 0;
  const maxPassos = Math.max(64, measures.length * 4);

  while (i < measures.length && guarda < maxPassos) {
    guarda += 1;
    ordem.push(i);
    const rep = repeticoes.find((r) => r.fimIdx === i);
    if (rep && !jaRepetido.has(rep.fimIdx)) {
      jaRepetido.add(rep.fimIdx);
      i = rep.inicioIdx;
      continue;
    }
    i += 1;
  }

  return ordem;
}

export function parseMusicXmlParaTimeline(xmlOuDoc: string | Document): TimelinePartitura {
  let doc: Document;
  if (typeof xmlOuDoc === "string") {
    if (!xmlOuDoc.trim()) {
      throw new Error("O conteúdo MusicXML está vazio.");
    }
    const parser = new DOMParser();
    doc = parser.parseFromString(xmlOuDoc, "application/xml");
    if (doc.querySelector("parsererror")) {
      throw new Error("Não foi possível interpretar o arquivo MusicXML.");
    }
  } else {
    doc = xmlOuDoc;
  }

  const root = doc.documentElement;
  if (!root || root.tagName !== "score-partwise") {
    throw new Error("Formato MusicXML não suportado (esperado <score-partwise>).");
  }

  const work = primeiroFilho(root, "work");
  const titulo =
    textoFilho(work, "work-title") || textoFilho(root, "movement-title") || "Partitura";

  const partesLista = lerPartes(root);
  const partsElements = filhosPorTag(root, "part");

  const compassos: CompassoTimeline[] = [];
  const eventos: EventoNotaTimeline[] = [];
  let bpmPadrao = 100;
  let totalBatidas = 0;
  let seqEvento = 0;

  partsElements.forEach((partEl, partIdx) => {
    const parteId = partEl.getAttribute("id") || partesLista[partIdx]?.id || `P${partIdx + 1}`;
    if (!partesLista.some((p) => p.id === parteId)) {
      partesLista.push({ id: parteId, nome: `Parte ${partIdx + 1}` });
    }

    const measuresOriginais = filhosPorTag(partEl, "measure");
    const ordemIndices = expandirOrdemCompassos(measuresOriginais);

    let divisions = 1;
    let numerador = 4;
    let denominador = 4;
    let bpmAtual = 100;
    let transposicaoSemitons = 0;
    let velocityAtual = 0.75;
    let cursorGlobalBatidas = 0;

    const tiesAbertos = new Map<string, EventoNotaTimeline>();

    ordemIndices.forEach((measureIdx, execIdx) => {
      const measure = measuresOriginais[measureIdx];
      const numeroCompasso = lerNumero(measure.getAttribute("number"), measureIdx + 1);

      const bpmCompasso = lerBpmDoCompasso(measure);
      if (bpmCompasso !== null) {
        bpmAtual = bpmCompasso;
        if (partIdx === 0 && execIdx === 0) bpmPadrao = bpmCompasso;
      }

      let cursorDivisoes = 0;
      let inicioUltimaNotaDivisoes = 0;
      let maiorAvancoDivisoes = 0;

      for (const child of Array.from(measure.children)) {
        if (child.tagName === "attributes") {
          const novoDiv = lerNumero(textoFilho(child, "divisions"), 0);
          if (novoDiv > 0) divisions = novoDiv;

          const time = primeiroFilho(child, "time");
          if (time) {
            const b = lerNumero(textoFilho(time, "beats"), 0);
            const bt = lerNumero(textoFilho(time, "beat-type"), 0);
            if (b > 0) numerador = b;
            if (bt > 0) denominador = bt;
          }

          const transpose = primeiroFilho(child, "transpose");
          if (transpose) {
            const chromatic = lerNumero(textoFilho(transpose, "chromatic"), 0);
            const octChange = lerNumero(textoFilho(transpose, "octave-change"), 0);
            transposicaoSemitons = chromatic + octChange * 12;
          }
          continue;
        }

        if (child.tagName === "direction") {
          const vel = lerDinamicaDoElemento(child);
          if (vel !== null) velocityAtual = vel;
          continue;
        }

        if (child.tagName === "backup") {
          const dur = lerNumero(textoFilho(child, "duration"), 0);
          cursorDivisoes = Math.max(0, cursorDivisoes - dur);
          continue;
        }

        if (child.tagName === "forward") {
          const dur = lerNumero(textoFilho(child, "duration"), 0);
          cursorDivisoes += dur;
          maiorAvancoDivisoes = Math.max(maiorAvancoDivisoes, cursorDivisoes);
          continue;
        }

        if (child.tagName !== "note") continue;

        const duracaoDivisoes = lerNumero(textoFilho(child, "duration"), 0);
        const ehGrace = primeiroFilho(child, "grace") !== null;
        if (ehGrace || duracaoDivisoes <= 0) continue;

        const ehAcorde = primeiroFilho(child, "chord") !== null;
        const inicioDivisoes = ehAcorde ? inicioUltimaNotaDivisoes : cursorDivisoes;
        if (!ehAcorde) {
          inicioUltimaNotaDivisoes = cursorDivisoes;
          cursorDivisoes += duracaoDivisoes;
          maiorAvancoDivisoes = Math.max(maiorAvancoDivisoes, cursorDivisoes);
        }

        const ehPausa = primeiroFilho(child, "rest") !== null;
        if (ehPausa) continue;

        const pitch = primeiroFilho(child, "pitch");
        if (!pitch) continue;

        const step = textoFilho(pitch, "step") || "C";
        const alter = lerNumero(textoFilho(pitch, "alter"), 0);
        const oitava = lerNumero(textoFilho(pitch, "octave"), 4);
        const midiBruto = pitchParaMidi(step, alter, oitava) + transposicaoSemitons;
        const midi = Math.max(0, Math.min(127, midiBruto));
        const voz = textoFilho(child, "voice") || "1";

        const inicioBatidas = cursorGlobalBatidas + inicioDivisoes / divisions;
        const duracaoBatidas = duracaoDivisoes / divisions;

        const ties = filhosPorTag(child, "tie").map((t) => t.getAttribute("type"));
        const temTieStop = ties.includes("stop");
        const temTieStart = ties.includes("start");
        const chaveTie = `${parteId}:${voz}:${midi}`;

        if (temTieStop && tiesAbertos.has(chaveTie)) {
          const eventoAnterior = tiesAbertos.get(chaveTie)!;
          eventoAnterior.duracaoBatidas += duracaoBatidas;
          if (!temTieStart) tiesAbertos.delete(chaveTie);
          continue;
        }

        seqEvento += 1;
        const evento: EventoNotaTimeline = {
          id: `${parteId}-m${execIdx + 1}-${seqEvento}`,
          parteId,
          voz,
          compasso: numeroCompasso,
          inicioBatidas,
          duracaoBatidas,
          midi,
          cifra: formatarCifraPitch(step, alter),
          oitava,
          velocity: velocityAtual,
          ehAcorde,
        };

        eventos.push(evento);
        if (temTieStart) {
          tiesAbertos.set(chaveTie, evento);
        }
      }

      const duracaoPadraoCompasso = numerador * (4 / denominador);
      const duracaoCompassoBatidas =
        maiorAvancoDivisoes > 0 ? maiorAvancoDivisoes / divisions : duracaoPadraoCompasso;

      if (partIdx === 0) {
        compassos.push({
          numero: numeroCompasso,
          inicioBatidas: cursorGlobalBatidas,
          duracaoBatidas: duracaoCompassoBatidas,
          numerador,
          denominador,
          bpm: bpmAtual,
        });
      }

      cursorGlobalBatidas += duracaoCompassoBatidas;
    });

    totalBatidas = Math.max(totalBatidas, cursorGlobalBatidas);
  });

  eventos.sort((a, b) => {
    if (a.inicioBatidas !== b.inicioBatidas) return a.inicioBatidas - b.inicioBatidas;
    if (a.parteId !== b.parteId) return a.parteId.localeCompare(b.parteId);
    return a.midi - b.midi;
  });

  return {
    titulo,
    bpmPadrao,
    totalBatidas,
    partes: partesLista,
    compassos,
    eventos,
  };
}

export async function resolverFonteParaTimeline(
  source: FontePartitura,
  signal?: AbortSignal,
): Promise<TimelinePartitura | null> {
  if (source === null) return null;

  if (typeof Document !== "undefined" && source instanceof Document) {
    return parseMusicXmlParaTimeline(source);
  }

  if (typeof Blob !== "undefined" && source instanceof Blob) {
    const buffer = await source.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    if (ehAssinaturaZip(bytes)) {
      const xml = await extrairXmlDeMxl(bytes);
      return parseMusicXmlParaTimeline(xml);
    }
    const texto = new TextDecoder().decode(bytes);
    return parseMusicXmlParaTimeline(texto);
  }

  if (typeof source === "string") {
    const limpa = source.trim();
    if (!limpa) throw new Error("A fonte MusicXML está vazia.");
    if (limpa.startsWith("<")) {
      return parseMusicXmlParaTimeline(limpa);
    }
    const resposta = await fetch(limpa, { signal });
    if (!resposta.ok) {
      throw new Error(`Falha ao carregar partitura (${resposta.status}).`);
    }
    const buffer = await resposta.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    if (ehAssinaturaZip(bytes)) {
      const xml = await extrairXmlDeMxl(bytes);
      return parseMusicXmlParaTimeline(xml);
    }
    const texto = new TextDecoder().decode(bytes);
    return parseMusicXmlParaTimeline(texto);
  }

  return null;
}

import type { EscalaMaterializadaDto } from "../../api/kubb/types/EscalaMaterializadaDto";
import type { NotaDto } from "../../api/kubb/types/NotaDto";

export type StepMusicXml = "A" | "B" | "C" | "D" | "E" | "F" | "G";
export type AcidenteMusicXml = "double-flat" | "flat" | "sharp" | "double-sharp";

export interface CifraParseada {
  step: StepMusicXml;
  alter: -2 | -1 | 0 | 1 | 2;
  accidental?: AcidenteMusicXml;
}

export interface OpcoesMusicXml {
  titulo?: string;
  compositor?: string;
  nomeParte?: string;
  compasso?: readonly [number, number];
  clave?: "G" | "F";
  harmonico?: boolean;
}

const STEPS_VALIDOS = new Set<string>(["A", "B", "C", "D", "E", "F", "G"]);

export const ESCALA_DO_EXEMPLO_XML = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="4.0">
  <work>
    <work-title>Escala de Dó Maior</work-title>
  </work>
  <part-list>
    <score-part id="P1">
      <part-name>Maestro</part-name>
    </score-part>
  </part-list>
  <part id="P1">
    <measure number="1">
      <attributes>
        <divisions>1</divisions>
        <key><fifths>0</fifths></key>
        <time><beats>4</beats><beat-type>4</beat-type></time>
        <clef><sign>G</sign><line>2</line></clef>
      </attributes>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
    </measure>
    <measure number="2">
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>A</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>B</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>C</step><octave>5</octave></pitch><duration>1</duration><type>quarter</type></note>
    </measure>
  </part>
</score-partwise>`;

function escaparXml(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function parseCifraMaestro(cifra: string): CifraParseada {
  const limpa = cifra.trim();
  const base = limpa.charAt(0).toUpperCase();
  const step: StepMusicXml = STEPS_VALIDOS.has(base) ? (base as StepMusicXml) : "C";
  const resto = limpa.slice(1).replace(/\d+$/g, "");

  let alter = 0;
  for (const ch of resto) {
    if (ch === "#" || ch === "♯") alter += 1;
    else if (ch === "b" || ch === "♭") alter -= 1;
  }

  const clamped = Math.max(-2, Math.min(2, alter)) as -2 | -1 | 0 | 1 | 2;
  const accidental: AcidenteMusicXml | undefined =
    clamped === -2
      ? "double-flat"
      : clamped === -1
        ? "flat"
        : clamped === 1
          ? "sharp"
          : clamped === 2
            ? "double-sharp"
            : undefined;

  return { step, alter: clamped, accidental };
}

function inferirClave(notas: readonly NotaDto[], claveExplicita?: "G" | "F"): "G" | "F" {
  if (claveExplicita) return claveExplicita;
  if (notas.length === 0) return "G";
  const todasGraves = notas.every((n) => Number(n.midi) < 58);
  return todasGraves ? "F" : "G";
}

function renderNotaXml(nota: NotaDto, emAcorde: boolean): string {
  const { step, alter, accidental } = parseCifraMaestro(nota.cifra);
  const oitava = Number.isFinite(Number(nota.oitava)) ? Math.trunc(Number(nota.oitava)) : 4;
  const alterTag = alter !== 0 ? `<alter>${alter}</alter>` : "";
  const accidentalTag = accidental ? `<accidental>${accidental}</accidental>` : "";
  const chordTag = emAcorde ? "<chord/>" : "";
  return `      <note>${chordTag}<pitch><step>${step}</step>${alterTag}<octave>${oitava}</octave></pitch><duration>1</duration><type>quarter</type>${accidentalTag}</note>`;
}

export function notasParaMusicXml(
  notas: readonly NotaDto[],
  opcoes: OpcoesMusicXml = {},
): string {
  const titulo = opcoes.titulo?.trim() || "Partitura Maestro";
  const compositor = opcoes.compositor?.trim();
  const nomeParte = opcoes.nomeParte?.trim() || "Maestro";
  const [beats, beatType] = opcoes.compasso ?? [4, 4];
  const clave = inferirClave(notas, opcoes.clave);
  const linhaClave = clave === "F" ? 4 : 2;
  const harmonico = Boolean(opcoes.harmonico);

  const compassos: string[] = [];

  if (notas.length === 0) {
    compassos.push(
      `    <measure number="1">
      <attributes>
        <divisions>1</divisions>
        <key><fifths>0</fifths></key>
        <time><beats>${beats}</beats><beat-type>${beatType}</beat-type></time>
        <clef><sign>${clave}</sign><line>${linhaClave}</line></clef>
      </attributes>
      <note><rest/><duration>${beats}</duration><type>whole</type></note>
    </measure>`,
    );
  } else if (harmonico) {
    const linhasNotas = notas.map((nota, idx) => renderNotaXml(nota, idx > 0)).join("\n");
    compassos.push(
      `    <measure number="1">
      <attributes>
        <divisions>1</divisions>
        <key><fifths>0</fifths></key>
        <time><beats>${beats}</beats><beat-type>${beatType}</beat-type></time>
        <clef><sign>${clave}</sign><line>${linhaClave}</line></clef>
      </attributes>
${linhasNotas}
    </measure>`,
    );
  } else {
    const porCompasso = Math.max(1, beats);
    for (let i = 0; i < notas.length; i += porCompasso) {
      const numero = Math.floor(i / porCompasso) + 1;
      const grupo = notas.slice(i, i + porCompasso);
      const attrs =
        numero === 1
          ? `      <attributes>
        <divisions>1</divisions>
        <key><fifths>0</fifths></key>
        <time><beats>${beats}</beats><beat-type>${beatType}</beat-type></time>
        <clef><sign>${clave}</sign><line>${linhaClave}</line></clef>
      </attributes>\n`
          : "";
      const linhasNotas = grupo.map((nota) => renderNotaXml(nota, false)).join("\n");
      compassos.push(`    <measure number="${numero}">\n${attrs}${linhasNotas}\n    </measure>`);
    }
  }

  const identificacao = compositor
    ? `\n  <identification>\n    <creator type="composer">${escaparXml(compositor)}</creator>\n  </identification>`
    : "";

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="4.0">
  <work>
    <work-title>${escaparXml(titulo)}</work-title>
  </work>${identificacao}
  <part-list>
    <score-part id="P1">
      <part-name>${escaparXml(nomeParte)}</part-name>
    </score-part>
  </part-list>
  <part id="P1">
${compassos.join("\n")}
  </part>
</score-partwise>`;
}

export function escalaMaestroParaMusicXml(escala: EscalaMaterializadaDto): string {
  const notas = escala.notas.map((item) => item.nota);
  const direcao = escala.direcao?.nomeDirecao ? ` (${escala.direcao.nomeDirecao})` : "";
  return notasParaMusicXml(notas, {
    titulo: `${escala.nomeEscala} — ${escala.tonica.cifra}${escala.tonica.oitava}${direcao}`,
    compositor: `Maestro · ${escala.referenciaHz} Hz`,
    nomeParte: "Escala",
  });
}

export function intervaloMaestroParaMusicXml(
  notaInicial: NotaDto,
  notaFinal: NotaDto,
  opcoes: { titulo?: string; harmonico?: boolean } = {},
): string {
  return notasParaMusicXml([notaInicial, notaFinal], {
    titulo:
      opcoes.titulo ??
      `Intervalo ${notaInicial.cifra}${notaInicial.oitava} → ${notaFinal.cifra}${notaFinal.oitava}`,
    nomeParte: "Intervalo",
    harmonico: opcoes.harmonico ?? false,
  });
}

export function baixarMusicXml(xml: string, nomeBase = "partitura-maestro"): void {
  const slug =
    nomeBase
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "partitura-maestro";

  const blob = new Blob([xml], { type: "application/vnd.recordare.musicxml+xml" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${slug}.musicxml`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

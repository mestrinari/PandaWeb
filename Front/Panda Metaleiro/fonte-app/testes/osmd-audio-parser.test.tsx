import { describe, expect, it } from "vitest";
import { ESCALA_DO_EXEMPLO_XML } from "../src/modulos/OSMD/maestroParaMusicXml";
import {
  formatarCifraPitch,
  midiParaFrequencia,
  normalizarReferenciaHz,
  pitchParaMidi,
} from "../src/modulos/OSMD/audio/afinacao";
import {
  parseMusicXmlParaTimeline,
  resolverFonteParaTimeline,
} from "../src/modulos/OSMD/audio/parserMusicXml";

describe("OSMD Áudio — Etapa 1 (Afinação e Parser MusicXML)", () => {
  it("calcula frequências e MIDI preservando referenciaHz 420–460", () => {
    expect(midiParaFrequencia(69, 440)).toBe(440);
    expect(midiParaFrequencia(69, 442)).toBe(442);
    expect(normalizarReferenciaHz(400)).toBe(420);
    expect(normalizarReferenciaHz(490)).toBe(460);
    expect(normalizarReferenciaHz(Number.NaN)).toBe(440);

    expect(pitchParaMidi("C", 0, 4)).toBe(60);
    expect(pitchParaMidi("B", 1, 3)).toBe(60); // B#3 == MIDI 60
    expect(pitchParaMidi("C", -1, 4)).toBe(59); // Cb4 == MIDI 59
    expect(pitchParaMidi("F", 1, 4)).toBe(66);
    expect(pitchParaMidi("E", 1, 5)).toBe(77);

    expect(formatarCifraPitch("B", 2)).toBe("B##");
    expect(formatarCifraPitch("E", -2)).toBe("Ebb");
  });

  it("faz parse de ESCALA_DO_EXEMPLO_XML com 2 compassos e 8 notas", () => {
    const timeline = parseMusicXmlParaTimeline(ESCALA_DO_EXEMPLO_XML);
    expect(timeline.titulo).toBe("Escala de Dó Maior");
    expect(timeline.compassos).toHaveLength(2);
    expect(timeline.totalBatidas).toBe(8);
    expect(timeline.eventos).toHaveLength(8);
    expect(timeline.eventos.map((e) => e.midi)).toEqual([60, 62, 64, 65, 67, 69, 71, 72]);
    expect(timeline.eventos.map((e) => e.inicioBatidas)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it("suporta acordes (<chord/>), múltiplas vozes (<backup>) e pausas (<rest/>)", () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">
  <part-list><score-part id="P1"><part-name>Violão</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes>
        <divisions>2</divisions>
        <time><beats>4</beats><beat-type>4</beat-type></time>
      </attributes>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><voice>1</voice></note>
      <note><chord/><pitch><step>E</step><octave>4</octave></pitch><duration>4</duration><voice>1</voice></note>
      <note><chord/><pitch><step>G</step><octave>4</octave></pitch><duration>4</duration><voice>1</voice></note>
      <backup><duration>4</duration></backup>
      <note><rest/><duration>2</duration><voice>2</voice></note>
      <note><pitch><step>C</step><octave>3</octave></pitch><duration>2</duration><voice>2</voice></note>
    </measure>
  </part>
</score-partwise>`;

    const timeline = parseMusicXmlParaTimeline(xml);
    const acorde = timeline.eventos.filter((e) => e.voz === "1");
    expect(acorde).toHaveLength(3);
    expect(acorde.every((e) => e.inicioBatidas === 0)).toBe(true);
    expect(acorde.map((e) => e.ehAcorde)).toEqual([false, true, true]);

    const baixo = timeline.eventos.find((e) => e.voz === "2");
    expect(baixo?.midi).toBe(48);
    expect(baixo?.inicioBatidas).toBe(1);
    expect(baixo?.duracaoBatidas).toBe(1);
  });

  it("funde notas ligadas (<tie start/stop>) e aplica <sound tempo> + <repeat>", () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">
  <part-list><score-part id="P1"><part-name>Lead</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes>
        <divisions>1</divisions>
        <time><beats>2</beats><beat-type>4</beat-type></time>
      </attributes>
      <sound tempo="128"/>
      <note>
        <pitch><step>A</step><octave>4</octave></pitch>
        <duration>1</duration>
        <tie type="start"/>
      </note>
      <note>
        <pitch><step>A</step><octave>4</octave></pitch>
        <duration>1</duration>
        <tie type="stop"/>
      </note>
      <barline location="right"><repeat direction="backward"/></barline>
    </measure>
  </part>
</score-partwise>`;

    const timeline = parseMusicXmlParaTimeline(xml);
    expect(timeline.bpmPadrao).toBe(128);
    expect(timeline.compassos).toHaveLength(2);
    expect(timeline.totalBatidas).toBe(4);
    expect(timeline.eventos).toHaveLength(2);
    expect(timeline.eventos[0].duracaoBatidas).toBe(2);
    expect(timeline.eventos[1].inicioBatidas).toBe(2);
    expect(timeline.eventos[1].duracaoBatidas).toBe(2);
  });

  it("resolve null, XML string e File XML em resolverFonteParaTimeline", async () => {
    expect(await resolverFonteParaTimeline(null)).toBeNull();

    const deString = await resolverFonteParaTimeline(ESCALA_DO_EXEMPLO_XML);
    expect(deString?.eventos).toHaveLength(8);

    const arquivo = new File([ESCALA_DO_EXEMPLO_XML], "escala.musicxml", {
      type: "application/xml",
    });
    const deArquivo = await resolverFonteParaTimeline(arquivo);
    expect(deArquivo?.titulo).toBe("Escala de Dó Maior");
  });
});

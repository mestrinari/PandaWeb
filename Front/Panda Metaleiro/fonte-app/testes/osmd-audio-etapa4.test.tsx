import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ESCALA_DO_EXEMPLO_XML } from "../src/modulos/OSMD/maestroParaMusicXml";
import { ehAssinaturaZip, extrairXmlDeMxl } from "../src/modulos/OSMD/audio/mxl";
import {
  parseMusicXmlParaTimeline,
  resolverFonteParaTimeline,
} from "../src/modulos/OSMD/audio/parserMusicXml";
import {
  CLASSE_NOTA_DESTACADA,
  aplicarDestaqueSvg,
  limparDestaqueSvg,
} from "../src/modulos/OSMD/audio/sincronizadorSvg";

describe("OSMD Áudio — Etapa 4 (.mxl comprimido e Sincronizador SVG)", () => {
  it("extrai MusicXML válido de vendor/MaestroPartitura/example/escala-do.mxl via Blob", async () => {
    const caminhoMxl = resolve(
      process.cwd(),
      "vendor/MaestroPartitura/example/escala-do.mxl",
    );
    const bytes = new Uint8Array(readFileSync(caminhoMxl));
    expect(ehAssinaturaZip(bytes)).toBe(true);

    const xml = await extrairXmlDeMxl(bytes);
    expect(xml).toContain("<score-partwise");

    const blob = new Blob([bytes], { type: "application/vnd.recordare.musicxml" });
    const timeline = await resolverFonteParaTimeline(blob);
    expect(timeline).not.toBeNull();
    expect(timeline!.eventos.length).toBeGreaterThanOrEqual(8);
    expect(timeline!.compassos.length).toBeGreaterThanOrEqual(2);
  });

  it("destaca elementos .vf-stavenote no SVG durante a reprodução e limpa ao pausar/parar", () => {
    const timeline = parseMusicXmlParaTimeline(ESCALA_DO_EXEMPLO_XML);
    const container = document.createElement("div");
    container.innerHTML = `
      <div data-partitura-renderer="">
        <svg>
          <g class="vf-stavenote"></g>
          <g class="vf-stavenote"></g>
          <g class="vf-stavenote"></g>
          <g class="vf-stavenote"></g>
        </svg>
      </div>
    `;

    const notas = Array.from(container.querySelectorAll(".vf-stavenote"));

    const qtd1 = aplicarDestaqueSvg(container, {
      timeline,
      estado: "tocando",
      batidaAtual: 0,
      partesMutadas: [],
    });
    expect(qtd1).toBe(1);
    expect(notas[0].classList.contains(CLASSE_NOTA_DESTACADA)).toBe(true);
    expect(notas[2].classList.contains(CLASSE_NOTA_DESTACADA)).toBe(false);

    const qtd2 = aplicarDestaqueSvg(container, {
      timeline,
      estado: "tocando",
      batidaAtual: 2.05,
      partesMutadas: [],
    });
    expect(qtd2).toBe(1);
    expect(notas[0].classList.contains(CLASSE_NOTA_DESTACADA)).toBe(false);
    expect(notas[2].classList.contains(CLASSE_NOTA_DESTACADA)).toBe(true);

    const qtdPausado = aplicarDestaqueSvg(container, {
      timeline,
      estado: "pausado",
      batidaAtual: 2.05,
      partesMutadas: [],
    });
    expect(qtdPausado).toBe(0);
    expect(container.querySelectorAll(`.${CLASSE_NOTA_DESTACADA}`)).toHaveLength(0);

    notas[1].classList.add(CLASSE_NOTA_DESTACADA);
    limparDestaqueSvg(container);
    expect(container.querySelectorAll(`.${CLASSE_NOTA_DESTACADA}`)).toHaveLength(0);
  });
});

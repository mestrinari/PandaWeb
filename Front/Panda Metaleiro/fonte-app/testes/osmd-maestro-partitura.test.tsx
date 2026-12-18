import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import type { EscalaMaterializadaDto } from "../src/api/kubb/types/EscalaMaterializadaDto";
import type { NotaDto } from "../src/api/kubb/types/NotaDto";
import {
  ESCALA_DO_EXEMPLO_XML,
  escalaMaestroParaMusicXml,
  intervaloMaestroParaMusicXml,
  notasParaMusicXml,
  parseCifraMaestro,
} from "../src/modulos/OSMD/maestroParaMusicXml";

const ultimaChamadaPartitura = vi.hoisted(() => ({ props: null as Record<string, unknown> | null }));

vi.mock("maestro-partitura", () => ({
  Partitura: (props: Record<string, unknown>) => {
    ultimaChamadaPartitura.props = props;
    return (
      <div
        data-testid="mock-partitura"
        data-source-type={props.source instanceof File ? "file" : typeof props.source}
        data-zoom={String(props.zoom)}
        data-backend={String(props.backend)}
        data-compact={String(props.compact)}
        data-page-format={String(props.pageFormat)}
      >
        {String(props.source ?? "")}
      </div>
    );
  },
}));

import { ScoreView } from "../src/modulos/OSMD/ScoreView";

afterEach(() => {
  cleanup();
  ultimaChamadaPartitura.props = null;
});

function nota(id: number, nome: string, cifra: string, midi: number, oitava: number): NotaDto {
  return { id, nome, cifra, midi, hz: 440, oitava };
}

describe("OSMD + MaestroPartitura (Opção A)", () => {
  it("faz parse exato de cifras Maestro sem converter enarmonias", () => {
    expect(parseCifraMaestro("C")).toEqual({ step: "C", alter: 0, accidental: undefined });
    expect(parseCifraMaestro("F#")).toEqual({ step: "F", alter: 1, accidental: "sharp" });
    expect(parseCifraMaestro("Db")).toEqual({ step: "D", alter: -1, accidental: "flat" });
    expect(parseCifraMaestro("B##")).toEqual({ step: "B", alter: 2, accidental: "double-sharp" });
    expect(parseCifraMaestro("Ebb")).toEqual({ step: "E", alter: -2, accidental: "double-flat" });
    expect(parseCifraMaestro("E#")).toEqual({ step: "E", alter: 1, accidental: "sharp" });
    expect(parseCifraMaestro("Cb")).toEqual({ step: "C", alter: -1, accidental: "flat" });
  });

  it("gera MusicXML preservando B#3, Cb4, B##4, E#5 e modo harmônico", () => {
    const xml = notasParaMusicXml(
      [
        nota(10, "SI#", "B#", 60, 3),
        nota(11, "DOb", "Cb", 59, 4),
        nota(12, "SI##", "B##", 73, 4),
        nota(13, "MI#", "E#", 77, 5),
      ],
      { titulo: "Enarmonias & Acidentes", harmonico: true },
    );

    expect(xml).toContain("<work-title>Enarmonias &amp; Acidentes</work-title>");
    expect(xml).toContain("<pitch><step>B</step><alter>1</alter><octave>3</octave></pitch>");
    expect(xml).toContain("<pitch><step>C</step><alter>-1</alter><octave>4</octave></pitch>");
    expect(xml).toContain("<pitch><step>B</step><alter>2</alter><octave>4</octave></pitch>");
    expect(xml).toContain("<pitch><step>E</step><alter>1</alter><octave>5</octave></pitch>");
    expect(xml).toContain("<accidental>double-sharp</accidental>");
    expect(xml).toContain("<chord/>");
  });

  it("converte EscalaMaterializadaDto e intervalos do Maestro em MusicXML", () => {
    const escala: EscalaMaterializadaDto = {
      escalaId: 1,
      nomeEscala: "Fá# Maior",
      escalaFormaId: 1,
      direcao: { direcaoId: 1, nomeDirecao: "Ascendente" },
      tonica: nota(66, "FA#", "F#", 66, 4),
      referenciaHz: 442,
      cardinalidade: 7,
      cardinalidadeTermo: null,
      classificacoes: [],
      formula: {} as any,
      incluirFechamento: true,
      notas: [
        { nota: nota(66, "FA#", "F#", 66, 4) } as any,
        { nota: nota(77, "MI#", "E#", 77, 5) } as any,
      ],
    };

    const xmlEscala = escalaMaestroParaMusicXml(escala);
    expect(xmlEscala).toContain("Fá# Maior — F#4 (Ascendente)");
    expect(xmlEscala).toContain("<creator type=\"composer\">Maestro · 442 Hz</creator>");
    expect(xmlEscala).toContain("<step>E</step><alter>1</alter><octave>5</octave>");

    const xmlIntervalo = intervaloMaestroParaMusicXml(
      nota(66, "FA#", "F#", 66, 4),
      nota(73, "DO#", "C#", 73, 5),
      { harmonico: true },
    );
    expect(xmlIntervalo).toContain("Intervalo F#4 → C#5");
    expect(xmlIntervalo).toContain("<chord/>");
  });

  it("renderiza ScoreView com MaestroPartitura, mantém compatibilidade com url e aplica controles", () => {
    render(<ScoreView url="/partituras/teste.musicxml" />);

    const visor = screen.getByTestId("mock-partitura");
    expect(visor.textContent).toBe("/partituras/teste.musicxml");
    expect(visor.dataset.zoom).toBe("1");
    expect(visor.dataset.backend).toBe("svg");

    fireEvent.click(screen.getByRole("button", { name: /aumentar zoom/i }));
    expect(screen.getByTestId("mock-partitura").dataset.zoom).toBe("1.1");

    fireEvent.click(screen.getByRole("button", { name: /^canvas$/i }));
    expect(screen.getByTestId("mock-partitura").dataset.backend).toBe("canvas");

    fireEvent.click(screen.getByLabelText(/compacto/i));
    expect(screen.getByTestId("mock-partitura").dataset.compact).toBe("true");

    fireEvent.change(screen.getByLabelText(/formato da página/i), {
      target: { value: "A4 L" },
    });
    expect(screen.getByTestId("mock-partitura").dataset.pageFormat).toBe("A4 L");

    const file = new File([ESCALA_DO_EXEMPLO_XML], "escala-do.musicxml", {
      type: "application/xml",
    });
    fireEvent.change(screen.getByLabelText(/abrir arquivo musicxml ou mxl/i), {
      target: { files: [file] },
    });
    expect(screen.getByTestId("mock-partitura").dataset.sourceType).toBe("file");
  });

  it("exibe player de áudio integrado no ScoreView com timeline carregada", async () => {
    render(<ScoreView source={ESCALA_DO_EXEMPLO_XML} />);

    const player = screen.getByRole("region", { name: /player de áudio da partitura/i });
    expect(player).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByText(/compasso 1 \/ 2/i)).toBeTruthy();
    });
    expect(screen.getByRole("button", { name: /tocar partitura/i })).toBeTruthy();
    expect(screen.getByLabelText(/timbre da síntese/i)).toBeTruthy();
  });

  it("abre a página Partitura pela Home, equipa redimensionamento, alterna exemplo enarmônico e retorna foco ao fechar", async () => {
    render(<App />);

    const botaoAbrir = screen.getByRole("button", { name: /partitura \(osmd\)/i });
    expect(botaoAbrir.id).toBe("abrir-partitura");
    fireEvent.click(botaoAbrir);

    const visor = await screen.findByTestId("mock-partitura", {}, { timeout: 5000 });
    expect(visor.textContent).toContain("Escala de Dó Maior");

    await waitFor(() => {
      const painel = document.querySelector<HTMLElement>(".osmd-panel");
      expect(painel?.dataset.redimAlvo).toBe("true");
    });

    fireEvent.click(screen.getByRole("button", { name: /fá♯ maior/i }));
    expect(screen.getByTestId("mock-partitura").textContent).toContain(
      "<pitch><step>E</step><alter>1</alter><octave>5</octave></pitch>",
    );

    fireEvent.click(screen.getByRole("button", { name: /voltar à clareira/i }));
    await waitFor(() => {
      expect(screen.queryByTestId("mock-partitura")).toBeNull();
    });
    expect(document.activeElement?.id).toBe("abrir-partitura");
  });
});

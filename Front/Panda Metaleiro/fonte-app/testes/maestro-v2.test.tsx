import { describe, expect, test } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { Tracker, note } from "../src/componentes/maestro-v2/pitch";
import MaestroV2Tab from "../src/modulos/tutor/abas/MaestroV2Tab";

describe("Maestro v2 pitch tracker", () => {
  test("detecta senoide de 440 Hz como Lá4 e ignora silêncio", () => {
    const rate = 44100;
    const size = 4096;
    const tracker = new Tracker(size);

    const silencio = new Float32Array(size);
    expect(tracker.read(silencio, rate).hz).toBe(0);

    const seno = Float32Array.from({ length: size }, (_, i) =>
      0.5 * Math.sin((2 * Math.PI * 440 * i) / rate),
    );
    const leitura = tracker.read(seno, rate);
    expect(leitura.hz).toBeGreaterThan(438);
    expect(leitura.hz).toBeLessThan(442);
    expect(leitura.clarity).toBeGreaterThan(0.9);

    const nota = note(440, 440);
    expect(nota.name).toBe("Lá4");
    expect(nota.cents).toBeCloseTo(0, 5);
  });
});

describe("MaestroV2Tab", () => {
  test("renderiza Metrônomo e Afinador v2 e permite ajustar BPM e células da matriz", () => {
    render(<MaestroV2Tab />);

    const metronomo = screen.getByRole("region", { name: "Metrônomo" });
    const afinador = screen.getByRole("region", { name: "Afinador" });

    expect(metronomo).toBeInTheDocument();
    expect(afinador).toBeInTheDocument();

    expect(within(metronomo).getByText("120")).toBeInTheDocument();
    fireEvent.click(within(metronomo).getByRole("button", { name: "Aumentar BPM" }));
    expect(within(metronomo).getByText("121")).toBeInTheDocument();

    const celula = within(metronomo).getByRole("button", {
      name: "Clique, pulso 1, divisão 2",
    });
    expect(celula).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(celula);
    expect(celula).toHaveAttribute("aria-pressed", "true");
  });
});

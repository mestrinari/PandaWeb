import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useMaestroConfigStore } from "../src/api/maestro/useMaestroSessao";
import { useAfinadorMaestro } from "../src/componentes/afinador/useAfinadorMaestro";
import AfinadorMochila from "../src/modulos/mochila/abas/AfinadorMochila";

afterEach(() => {
  cleanup();
  useMaestroConfigStore.getState().resetarConfig();
});

describe("Maestro — Etapa 5 (Afinador N15 e N12)", () => {
  it("consulta N15 e N12 via useAfinadorMaestro e ignora Hz inválido", async () => {
    const { result } = renderHook(() =>
      useAfinadorMaestro({
        ativo: false,
        hzDetectado: null,
        referenciaHz: 440,
        modoSimulado: true,
      }),
    );

    const invalido = await act(() => result.current.consultarFrequenciaManual(0));
    expect(invalido).toBeNull();
    expect(await act(() => result.current.consultarFrequenciaManual(Number.NaN))).toBeNull();

    const leitura = await act(() => result.current.consultarFrequenciaManual(261.6256));
    expect(leitura?.midiMaisProximo).toBe(60);
    expect(leitura?.notaPrincipal.cifra).toBe("C");
    expect(leitura?.enarmonias.some((e) => e.cifra === "B#" && e.oitava === 3)).toBe(true);

    const viz = await act(() => result.current.consultarVizinhas(2));
    expect(viz?.abaixo).toHaveLength(2);
    expect(viz?.acima).toHaveLength(2);
  });

  it("alterna AfinadorMochila para Precisão Maestro (N15), identifica nota e carrega vizinhas (N12)", async () => {
    render(<AfinadorMochila />);

    fireEvent.click(screen.getByRole("button", { name: /precisão maestro \(n15\)/i }));
    fireEvent.change(screen.getByLabelText(/frequência manual para n15/i), {
      target: { value: "261.63" },
    });
    fireEvent.click(screen.getByRole("button", { name: /identificar \(n15\)/i }));

    await waitFor(() => {
      expect(screen.getByText(/c4/i)).toBeTruthy();
      expect(screen.getByText(/midi real 60\.000/i)).toBeTruthy();
      expect(screen.getByText(/enarmonias: b#3/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: /ver vizinhas \(n12\)/i }));
    await waitFor(() => {
      expect(screen.getByText(/vizinhas \(n12\):/i)).toBeTruthy();
      expect(screen.getByText(/b3 \(−1\)/i)).toBeTruthy();
      expect(screen.getByText(/c#4 \(\+1\)/i)).toBeTruthy();
    });
  });
});

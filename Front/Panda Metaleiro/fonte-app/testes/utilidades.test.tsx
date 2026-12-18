import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { SessaoAudio } from "../src/audio/sessao/SessaoAudio";
import { Tema } from "../src/compartilhado/tema";
import UtilitiesTab from "../src/modulos/tutor/abas/UtilitiesTab";
import { plataformaFalsa } from "./fixtures/plataformaAudio";
import { wavPCM } from "./fixtures/audio";

async function criarSessaoComTake() {
  const fake = plataformaFalsa();
  const sessao = new SessaoAudio(fake.plataforma);
  const arquivo = new File([wavPCM()], "utilidades.wav");
  Object.defineProperties(arquivo, {
    type: { value: "audio/wav" },
    arrayBuffer: { value: async () => new ArrayBuffer(128) },
  });
  await sessao.importar(arquivo);
  const take = sessao.estadoAtual().take!;
  return { sessao, take, fake };
}

describe("UtilitiesTab", () => {
  test("exibe aviso sem take e mantém Metrônomo e Afinador disponíveis", () => {
    render(
      <Tema nome="bambu">
        <UtilitiesTab take={null} />
      </Tema>,
    );

    expect(screen.getByText(/Nenhum take carregado no momento/i)).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Metrônomo" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Afinador cromático" })).toBeInTheDocument();
  });

  test("renderiza controles do take (play, zoom, marcação e volume) e permite recolher e redimensionar cards", async () => {
    const { sessao, take } = await criarSessaoComTake();
    const spyVolume = vi.spyOn(sessao, "definirVolume");

    render(
      <Tema nome="bambu">
        <UtilitiesTab audio={sessao} take={take} />
      </Tema>,
    );

    expect(screen.getByRole("button", { name: "Tocar" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pausar" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Parar" })).toBeInTheDocument();

    const zoomSlider = screen.getByRole("slider", { name: "Zoom do take" });
    fireEvent.change(zoomSlider, { target: { value: "12" } });
    expect(screen.getByText("Zoom (12×)")).toBeInTheDocument();

    const volumeSlider = screen.getByRole("slider", { name: "Volume do take" });
    fireEvent.change(volumeSlider, { target: { value: "55" } });
    expect(spyVolume).toHaveBeenCalledWith(0.55);

    expect(screen.getByRole("button", { name: "Marcar início aqui" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Marcar fim aqui" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Limpar marcação" })).toBeDisabled();

    // Recolher e expandir Metrônomo
    const cardMetronomo = screen.getByRole("region", { name: "Metrônomo" }).closest("article")!;
    const botaoRecolherMetronomo = within(cardMetronomo).getByRole("button", { name: "Recolher" });
    expect(botaoRecolherMetronomo).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(botaoRecolherMetronomo);
    expect(within(cardMetronomo).getByRole("button", { name: "Expandir" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(cardMetronomo.querySelector(".utilidade-card-body")).toHaveAttribute("hidden");

    fireEvent.click(within(cardMetronomo).getByRole("button", { name: "Expandir" }));
    expect(within(cardMetronomo).getByRole("button", { name: "Recolher" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );

    // Presets de tamanho e redimensionamento por arraste
    const grupoTamanho = within(cardMetronomo).getByRole("group", {
      name: "Tamanho de Metrônomo",
    });
    fireEvent.click(within(grupoTamanho).getByRole("button", { name: "P" }));
    expect(cardMetronomo.style.width).toBe("360px");

    fireEvent.click(within(grupoTamanho).getByRole("button", { name: "G" }));
    expect(cardMetronomo.style.width).toBe("100%");

    fireEvent.click(within(grupoTamanho).getByRole("button", { name: "Auto" }));
    expect(cardMetronomo.style.width).toBe("");

    const cardAfinador = screen
      .getByRole("region", { name: "Afinador cromático" })
      .closest("article")!;
    vi.spyOn(cardAfinador, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: 400,
      height: 350,
      right: 400,
      bottom: 350,
      x: 0,
      y: 0,
      toJSON: () => {},
    });

    const alca = within(cardAfinador).getByRole("button", {
      name: "Redimensionar Afinador cromático",
    });
    fireEvent.pointerDown(alca, { clientX: 400, clientY: 350 });
    fireEvent.pointerMove(window, { clientX: 520, clientY: 430 });
    fireEvent.pointerUp(window);

    expect(cardAfinador.style.width).toBe("520px");
    expect(cardAfinador.style.height).toBe("430px");
  });
});

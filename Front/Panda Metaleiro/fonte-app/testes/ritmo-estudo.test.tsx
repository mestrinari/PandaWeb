import { describe, expect, test, vi } from "vitest";

vi.mock("../src/audio/estudo/metronomo", () => ({
  iniciarCliques: vi.fn(() => () => {}),
}));
import { fireEvent, render, screen } from "@testing-library/react";
import { SessaoAudio, type Take } from "../src/audio/sessao/SessaoAudio";
import { TransporteEstudo } from "../src/audio/estudo/transporte";
import PainelEstudo from "../src/audio/estudo/PainelEstudo";
import { ContextoPersistencia } from "../src/persistencia/contexto";
import { criarRepositorioEmMemoria } from "../src/persistencia/memoria";
import { Tema } from "../src/compartilhado/tema";
import { classificarMarcacoesRitmicas } from "../src/modulos/tutor/OndaRitmicaCard";
import RhythmTab from "../src/modulos/tutor/abas/RhythmTab";
import { plataformaFalsa } from "./fixtures/plataformaAudio";
import { wavPCM } from "./fixtures/audio";
import type { RitmoResultado } from "../src/api/musica/contrato";

async function criarSessaoComTake() {
  const fake = plataformaFalsa();
  const sessao = new SessaoAudio(fake.plataforma);
  const arquivo = new File([wavPCM()], "ritmo.wav");
  Object.defineProperties(arquivo, {
    type: { value: "audio/wav" },
    arrayBuffer: { value: async () => new ArrayBuffer(128) },
  });
  await sessao.importar(arquivo);
  const take = sessao.estadoAtual().take!;
  return { sessao, take, fake };
}

describe("Volume do take no estudo de ritmo", () => {
  test("TransporteEstudo aplica volume da sessão no GainNode e atualiza ao vivo", async () => {
    const { sessao, take, fake } = await criarSessaoComTake();
    fake.ctx.createBufferSource.mockImplementation(
      () =>
        ({
          start: vi.fn(),
          stop: vi.fn(),
          disconnect: vi.fn(),
          connect: vi.fn(),
          onended: null,
          playbackRate: { value: 1 },
        }) as never,
    );

    sessao.definirVolume(0.6);
    const transporte = new TransporteEstudo(sessao, take);

    await transporte.tocar({
      regiao: { inicio: 0, fim: 480 },
      modo: "taxa",
      velocidade: 100,
      bpm: 96,
      compasso: "4/4",
      contagem: "0",
      repetir: false,
      cliques: 0,
    });

    expect(transporte.ler().mensagem).toBe("");
    expect(fake.silencio.gain.value).toBeCloseTo(0.6, 5);
    expect(fake.ctx.createBufferSource).toHaveBeenCalled();

    sessao.definirVolume(0.35);
    expect(fake.silencio.gain.value).toBeCloseTo(0.35, 5);

    transporte.destruir();
  });

  test("PainelEstudo exibe slider de Volume do take e atualiza SessaoAudio", async () => {
    const { sessao, take } = await criarSessaoComTake();
    const spy = vi.spyOn(sessao, "definirVolume");

    render(
      <Tema nome="bambu">
        <PainelEstudo
          audio={sessao}
          take={take}
          exibir={true}
          sugestao={null}
          confirmar={() => {}}
        />
      </Tema>,
    );

    const slider = screen.getByRole("slider", { name: "Volume do take" });
    expect(slider).toHaveValue("100");

    fireEvent.change(slider, { target: { value: "42" } });
    expect(spy).toHaveBeenCalledWith(0.42);
    expect(slider).toHaveValue("42");

    expect(screen.getByRole("region", { name: "Metrônomo" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Iniciar" })).toBeInTheDocument();
  });
});

describe("Onda com marcação rítmica", () => {
  const baseRitmo: RitmoResultado = {
    bpm: 120,
    compasso: "4/4",
    modo: "direct",
    totalBeats: 8,
    totalDownbeats: 2,
    totalOnsets: 5,
    duracao: 4,
    beats: [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0],
    downbeats: [0.52, 2.5],
    trechos: [{ rotulo: "Trecho 1", inicio: 0, fim: 4, bpm: 120 }],
  };

  test("separa tempos fortes (downbeats) e fracos (beats) com tolerância de 40 ms", () => {
    const res = classificarMarcacoesRitmicas(baseRitmo, 4);
    expect(res.origem).toBe("real");
    expect(res.marcacoes.filter((m) => m.tipo === "forte")).toHaveLength(2);
    expect(res.marcacoes.filter((m) => m.tipo === "fraco")).toHaveLength(6);
  });

  test("usa compasso quando beats existe sem downbeats e faz fallback estimado quando vazio", () => {
    const semDownbeats = classificarMarcacoesRitmicas(
      {
        ...baseRitmo,
        compasso: "3/4",
        downbeats: [],
        beats: [0, 0.5, 1.0, 1.5, 2.0, 2.5],
      },
      3,
    );
    expect(semDownbeats.origem).toBe("real");
    expect(semDownbeats.marcacoes.map((m) => m.tipo)).toEqual([
      "forte",
      "fraco",
      "fraco",
      "forte",
      "fraco",
      "fraco",
    ]);

    const estimado = classificarMarcacoesRitmicas(
      {
        ...baseRitmo,
        beats: [],
        downbeats: [],
      },
      4,
    );
    expect(estimado.origem).toBe("estimada");
    expect(estimado.marcacoes.filter((m) => m.tipo === "forte").length).toBeGreaterThan(0);
    expect(estimado.marcacoes.filter((m) => m.tipo === "fraco").length).toBeGreaterThan(0);
  });

  test("RhythmTab renderiza o card com traços vermelhos para tempo forte e pretos para tempo fraco", () => {
    const take: Take = {
      id: 1,
      nome: "levada.wav",
      origem: "arquivo",
      duracao: 4,
      canais: 1,
      taxa: 44100,
      formato: "audio/wav",
      picos: [new Float32Array([0.5, -0.5, 0.8, -0.7, 0.4, -0.4])],
    };

    const { container } = render(
      <Tema nome="bambu">
        <ContextoPersistencia.Provider value={criarRepositorioEmMemoria()}>
          <RhythmTab
            nomeSessao="take_01.wav"
            revisaoSessao={0}
            temTake={true}
            take={take}
            analise={
              {
                disponivel: true,
                verificandoSaude: false,
                resultados: { rhythm: baseRitmo },
                jobsAtivos: {},
                erros: {},
                verificarSaude: async () => {},
                executar: async () => {},
                cancelar: async () => {},
                abrirPasta: async () => {},
              } as never
            }
            sugerirEstudo={() => {}}
          />
        </ContextoPersistencia.Provider>
      </Tema>,
    );

    expect(screen.getByRole("heading", { name: "Onda com marcação rítmica" })).toBeInTheDocument();
    const fortes = container.querySelectorAll('line[data-tipo="forte"]');
    const fracos = container.querySelectorAll('line[data-tipo="fraco"]');
    expect(fortes).toHaveLength(2);
    expect(fracos).toHaveLength(6);
    expect(fortes[0]).toHaveAttribute("stroke", "#c92a2a");
    expect(fortes[0]).toHaveAttribute("stroke-width", "1.15");
    expect(fracos[0]).toHaveAttribute("stroke", "#181818");
    expect(fracos[0]).toHaveAttribute("stroke-width", "0.75");

    const svg = container.querySelector("svg.onda-ritmica-svg")!;
    expect(svg).not.toHaveAttribute("preserveAspectRatio", "none");
    expect(svg).toHaveAttribute("viewBox", "0 0 900 136");

    const zoomSlider = screen.getByRole("slider", { name: "Zoom da onda rítmica" });
    fireEvent.change(zoomSlider, { target: { value: "4" } });
    expect(svg).toHaveAttribute("viewBox", "0 0 3600 136");
    expect(svg).toHaveAttribute("width", "3600");
  });

  test("sincroniza o playhead com TransporteEstudo e busca ao clicar na onda", () => {
    const take: Take = {
      id: 2,
      nome: "levada.wav",
      origem: "arquivo",
      duracao: 4,
      canais: 1,
      taxa: 44100,
      formato: "audio/wav",
      picos: [new Float32Array([0.5, -0.5, 0.8, -0.7, 0.4, -0.4])],
    };

    let frameAtual = 0;
    const ouvintes = new Set<() => void>();
    const transporteMock = {
      ler: () => ({ fase: "pausado", mensagem: "", ativo: null }),
      frame: () => frameAtual,
      assinar: (fn: () => void) => {
        ouvintes.add(fn);
        return () => ouvintes.delete(fn);
      },
      buscar: vi.fn(),
    } as unknown as TransporteEstudo;

    const { container } = render(
      <Tema nome="bambu">
        <ContextoPersistencia.Provider value={criarRepositorioEmMemoria()}>
          <RhythmTab
            nomeSessao="take_01.wav"
            revisaoSessao={0}
            temTake={true}
            take={take}
            transporteEstudo={transporteMock}
            analise={
              {
                disponivel: true,
                verificandoSaude: false,
                resultados: { rhythm: baseRitmo },
                jobsAtivos: {},
                erros: {},
                verificarSaude: async () => {},
                executar: async () => {},
                cancelar: async () => {},
                abrirPasta: async () => {},
              } as never
            }
            sugerirEstudo={() => {}}
          />
        </ContextoPersistencia.Provider>
      </Tema>,
    );

    const playhead = container.querySelector('line[data-playhead="true"]')!;
    expect(playhead).toHaveAttribute("x1", "0.00");

    frameAtual = 2 * take.taxa;
    for (const fn of ouvintes) fn();

    expect(playhead).toHaveAttribute("x1", "450.00");
    expect(screen.getByText("00:02.0 / 00:04.0")).toBeInTheDocument();

    const svg = container.querySelector("svg.onda-ritmica-svg")!;
    vi.spyOn(svg, "getBoundingClientRect").mockReturnValue({
      left: 0,
      width: 900,
      top: 0,
      height: 136,
      right: 900,
      bottom: 136,
      x: 0,
      y: 0,
      toJSON: () => {},
    });

    fireEvent.click(svg, { clientX: 225 });
    expect(transporteMock.buscar).toHaveBeenCalledWith(44100, { inicio: 0, fim: 176400 });
  });
});

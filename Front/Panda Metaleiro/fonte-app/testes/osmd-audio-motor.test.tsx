import { afterEach, describe, expect, it, vi } from "vitest";
import { ESCALA_DO_EXEMPLO_XML } from "../src/modulos/OSMD/maestroParaMusicXml";
import { MotorAudioPartitura } from "../src/modulos/OSMD/audio/MotorAudioPartitura";
import { parseMusicXmlParaTimeline } from "../src/modulos/OSMD/audio/parserMusicXml";

interface OsciladorFalso {
  type: OscillatorType;
  frequency: { setValueAtTime: (val: number, time: number) => void };
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
  onended: (() => void) | null;
  frequenciasRegistradas: number[];
}

function criarMockAudioContext() {
  let tempoAtual = 0;
  const osciladores: OsciladorFalso[] = [];
  const close = vi.fn().mockResolvedValue(undefined);
  const resume = vi.fn().mockResolvedValue(undefined);

  const ctx = {
    state: "running",
    get currentTime() {
      return tempoAtual;
    },
    destination: {},
    resume,
    close,
    createOscillator() {
      const frequenciasRegistradas: number[] = [];
      const osc: OsciladorFalso = {
        type: "triangle",
        frequency: {
          setValueAtTime: (val: number) => {
            frequenciasRegistradas.push(val);
          },
        },
        connect: vi.fn().mockReturnThis(),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        onended: null,
        frequenciasRegistradas,
      };
      osciladores.push(osc);
      return osc;
    },
    createGain() {
      return {
        gain: {
          setValueAtTime: vi.fn(),
          linearRampToValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn().mockReturnThis(),
        disconnect: vi.fn(),
      };
    },
    createBiquadFilter() {
      return {
        type: "lowpass",
        frequency: {
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn().mockReturnThis(),
        disconnect: vi.fn(),
      };
    },
  } as unknown as AudioContext;

  return {
    ctx,
    osciladores,
    avancarTempo(seg: number) {
      tempoAtual += seg;
    },
    close,
  };
}

describe("OSMD Áudio — Etapa 2 (MotorAudioPartitura)", () => {
  let motor: MotorAudioPartitura | null = null;

  afterEach(() => {
    motor?.dispose();
    motor = null;
  });

  it("agenda notas da escala com frequências precisas para A4=440 e A4=442", async () => {
    const mock = criarMockAudioContext();
    const timeline = parseMusicXmlParaTimeline(ESCALA_DO_EXEMPLO_XML);
    motor = new MotorAudioPartitura({ criarAudioContext: () => mock.ctx });
    motor.setTimeline(timeline);
    motor.setBpm(120); // 0.5s por batida -> janela de 0.12s agenda a 1ª nota (C4)
    await motor.play();

    expect(motor.getEstado()).toBe("tocando");
    expect(mock.osciladores.length).toBe(1);
    expect(mock.osciladores[0].frequenciasRegistradas[0]).toBeCloseTo(261.6256, 3);

    motor.stop();
    mock.osciladores.length = 0;
    motor.setReferenciaHz(442);
    motor.seekBatida(5); // Lá 4 (MIDI 69)
    await motor.play();
    expect(mock.osciladores[0].frequenciasRegistradas[0]).toBeCloseTo(442, 4);
  });

  it("respeita mute por parte e não agenda notas da parte mutada", async () => {
    const mock = criarMockAudioContext();
    const timeline = parseMusicXmlParaTimeline(ESCALA_DO_EXEMPLO_XML);
    motor = new MotorAudioPartitura({ criarAudioContext: () => mock.ctx });
    motor.setTimeline(timeline);
    motor.setPartesMutadas(["P1"]);
    await motor.play();

    expect(mock.osciladores).toHaveLength(0);
  });

  it("faz seekCompasso e ciclo em Loop A->B sem sair do trecho", async () => {
    const mock = criarMockAudioContext();
    const timeline = parseMusicXmlParaTimeline(ESCALA_DO_EXEMPLO_XML);
    motor = new MotorAudioPartitura({ criarAudioContext: () => mock.ctx });
    motor.setTimeline(timeline);
    motor.setBpm(120); // 2 batidas por segundo
    motor.seekCompasso(2);
    expect(motor.getBatidaAtual()).toBe(4);

    motor.setLoop({ inicioCompasso: 1, fimCompasso: 1 }); // batidas 0..4
    await motor.play();
    expect(motor.getBatidaAtual()).toBe(0);

    // Avança 2.25s = 4.5 batidas -> deve ciclar para 0.5 dentro do compasso 1
    mock.avancarTempo(2.25);
    motor.tick();
    expect(motor.getEstado()).toBe("tocando");
    expect(motor.getBatidaAtual()).toBeCloseTo(0.5, 2);
  });

  it("interrompe osciladores ativos em pause, stop e fecha AudioContext em dispose", async () => {
    const mock = criarMockAudioContext();
    const timeline = parseMusicXmlParaTimeline(ESCALA_DO_EXEMPLO_XML);
    motor = new MotorAudioPartitura({ criarAudioContext: () => mock.ctx });
    motor.setTimeline(timeline);
    await motor.play();

    const osc = mock.osciladores[0];
    motor.pause();
    expect(motor.getEstado()).toBe("pausado");
    expect(osc.stop).toHaveBeenCalled();

    motor.stop();
    expect(motor.getEstado()).toBe("parado");
    expect(motor.getBatidaAtual()).toBe(0);

    motor.dispose();
    expect(mock.close).toHaveBeenCalled();
  });
});

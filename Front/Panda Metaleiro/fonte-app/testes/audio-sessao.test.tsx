// @vitest-environment node
import { expect, test, vi } from "vitest";
import { SessaoAudio } from "../src/audio/sessao/SessaoAudio";
import { bufferFalso, entradaFalsa, pendente, plataformaFalsa } from "./fixtures/plataformaAudio";
import { wavPCM } from "./fixtures/audio";

test("usa um único relógio para toque, pausa, seek e fim do take estéreo", async () => {
  const fake = plataformaFalsa();
  fake.ctx.decodeAudioData.mockResolvedValue(bufferFalso(2, 2));
  const sessao = new SessaoAudio(fake.plataforma);
  await sessao.importar(new File([wavPCM({ canais: 2 })], "tom.wav"));
  expect(sessao.estadoAtual().take?.canais).toBe(2);
  expect(sessao.estadoAtual().take?.picos).toHaveLength(2);
  expect(fake.ctx.decodeAudioData).toHaveBeenCalledOnce();
  await sessao.tocar();
  fake.ctx.currentTime = 0.6;
  expect(sessao.posicao()).toBeCloseTo(0.6);
  sessao.pausar();
  fake.ctx.currentTime = 1;
  expect(sessao.posicao()).toBeCloseTo(0.6);
  sessao.buscar(1.1);
  await sessao.tocar();
  expect(fake.fontes[1].start).toHaveBeenCalledWith(0, 1.1);
  sessao.buscar(1.6);
  expect(fake.fontes[1].stop).toHaveBeenCalledOnce();
  expect(fake.fontes[2].start).toHaveBeenCalledWith(0, 1.6);
  fake.fontes[2].onended?.();
  expect(sessao.posicao()).toBe(2);
  expect(sessao.estadoAtual().tocando).toBe(false);
  sessao.encerrar();
  expect(fake.ctx.close).toHaveBeenCalledOnce();
  expect(sessao.estadoAtual().take).toBeNull();
});

test("serializa o decode e ignora a resposta da fonte substituída", async () => {
  const fake = plataformaFalsa();
  const espera = pendente<AudioBuffer>();
  fake.ctx.decodeAudioData.mockReturnValueOnce(espera.promessa);
  const sessao = new SessaoAudio(fake.plataforma);
  const anterior = sessao.importar(new File([wavPCM()], "antigo.wav"));
  await vi.waitFor(() => expect(fake.ctx.decodeAudioData).toHaveBeenCalledOnce());
  const seguinte = sessao.importar(new File([wavPCM()], "novo.wav"));
  expect(sessao.estadoAtual().take).toBeNull();
  espera.resolver(bufferFalso(1));
  await Promise.all([anterior, seguinte]);
  expect(sessao.estadoAtual().take?.nome).toBe("novo.wav");
  expect(fake.ctx.decodeAudioData).toHaveBeenCalledTimes(2);
  await sessao.importar(new File(["invalido"], "corrompido.wav"));
  expect(sessao.estadoAtual()).toMatchObject({ fase: "erro", take: { nome: "novo.wav" } });
  sessao.encerrar();
});

test("encerra o stream que chega depois de cancelar o pedido de permissão", async () => {
  const fake = plataformaFalsa();
  const tarde = pendente<MediaStream>();
  const entrada = entradaFalsa();
  fake.plataforma.solicitar = vi.fn(() => tarde.promessa);
  const sessao = new SessaoAudio(fake.plataforma);
  const operacao = sessao.gravar("");
  await vi.waitFor(() => expect(fake.plataforma.solicitar).toHaveBeenCalledOnce());
  sessao.encerrar();
  tarde.resolver(entrada.stream);
  await operacao;
  expect(entrada.leitor.stop).toHaveBeenCalledOnce();
  expect(fake.plataforma.gravar).not.toHaveBeenCalled();
  expect(sessao.estadoAtual().fase).toBe("inicial");
});

test("fecha a captura interrompida e permite tentar novamente", async () => {
  const fake = plataformaFalsa();
  const sessao = new SessaoAudio(fake.plataforma);
  await sessao.gravar("");
  expect(sessao.estadoAtual().fase).toBe("gravando");
  fake.entrada.leitor.dispatchEvent(new Event("ended"));
  expect(fake.cancelar).toHaveBeenCalledOnce();
  expect(fake.entrada.leitor.stop).toHaveBeenCalledOnce();
  expect(sessao.estadoAtual()).toMatchObject({ fase: "erro", medidor: null, mensagem: expect.stringMatching(/desconectado/) });
  sessao.encerrar();
});

test("compartilha o microfone das duas operações e libera recursos em 20 ciclos", async () => {
  for (let i = 0; i < 20; i++) {
    const fake = plataformaFalsa();
    const sessao = new SessaoAudio(fake.plataforma);
    const sinal = new AbortController();
    const [, afinador] = await Promise.all([sessao.gravar("entrada"), sessao.analisarEntrada("entrada", sinal.signal)]);
    expect(afinador.taxa).toBe(48000);
    expect(fake.plataforma.solicitar).toHaveBeenCalledOnce();
    expect(fake.noEntrada.connect).toHaveBeenCalledTimes(2);
    sessao.cancelarOperacao();
    expect(fake.entrada.leitor.stop).not.toHaveBeenCalled();
    sinal.abort();
    sessao.encerrar();
    sessao.encerrar();
    expect(fake.entrada.leitor.stop).toHaveBeenCalledOnce();
    expect(fake.noEntrada.disconnect).toHaveBeenCalledTimes(2);
    expect(fake.medidor.disconnect).toHaveBeenCalledTimes(2);
    expect(fake.silencio.disconnect).toHaveBeenCalledTimes(2);
    expect(fake.silencio.gain.value).toBe(0);
    expect(fake.ctx.close).toHaveBeenCalledOnce();
    expect(fake.cancelar).toHaveBeenCalledOnce();
  }
});

test("reaproveita a captura finalizada e solta o microfone antes do decode", async () => {
  const fake = plataformaFalsa();
  const concluidas: Array<(audio: Blob, motivo: string) => void> = [];
  fake.plataforma.gravar = vi.fn((_fluxo, concluir) => {
    concluidas.push(concluir);
    return { concluir: fake.concluir, cancelar: fake.cancelar };
  });
  const sessao = new SessaoAudio(fake.plataforma);
  await sessao.gravar("");
  sessao.concluirGravacao();
  expect(sessao.estadoAtual().fase).toBe("finalizando");
  concluidas[0](new Blob([wavPCM()]), "");
  expect(fake.entrada.leitor.stop).toHaveBeenCalledOnce();
  await vi.waitFor(() => expect(sessao.estadoAtual()).toMatchObject({ fase: "pronto", take: { origem: "microfone" }, medidor: null }));
  sessao.encerrar();
});

test("importa em contexto suspenso e exige retomada somente para reprodução", async () => {
  const fake = plataformaFalsa();
  fake.ctx.state = "suspended";
  fake.ctx.resume.mockImplementationOnce(async () => { fake.ctx.state = "running"; });
  const sessao = new SessaoAudio(fake.plataforma);
  await sessao.importar(new File([wavPCM()], "com-autoplay-bloqueado.wav"));
  expect(sessao.estadoAtual().take?.nome).toBe("com-autoplay-bloqueado.wav");
  expect(fake.ctx.resume).not.toHaveBeenCalled();
  await sessao.tocar();
  expect(fake.ctx.resume).toHaveBeenCalledOnce();
  expect(sessao.estadoAtual().tocando).toBe(true);
  sessao.encerrar();
});

test("MediaRecorder inclui o bloco final e cancela a captura acima do teto", async () => {
  const { gravarNavegador } = await import("../src/audio/navegador/captura");
  const { MAX_BYTES } = await import("../src/audio/navegador/formatos");
  class Recorder {
    static atual: Recorder;
    static isTypeSupported(tipo: string) { return tipo === "audio/ogg;codecs=opus"; }
    state = "inactive";
    mimeType: string;
    ondataavailable: ((e: { data: Blob }) => void) | null = null;
    onstop: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(_stream: MediaStream, opcoes: MediaRecorderOptions) {
      Recorder.atual = this;
      this.mimeType = opcoes.mimeType ?? "";
    }
    start() { this.state = "recording"; }
    stop() { this.state = "inactive"; }
  }
  vi.stubGlobal("MediaRecorder", Recorder);
  const entrada = entradaFalsa();
  try {
    const fim = vi.fn(), erro = vi.fn();
    const ciclo = gravarNavegador(entrada.stream, fim, erro);
    const recorder = Recorder.atual;
    recorder.ondataavailable?.({ data: new Blob(["início"]) });
    ciclo.concluir();
    recorder.ondataavailable?.({ data: new Blob(["fim"]) });
    recorder.onstop?.();
    expect(await fim.mock.calls[0][0].text()).toBe("iníciofim");
    expect(fim.mock.calls[0][0].type).toBe("audio/ogg;codecs=opus");
    expect(erro).not.toHaveBeenCalled();
    gravarNavegador(entrada.stream, fim, erro);
    const excesso = new Blob();
    Object.defineProperty(excesso, "size", { value: MAX_BYTES + 1 });
    Recorder.atual.ondataavailable?.({ data: excesso });
    expect(erro).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringMatching(/32 MiB/) }));
    expect(Recorder.atual.ondataavailable).toBeNull();
    expect(fim).toHaveBeenCalledOnce();
  } finally { vi.unstubAllGlobals(); }
});

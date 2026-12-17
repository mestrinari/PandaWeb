import { useEffect, useRef, useState } from "react";
import type { ServicoMusica } from "../../api/musica/contrato";
import { exportarWavMusical } from "../../audio/navegador/wav-musical";
import type { SessaoAudio, Take } from "../../audio/sessao/SessaoAudio";

function escolherMimeGravacao() {
  if (typeof MediaRecorder === "undefined") return "";
  for (const tipo of ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/webm", "audio/ogg"]) {
    if (MediaRecorder.isTypeSupported(tipo)) return tipo;
  }
  return "";
}

export function useYoutubeCaptura({
  audio,
  servico,
  take = null,
  aoCapturarParaStems,
}: {
  audio: SessaoAudio;
  servico: ServicoMusica | null;
  take?: Take | null;
  aoCapturarParaStems?: () => void;
}) {
  const [url, setUrl] = useState("");
  const [segundoPlano, setSegundoPlano] = useState(false);
  const [separarStemsAoConcluir, setSepararStemsAoConcluir] = useState(false);
  const [baixandoWav, setBaixandoWav] = useState(false);
  const [baixandoFormato, setBaixandoFormato] = useState<"mp3" | "wav" | null>(null);
  const [fase, setFase] = useState<"parado" | "resolvendo" | "capturando" | "finalizando">("parado");
  const [titulo, setTitulo] = useState("");
  const [status, setStatus] = useState("");

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const monitorGainRef = useRef<GainNode | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const cancelarRef = useRef(false);
  const abortCtrlRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (monitorGainRef.current) {
      monitorGainRef.current.gain.value = segundoPlano ? 0 : 1;
    }
  }, [segundoPlano]);

  useEffect(() => {
    return () => {
      cancelarRef.current = true;
      abortCtrlRef.current?.abort();
      limparPipeline();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function limparPipeline() {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      try {
        recorderRef.current.stop();
      } catch {
        // já parado
      }
    }
    recorderRef.current = null;
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.removeAttribute("src");
      audioElRef.current.load();
      audioElRef.current = null;
    }
    if (ctxRef.current && ctxRef.current.state !== "closed") {
      void ctxRef.current.close().catch(() => {});
    }
    ctxRef.current = null;
    monitorGainRef.current = null;
  }

  async function iniciar() {
    if (!servico || !url.trim() || fase !== "parado") return;
    cancelarRef.current = false;
    chunksRef.current = [];
    setFase("resolvendo");
    setStatus("Obtendo fluxo de áudio do YouTube…");

    const ctrl = new AbortController();
    abortCtrlRef.current = ctrl;

    try {
      await servico.capacidade(ctrl.signal);
      const info = await servico.resolverYoutube(url.trim(), ctrl.signal);
      setTitulo(info.titulo);

      const el = new Audio();
      el.crossOrigin = "use-credentials";
      el.src = info.streamPath;
      audioElRef.current = el;

      const ctx = new AudioContext();
      ctxRef.current = ctx;
      if (ctx.state === "suspended") await ctx.resume();

      const fonte = ctx.createMediaElementSource(el);
      const monitor = ctx.createGain();
      monitor.gain.value = segundoPlano ? 0 : 1;
      monitorGainRef.current = monitor;

      const destinoGravacao = ctx.createMediaStreamDestination();
      fonte.connect(monitor);
      monitor.connect(ctx.destination);
      fonte.connect(destinoGravacao);

      const mime = escolherMimeGravacao();
      const recorder = mime
        ? new MediaRecorder(destinoGravacao.stream, { mimeType: mime })
        : new MediaRecorder(destinoGravacao.stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        const ehCancelamento = cancelarRef.current;
        const tipoFinal = recorder.mimeType || mime || "audio/webm";
        const partes = [...chunksRef.current];
        chunksRef.current = [];
        limparPipeline();

        if (ehCancelamento || !partes.length) {
          setFase("parado");
          setStatus(ehCancelamento ? "Captura do YouTube cancelada." : "Nenhum áudio capturado.");
          return;
        }

        try {
          setStatus("Convertendo áudio capturado para WAV…");
          const blob = new Blob(partes, { type: tipoFinal });
          const decCtx = new AudioContext();
          let wavBlob: Blob;
          try {
            const decoded = await decCtx.decodeAudioData(await blob.arrayBuffer());
            wavBlob = await exportarWavMusical(decoded, new AbortController().signal);
          } finally {
            void decCtx.close().catch(() => {});
          }
          const nomeLimpo = (info.titulo || "youtube").replace(/[^\w\s-]/g, "").trim().slice(0, 40) || "youtube";
          const arquivo = new File([wavBlob], `${nomeLimpo}.wav`, { type: "audio/wav" });
          await audio.importar(arquivo);
          setStatus(`Take pronto: ${info.titulo}`);
          if (separarStemsAoConcluir) aoCapturarParaStems?.();
        } catch (err) {
          setStatus(err instanceof Error ? err.message : "Erro ao importar áudio capturado.");
        } finally {
          setFase("parado");
        }
      };

      el.onended = () => {
        if (recorderRef.current && recorderRef.current.state !== "inactive") {
          setFase("finalizando");
          recorderRef.current.stop();
        }
      };

      recorder.start(250);
      await el.play();
      setFase("capturando");
      setStatus(segundoPlano ? `Gravando em segundo plano: ${info.titulo}` : `Tocando e gravando: ${info.titulo}`);
    } catch (err) {
      limparPipeline();
      setFase("parado");
      if (!ctrl.signal.aborted) {
        setStatus(err instanceof Error ? err.message : "Falha ao reproduzir/capturar YouTube.");
      }
    } finally {
      abortCtrlRef.current = null;
    }
  }

  function pararEUsar() {
    if (fase !== "capturando") return;
    cancelarRef.current = false;
    setFase("finalizando");
    if (audioElRef.current) audioElRef.current.pause();
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  }

  function cancelar() {
    cancelarRef.current = true;
    abortCtrlRef.current?.abort();
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    } else {
      limparPipeline();
      setFase("parado");
      setStatus("Cancelado.");
    }
  }

  async function baixarWav() {
    if (!take || baixandoWav) return;
    setBaixandoWav(true);
    try {
      const wav = await audio.exportarParaAnaliseMusical(take.id, new AbortController().signal);
      const urlObj = URL.createObjectURL(wav);
      const link = document.createElement("a");
      const base = take.nome.replace(/\.[^/.]+$/, "") || "take-youtube";
      link.href = urlObj;
      link.download = `${base}.wav`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(urlObj), 1000);
      setStatus(`WAV baixado: ${base}.wav`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Não foi possível exportar WAV.");
    } finally {
      setBaixandoWav(false);
    }
  }

  async function baixarDireto(formato: "mp3" | "wav") {
    if (!servico || !url.trim() || baixandoFormato || fase !== "parado") return;
    setBaixandoFormato(formato);
    setStatus(`Baixando .${formato.toUpperCase()} direto do YouTube…`);
    const ctrl = new AbortController();
    abortCtrlRef.current = ctrl;
    try {
      await servico.capacidade(ctrl.signal);
      const res = await servico.baixarYoutube(url.trim(), formato, ctrl.signal);
      setTitulo(res.titulo);
      const resp = await fetch(res.url, { credentials: "same-origin", signal: ctrl.signal });
      if (!resp.ok) throw new Error("Falha ao transferir arquivo baixado.");
      const blob = await resp.blob();
      const arquivo = new File([blob], res.arquivo, { type: res.mime });

      // Dispara download no navegador e aplica imediatamente como take no Tutor
      const urlObj = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = urlObj;
      link.download = res.arquivo;
      link.click();
      setTimeout(() => URL.revokeObjectURL(urlObj), 1000);

      await audio.importar(arquivo);
      setStatus(`Aplicado e baixado: ${res.arquivo}`);
      if (separarStemsAoConcluir) aoCapturarParaStems?.();
    } catch (err) {
      if (!ctrl.signal.aborted) {
        setStatus(err instanceof Error ? err.message : `Erro ao baixar .${formato}.`);
      }
    } finally {
      setBaixandoFormato(null);
      abortCtrlRef.current = null;
    }
  }

  return {
    url,
    setUrl,
    segundoPlano,
    setSegundoPlano,
    separarStemsAoConcluir,
    setSepararStemsAoConcluir,
    baixandoWav,
    baixandoFormato,
    fase,
    titulo,
    status,
    iniciar,
    pararEUsar,
    cancelar,
    baixarWav,
    baixarDireto,
  };
}

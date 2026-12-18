import { useEffect, useRef, useState } from "react";
import { Partitura, type FontePartitura } from "maestro-partitura";
import BarraControlesPartitura from "./BarraControlesPartitura";
import ControlesAudioPartitura from "./audio/ControlesAudioPartitura";
import { aplicarDestaqueSvg, limparDestaqueSvg } from "./audio/sincronizadorSvg";
import { useAudioPartitura } from "./audio/useAudioPartitura";
import { baixarMusicXml } from "./maestroParaMusicXml";
import "./osmd.css";

export interface ScoreViewProps {
  source?: FontePartitura;
  url?: string;
  mostrarControles?: boolean;
  mostrarAudio?: boolean;
  zoomInicial?: number;
  backendInicial?: "svg" | "canvas";
  compactInicial?: boolean;
  pageFormatInicial?: string;
  showTitle?: boolean;
  showComposer?: boolean;
  showPartNames?: boolean;
  showMeasureNumbers?: boolean;
  tituloDownload?: string;
  ariaLabel?: string;
  className?: string;
  onReady?: () => void;
  onRender?: () => void;
  onError?: (error: Error) => void;
}

export function ScoreView({
  source,
  url,
  mostrarControles = true,
  mostrarAudio = true,
  zoomInicial = 1,
  backendInicial = "svg",
  compactInicial = false,
  pageFormatInicial = "Endless",
  showTitle = true,
  showComposer = true,
  showPartNames = true,
  showMeasureNumbers = true,
  tituloDownload = "partitura-maestro",
  ariaLabel = "Partitura musical",
  className,
  onReady,
  onRender,
  onError,
}: ScoreViewProps) {
  const [zoom, setZoom] = useState(zoomInicial);
  const [backend, setBackend] = useState<"svg" | "canvas">(backendInicial);
  const [compact, setCompact] = useState(compactInicial);
  const [pageFormat, setPageFormat] = useState(pageFormatInicial);
  const [arquivoLocal, setArquivoLocal] = useState<File | null>(null);
  const [erroRender, setErroRender] = useState("");
  const [renderSeq, setRenderSeq] = useState(0);
  const canvasBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setArquivoLocal(null);
    setErroRender("");
  }, [source, url]);

  const fonteEfetiva: FontePartitura = arquivoLocal ?? source ?? url ?? null;
  const audio = useAudioPartitura(mostrarAudio ? fonteEfetiva : null);

  useEffect(() => {
    const container = canvasBoxRef.current;
    aplicarDestaqueSvg(container, {
      timeline: audio.timeline,
      estado: audio.estado,
      batidaAtual: audio.batidaAtual,
      partesMutadas: audio.partesMutadas,
    });
    return () => limparDestaqueSvg(container);
  }, [audio.timeline, audio.estado, audio.batidaAtual, audio.partesMutadas, renderSeq]);
  const xmlBruto =
    typeof fonteEfetiva === "string" && fonteEfetiva.trim().startsWith("<")
      ? fonteEfetiva
      : null;

  return (
    <div className={className ? `osmd-shell ${className}` : "osmd-shell"}>
      {mostrarControles && (
        <BarraControlesPartitura
          zoom={zoom}
          onMudarZoom={setZoom}
          backend={backend}
          onMudarBackend={setBackend}
          compact={compact}
          onMudarCompact={setCompact}
          pageFormat={pageFormat}
          onMudarPageFormat={setPageFormat}
          onSelecionarArquivo={(file) => {
            setErroRender("");
            setArquivoLocal(file);
          }}
          podeBaixarXml={xmlBruto !== null}
          onBaixarXml={() => {
            if (xmlBruto) baixarMusicXml(xmlBruto, tituloDownload);
          }}
        />
      )}

      {mostrarAudio && <ControlesAudioPartitura audio={audio} />}

      {erroRender && (
        <p className="osmd-erro" role="alert">
          {erroRender}
        </p>
      )}

      <div className="osmd-canvas-box" ref={canvasBoxRef}>
        <Partitura
          source={fonteEfetiva}
          zoom={zoom}
          backend={backend}
          compact={compact}
          pageFormat={pageFormat}
          showTitle={showTitle}
          showComposer={showComposer}
          showPartNames={showPartNames}
          showMeasureNumbers={showMeasureNumbers}
          ariaLabel={ariaLabel}
          onReady={() => {
            setErroRender("");
            setRenderSeq((s) => s + 1);
            onReady?.();
          }}
          onRender={() => {
            setRenderSeq((s) => s + 1);
            onRender?.();
          }}
          onError={(err) => {
            setErroRender(err.message || "Falha ao renderizar a partitura.");
            onError?.(err);
          }}
        />
      </div>
    </div>
  );
}

export default ScoreView;

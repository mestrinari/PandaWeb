"use client"

import { type CSSProperties, useEffect, useRef, useState } from "react"

import type { OpenSheetMusicDisplay } from "../engine/dist"

export type FontePartitura = string | Blob | Document | null

export interface PartituraProps {
  /** MusicXML bruto, URL de arquivo MusicXML/MXL, Blob/File ou Document. Null limpa. */
  source: FontePartitura
  /** Escala visual; valores fora de 0,25–3 são limitados. */
  zoom?: number
  backend?: "svg" | "canvas"
  showTitle?: boolean
  showComposer?: boolean
  showPartNames?: boolean
  showMeasureNumbers?: boolean
  compact?: boolean
  /** Formato aceito pelo OSMD, ex. Endless, A4 P, A4 L. */
  pageFormat?: string
  /** Identificação e estilos do contêiner externo. */
  ariaLabel?: string
  className?: string
  style?: CSSProperties
  /** Disparado uma vez após a primeira renderização bem-sucedida de cada carga. */
  onReady?: () => void
  /** Disparado após cada renderização, inclusive resize e zoom. */
  onRender?: () => void
  /** Erro de importação, leitura, parsing ou renderização. */
  onError?: (error: Error) => void
}

type Status = "idle" | "loading" | "ready" | "error"

function normalizeZoom(value: number): number {
  return Number.isFinite(value) ? Math.min(3, Math.max(0.25, value)) : 1
}

function toError(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value))
}

/**
 * O React administra o contêiner; o OSMD administra exclusivamente seus filhos.
 * Nenhuma dependência do demo, player, serviço, backend ou biblioteca de UI.
 */
export function Partitura({
  source,
  zoom = 1,
  backend = "svg",
  showTitle = true,
  showComposer = true,
  showPartNames = true,
  showMeasureNumbers = true,
  compact = false,
  pageFormat = "Endless",
  ariaLabel = "Partitura musical",
  className,
  style,
  onReady,
  onRender,
  onError,
}: PartituraProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const requestRenderRef = useRef<(() => void) | null>(null)
  const latest = useRef({ zoom: normalizeZoom(zoom), onReady, onRender, onError })
  const [status, setStatus] = useState<Status>(source === null ? "idle" : "loading")

  // Callbacks não reiniciam a leitura de MusicXML.
  useEffect(() => {
    latest.current = { zoom: normalizeZoom(zoom), onReady, onRender, onError }
  }, [zoom, onReady, onRender, onError])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    if (source === null) {
      setStatus("idle")
      return
    }

    setStatus("loading")

    let active = true
    let engine: OpenSheetMusicDisplay | undefined
    let loaded = false
    let firstRender = true
    let failed = false
    let renderedWidth = -1
    let renderedZoom = -1
    let timer: ReturnType<typeof setTimeout> | undefined
    let observer: ResizeObserver | undefined

    const reportError = (cause: unknown) => {
      if (!active || failed) return
      failed = true
      loaded = false
      setStatus("error")
      // Uma falha não deve manter a árvore gráfica parcialmente renderizada.
      try {
        engine?.destroy()
      } finally {
        host.replaceChildren()
      }
      latest.current.onError?.(toError(cause))
    }

    const render = () => {
      if (!active || failed || !loaded || !engine) return

      // Evita layout inválido se o componente estiver em uma aba oculta.
      const width = host.clientWidth
      const targetZoom = latest.current.zoom
      if (width <= 0) return
      if (width === renderedWidth && targetZoom === renderedZoom) return

      try {
        if (renderedZoom !== targetZoom) engine.Zoom = targetZoom
        engine.render()
        renderedWidth = width
        renderedZoom = targetZoom
      } catch (error) {
        reportError(error)
        return
      }

      if (firstRender) {
        firstRender = false
        setStatus("ready")
        latest.current.onReady?.()
      }
      latest.current.onRender?.()
    }

    // A primeira carga renderiza imediatamente; as mudanças de tamanho são agrupadas.
    const scheduleRender = () => {
      if (!active || failed || !loaded) return
      if (timer !== undefined) clearTimeout(timer)
      timer = setTimeout(() => {
        timer = undefined
        render()
      }, 100)
    }

    requestRenderRef.current = scheduleRender

    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(scheduleRender)
      observer.observe(host)
    } else {
      window.addEventListener("resize", scheduleRender)
    }

    const load = async () => {
      try {
        if (typeof source === "string" && !source.trim()) {
          throw new Error("A fonte MusicXML está vazia.")
        }

        // Importação somente no cliente: compatível com hidratação e SSR do Next.
        const { OpenSheetMusicDisplay } = await import("../engine/dist/index.js")
        if (!active) return

        engine = new OpenSheetMusicDisplay(host, {
          backend,
          autoResize: false, // há um único observador, controlado por este componente
          keepWarm: false,
          disableCursor: true,
          drawingParameters: compact ? "compact" : "default",
          drawTitle: showTitle,
          drawSubtitle: showTitle,
          drawComposer: showComposer,
          drawPartNames: showPartNames,
          drawMeasureNumbers: showMeasureNumbers,
          pageFormat,
        })
        engine.Zoom = latest.current.zoom
        await engine.load(source)
        if (!active) return
        loaded = true
      } catch (error) {
        if (!active) return
        reportError(error)
        return
      }
      render()
    }

    void load()

    return () => {
      active = false
      requestRenderRef.current = null
      if (timer !== undefined) clearTimeout(timer)
      observer?.disconnect()
      window.removeEventListener("resize", scheduleRender)
      // Cancela load pendente, limpa gráficos e libera os recursos do motor.
      try {
        engine?.destroy()
      } finally {
        host.replaceChildren()
      }
    }
  }, [
    source,
    backend,
    showTitle,
    showComposer,
    showPartNames,
    showMeasureNumbers,
    compact,
    pageFormat,
  ])

  // Alterar zoom recalcula o layout sem recarregar o XML.
  useEffect(() => {
    requestRenderRef.current?.()
  }, [zoom])

  return (
    <div
      className={className}
      style={{ width: "100%", minWidth: 0, ...style }}
      role="region"
      aria-label={ariaLabel}
      aria-busy={status === "loading"}
    >
      {status === "loading" && <div role="status">Carregando partitura…</div>}
      {status === "error" && <div role="alert">Não foi possível renderizar a partitura.</div>}
      <div
        ref={hostRef}
        data-partitura-renderer=""
        style={{ width: "100%", minWidth: 0, position: "relative" }}
      />
    </div>
  )
}

export default Partitura

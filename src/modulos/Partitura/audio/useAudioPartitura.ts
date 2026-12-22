import { useCallback, useEffect, useRef, useState } from "react"

import { type ConfigLoopCompasso, MotorAudioPartitura } from "./MotorAudioPartitura"
import { normalizarReferenciaHz } from "./afinacao"
import { resolverFonteParaTimeline } from "./parserMusicXml"
import type {
  EstadoReproducao,
  EventoNotaTimeline,
  FontePartitura,
  TimbrePartitura,
  TimelinePartitura,
} from "./tipos"

export type { FontePartitura } from "./tipos"

export interface ControleAudioPartitura {
  timeline: TimelinePartitura | null
  carregandoTimeline: boolean
  erroAudio: string
  estado: EstadoReproducao
  batidaAtual: number
  compassoAtual: number
  notasAtivas: EventoNotaTimeline[]
  bpm: number
  escalaVelocidade: number
  volume: number
  timbre: TimbrePartitura
  referenciaHz: number
  metronomoAtivo: boolean
  preContagem: boolean
  loop: ConfigLoopCompasso | null
  partesMutadas: string[]
  play: () => Promise<void>
  pause: () => void
  stop: () => void
  seekBatida: (batida: number) => void
  seekCompasso: (numeroCompasso: number) => void
  setBpm: (bpm: number) => void
  setEscalaVelocidade: (escala: number) => void
  setVolume: (volume: number) => void
  setTimbre: (timbre: TimbrePartitura) => void
  setReferenciaHz: (hz: number) => void
  setMetronomoAtivo: (ativo: boolean) => void
  setPreContagem: (ativo: boolean) => void
  setLoop: (loop: ConfigLoopCompasso | null) => void
  alternarMuteParte: (parteId: string) => void
}

export function useAudioPartitura(source: FontePartitura): ControleAudioPartitura {
  const motorRef = useRef<MotorAudioPartitura | null>(null)
  if (motorRef.current === null) {
    motorRef.current = new MotorAudioPartitura()
  }

  const [timeline, setTimeline] = useState<TimelinePartitura | null>(null)
  const [carregandoTimeline, setCarregandoTimeline] = useState(source !== null)
  const [erroAudio, setErroAudio] = useState("")
  const [fonteAnterior, setFonteAnterior] = useState<FontePartitura>(source)

  // Ajusta o estado dependente da fonte antes de renderizar os consumidores.
  if (fonteAnterior !== source) {
    setFonteAnterior(source)
    setErroAudio("")
    setCarregandoTimeline(source !== null)
    if (source === null) setTimeline(null)
  }

  const [estado, setEstado] = useState<EstadoReproducao>("parado")
  const [batidaAtual, setBatidaAtual] = useState(0)
  const [compassoAtual, setCompassoAtual] = useState(1)
  const [notasAtivas, setNotasAtivas] = useState<EventoNotaTimeline[]>([])

  const [bpm, setBpmState] = useState(100)
  const [escalaVelocidade, setEscalaState] = useState(1)
  const [volume, setVolumeState] = useState(0.8)
  const [timbre, setTimbreState] = useState<TimbrePartitura>("piano")
  const [referenciaHz, setReferenciaHzState] = useState(440)
  const [metronomoAtivo, setMetronomoState] = useState(false)
  const [preContagem, setPreContagemState] = useState(false)
  const [loop, setLoopState] = useState<ConfigLoopCompasso | null>(null)
  const [partesMutadas, setPartesMutadas] = useState<string[]>([])

  useEffect(() => {
    const motor = motorRef.current!
    motor.setOnProgresso((snap) => {
      setEstado(snap.estado)
      setBatidaAtual(snap.batidaAtual)
      setCompassoAtual(snap.compassoAtual)
      setNotasAtivas(snap.notasAtivas)
    })
    return () => {
      motor.dispose()
    }
  }, [])

  useEffect(() => {
    const motor = motorRef.current!
    const controller = new AbortController()

    if (source === null) {
      motor.setTimeline(null)
      return () => controller.abort()
    }

    resolverFonteParaTimeline(source, controller.signal)
      .then((tl) => {
        if (controller.signal.aborted) return
        motor.setTimeline(tl)
        setTimeline(tl)
        if (tl) setBpmState(motor.getBpm())
        setLoopState(null)
        motor.setLoop(null)
      })
      .catch((erro) => {
        if (controller.signal.aborted) return
        if (erro instanceof Error && erro.name === "AbortError") return
        motor.setTimeline(null)
        setTimeline(null)
        setErroAudio(erro instanceof Error ? erro.message : "Erro ao preparar áudio.")
      })
      .finally(() => {
        if (!controller.signal.aborted) setCarregandoTimeline(false)
      })

    return () => controller.abort()
  }, [source])

  const play = useCallback(async () => {
    try {
      setErroAudio("")
      await motorRef.current?.play()
    } catch (erro) {
      setErroAudio(erro instanceof Error ? erro.message : "Não foi possível iniciar o áudio.")
    }
  }, [])

  const pause = useCallback(() => motorRef.current?.pause(), [])
  const stop = useCallback(() => motorRef.current?.stop(), [])
  const seekBatida = useCallback((b: number) => motorRef.current?.seekBatida(b), [])
  const seekCompasso = useCallback((n: number) => motorRef.current?.seekCompasso(n), [])

  const setBpm = useCallback((novoBpm: number) => {
    const limitado = Math.max(30, Math.min(260, Math.round(novoBpm)))
    setBpmState(limitado)
    motorRef.current?.setBpm(limitado)
  }, [])

  const setEscalaVelocidade = useCallback((novaEscala: number) => {
    const limitada = Math.max(0.25, Math.min(2, novaEscala))
    setEscalaState(limitada)
    motorRef.current?.setEscalaVelocidade(limitada)
  }, [])

  const setVolume = useCallback((novoVol: number) => {
    const limitado = Math.max(0, Math.min(1, novoVol))
    setVolumeState(limitado)
    motorRef.current?.setVolume(limitado)
  }, [])

  const setTimbre = useCallback((novoTimbre: TimbrePartitura) => {
    setTimbreState(novoTimbre)
    motorRef.current?.setTimbre(novoTimbre)
  }, [])

  const setReferenciaHz = useCallback((hz: number) => {
    const norm = normalizarReferenciaHz(hz)
    setReferenciaHzState(norm)
    motorRef.current?.setReferenciaHz(norm)
  }, [])

  const setMetronomoAtivo = useCallback((ativo: boolean) => {
    setMetronomoState(ativo)
    motorRef.current?.setMetronomoAtivo(ativo)
  }, [])

  const setPreContagem = useCallback((ativo: boolean) => {
    setPreContagemState(ativo)
    motorRef.current?.setPreContagem(ativo)
  }, [])

  const setLoop = useCallback((novoLoop: ConfigLoopCompasso | null) => {
    setLoopState(novoLoop)
    motorRef.current?.setLoop(novoLoop)
  }, [])

  const alternarMuteParte = useCallback((parteId: string) => {
    setPartesMutadas((prev) => {
      const proximo = prev.includes(parteId)
        ? prev.filter((id) => id !== parteId)
        : [...prev, parteId]
      motorRef.current?.setPartesMutadas(proximo)
      return proximo
    })
  }, [])

  return {
    timeline,
    carregandoTimeline,
    erroAudio,
    estado,
    batidaAtual,
    compassoAtual,
    notasAtivas,
    bpm,
    escalaVelocidade,
    volume,
    timbre,
    referenciaHz,
    metronomoAtivo,
    preContagem,
    loop,
    partesMutadas,
    play,
    pause,
    stop,
    seekBatida,
    seekCompasso,
    setBpm,
    setEscalaVelocidade,
    setVolume,
    setTimbre,
    setReferenciaHz,
    setMetronomoAtivo,
    setPreContagem,
    setLoop,
    alternarMuteParte,
  }
}

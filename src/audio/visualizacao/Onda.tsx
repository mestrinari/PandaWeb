import { useEffect, useRef, useState } from "react"

import { useTheme } from "styled-components"
import WaveSurfer from "wavesurfer.js"

import type { SessaoAudio, Take } from "../sessao/SessaoAudio"

export default function Onda({
  take,
  sessao,
  tocando,
}: {
  take: Take
  sessao: SessaoAudio
  tocando: boolean
}) {
  const tema = useTheme()
  const ondaRef = useRef<WaveSurfer | null>(null)
  const container = useRef<HTMLDivElement>(null)
  const cursor = useRef<HTMLSpanElement>(null)
  const [erro, setErro] = useState(false)

  useEffect(() => {
    if (!container.current) return
    let onda: WaveSurfer | undefined
    let desmontado = false
    try {
      onda = WaveSurfer.create({
        container: container.current,
        height: 64,
        normalize: false,
        interact: true,
        waveColor: "currentColor",
        progressColor: "currentColor",
        cursorWidth: 0,
        barWidth: 2,
        barGap: 1,
        barRadius: 1,
      })
      ondaRef.current = onda
      onda.on("interaction", (posicao) => sessao.buscar(posicao))
      void onda.load("", take.picos, take.duracao).catch(() => {
        if (!desmontado) setErro(true)
      })
    } catch {
      queueMicrotask(() => {
        if (!desmontado) setErro(true)
      })
    }
    return () => {
      desmontado = true
      ondaRef.current = null
      onda?.destroy()
    }
  }, [take, sessao])

  useEffect(() => {
    ondaRef.current?.setOptions({ waveColor: tema.onda, progressColor: tema.forte })
  }, [tema, take, sessao])

  useEffect(() => {
    let quadro = 0
    const atualizar = () => {
      if (cursor.current) cursor.current.style.left = `${(100 * sessao.posicao()) / take.duracao}%`
      if (tocando) quadro = requestAnimationFrame(atualizar)
    }
    const cancelar = sessao.assinar(() => {
      if (!tocando) atualizar()
    })
    atualizar()
    return () => {
      cancelAnimationFrame(quadro)
      cancelar()
    }
  }, [take, sessao, tocando])

  return (
    <div className="audio-onda">
      <div
        ref={container}
        aria-hidden="true"
      />
      <span
        ref={cursor}
        className="audio-cursor"
        aria-hidden="true"
      />
      {erro && <p role="status">Forma de onda indisponível. Use o controle de posição.</p>}
    </div>
  )
}

import { useEffect, useRef, useState } from "react"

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
        waveColor: "#819776",
        progressColor: "#819776",
        cursorWidth: 0,
        barWidth: 2,
        barGap: 1,
        barRadius: 1,
      })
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
      onda?.destroy()
    }
  }, [take, sessao])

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

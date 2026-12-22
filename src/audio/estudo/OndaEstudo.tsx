import { useEffect, useRef } from "react"

import { useTheme } from "styled-components"
import WaveSurfer from "wavesurfer.js"
import Regions from "wavesurfer.js/dist/plugins/regions.esm.js"

import type { Take } from "../sessao/SessaoAudio"
import type { Regiao } from "./regiao"
import type { TransporteEstudo } from "./transporte"

export default function OndaEstudo({
  take,
  regiao,
  zoom,
  transporte,
  mudar,
  buscar,
  falhou,
}: {
  take: Take
  regiao: Regiao
  zoom: number
  transporte: TransporteEstudo
  mudar(regiao: Regiao): void
  buscar(frame: number): void
  falhou(): void
}) {
  const tema = useTheme()
  const cores = useRef(tema)
  const host = useRef<HTMLDivElement>(null)
  const onda = useRef<WaveSurfer | null>(null)
  const area = useRef<ReturnType<InstanceType<typeof Regions>["addRegion"]> | null>(null)
  const atuais = useRef({ regiao, zoom, mudar, buscar, falhou })

  useEffect(() => {
    cores.current = tema
  }, [tema])

  useEffect(() => {
    atuais.current = { regiao, zoom, mudar, buscar, falhou }
  }, [regiao, zoom, mudar, buscar, falhou])

  useEffect(() => {
    if (!host.current) return
    let descartada = false
    const regioes = Regions.create()
    const ws = WaveSurfer.create({
      container: host.current,
      height: 64,
      waveColor: "currentColor",
      progressColor: "currentColor",
      cursorColor: "currentColor",
      cursorWidth: 2,
      plugins: [regioes],
    })
    onda.current = ws
    const atualizar = regioes.on("region-updated", (r) =>
      atuais.current.mudar({
        inicio: Math.round(r.start * take.taxa),
        fim: Math.round(r.end * take.taxa),
      }),
    )
    const interagir = ws.on("interaction", (s) => atuais.current.buscar(Math.round(s * take.taxa)))
    void ws
      .load("", take.picos, take.duracao)
      .then(() => {
        if (descartada) return
        const { regiao, zoom } = atuais.current
        area.current = regioes.addRegion({
          id: "estudo",
          start: regiao.inicio / take.taxa,
          end: regiao.fim / take.taxa,
          minLength: 1 / take.taxa,
          drag: true,
          resize: true,
          color: cores.current.regiao,
        })
        if (zoom > 1) ws.zoom(zoom)
      })
      .catch(() => {
        if (!descartada) atuais.current.falhou()
      })
    let raf = 0
    function redesenhar() {
      if (area.current) ws.setTime(transporte.frame() / take.taxa)
      if (["tocando", "preparando", "contagem"].includes(transporte.ler().fase))
        raf = requestAnimationFrame(redesenhar)
    }
    const ouvir = transporte.assinar(() => {
      cancelAnimationFrame(raf)
      redesenhar()
    })
    return () => {
      descartada = true
      area.current = null
      onda.current = null
      cancelAnimationFrame(raf)
      ouvir()
      atualizar()
      interagir()
      ws.destroy()
    }
  }, [take, transporte])
  useEffect(() => {
    onda.current?.setOptions({
      waveColor: tema.onda,
      progressColor: tema.forte,
      cursorColor: tema.alerta,
    })
    area.current?.setOptions({ color: tema.regiao })
  }, [tema, take, transporte])

  useEffect(() => {
    area.current?.setOptions({ start: regiao.inicio / take.taxa, end: regiao.fim / take.taxa })
  }, [regiao.inicio, regiao.fim, take])
  useEffect(() => {
    if (area.current) onda.current?.zoom(zoom)
  }, [zoom])

  return (
    <div
      className="onda-estudo"
      ref={host}
      aria-hidden="true"
    />
  )
}

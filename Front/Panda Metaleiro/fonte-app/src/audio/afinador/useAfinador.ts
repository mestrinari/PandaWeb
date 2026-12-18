import { useEffect, useRef, useState } from "react"

import { type AnaliseEntrada, type SessaoAudio, mensagemAudio } from "../sessao/SessaoAudio"
import { type Pitch, criarEstimador, filtroEstavel } from "./pitch"

export function useAfinador(sessao: SessaoAudio) {
  const controlador = useRef<AbortController | null>(null)
  const [fase, setFase] = useState<"inicial" | "permissao" | "ativo" | "erro">("inicial")
  const [amostra, setAmostra] = useState<Pitch | null>(null)
  const [no, setNo] = useState<AnalyserNode | null>(null)
  const [mensagem, setMensagem] = useState("")

  useEffect(() => () => controlador.current?.abort(), [])
  function parar() {
    controlador.current?.abort()
    controlador.current = null
    setFase("inicial")
    setNo(null)
    setAmostra(null)
    setMensagem("")
  }
  async function iniciar(id: string) {
    if (controlador.current) return
    const controle = new AbortController()
    const { signal } = controle
    controlador.current = controle
    setFase("permissao")
    setMensagem("Aguardando acesso ao microfone…")
    let entrada: AnaliseEntrada | undefined
    try {
      entrada = await sessao.analisarEntrada(id, signal)
      if (signal.aborted) {
        entrada.soltar()
        return
      }
      const dados = new Float32Array(entrada.no.fftSize)
      const estimar = criarEstimador(entrada.taxa, dados.length)
      const estabilizar = filtroEstavel()
      const fonte = entrada
      let quadro = 0,
        ultima = -Infinity
      setFase("ativo")
      setNo(entrada.no)
      setMensagem("Toque uma corda por vez.")
      const ler = (agora: number) => {
        if (signal.aborted) return
        if (fonte.interrompida()) {
          parar()
          setFase("erro")
          setMensagem("O microfone do afinador foi desconectado.")
          return
        }
        if (agora - ultima >= 40) {
          ultima = agora
          fonte.no.getFloatTimeDomainData(dados)
          setAmostra(estabilizar(estimar(dados)))
        }
        quadro = requestAnimationFrame(ler)
      }
      signal.addEventListener(
        "abort",
        () => {
          cancelAnimationFrame(quadro)
          fonte.soltar()
        },
        { once: true },
      )
      quadro = requestAnimationFrame(ler)
    } catch (erro) {
      entrada?.soltar()
      if (signal.aborted) return
      controlador.current = null
      setFase("erro")
      setMensagem(mensagemAudio(erro, "Não foi possível iniciar o afinador."))
    }
  }

  return { fase, amostra, no, mensagem, iniciar, parar }
}

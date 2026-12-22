import { Context, Oscillator } from "tone"

import { type Ajuste, pulso } from "./regiao"

// O contexto nativo é emprestado e pertence à SessaoAudio.
class ContextoCompartilhado extends Context {
  override async close() {}
}

export function agendaClique(
  primeiro: number,
  ajuste: Ajuste,
  ultimo: number,
  contagem: number,
  faixa = { fase: 0, batida: 0 },
) {
  const { segundos, porCompasso } = pulso(ajuste)
  return (indice: number) => ({
    quando: primeiro + indice * segundos + (indice >= contagem ? faixa.fase : 0),
    acento:
      indice < contagem
        ? indice % porCompasso === 0
        : (indice - contagem + faixa.batida) % porCompasso === 0,
    permitido: primeiro + indice * segundos + (indice >= contagem ? faixa.fase : 0) < ultimo,
  })
}

export function iniciarCliques(
  ctx: AudioContext,
  ajuste: Ajuste,
  primeiro: number,
  ultimo: number,
  contagem: number,
  offsetNaRegiao: number,
) {
  if (!ajuste.cliques) return () => {}
  const estadoOriginal = ctx.onstatechange
  const contexto = new ContextoCompartilhado({
    context: ctx,
    clockSource: "timeout",
    lookAhead: 0.1,
  })
  ctx.onstatechange = estadoOriginal
  const ganho = ctx.createGain()
  ganho.gain.value = 0
  ganho.connect(ctx.destination)
  const tom = new Oscillator({ context: contexto, type: "sine", frequency: 880 }).connect(ganho)
  tom.start(primeiro)
  let indice = 0
  const { segundos } = pulso(ajuste)
  const batida = Math.ceil(offsetNaRegiao / segundos - 1e-9)
  const fase = Math.max(0, batida * segundos - offsetNaRegiao)
  const evento = agendaClique(primeiro, ajuste, ultimo, contagem, { fase, batida })
  const atrasoToleravel = 0.002
  function agendar() {
    // Se a aba atrasar, retoma no pulso atual do relógio, sem replay de batidas passadas.
    indice = Math.max(indice, Math.floor((ctx.currentTime - primeiro) / segundos))
    while (true) {
      const { quando, acento, permitido } = evento(indice)
      if (!permitido || quando > ctx.currentTime + 0.14) return
      if (quando < ctx.currentTime - atrasoToleravel) {
        indice++
        continue
      }
      const amplitude = (ajuste.cliques / 100) * (acento ? 0.24 : 0.13)
      tom.frequency.setValueAtTime(acento ? 1320 : 880, quando)
      ganho.gain.setValueAtTime(0, quando)
      ganho.gain.linearRampToValueAtTime(amplitude, quando + 0.004)
      ganho.gain.linearRampToValueAtTime(0, quando + 0.047)
      indice++
    }
  }
  agendar()
  const timer = setInterval(agendar, 28)
  return () => {
    clearInterval(timer)
    ganho.gain.cancelScheduledValues(ctx.currentTime)
    ganho.gain.value = 0
    ganho.disconnect()
    tom.dispose()
    contexto.dispose()
  }
}

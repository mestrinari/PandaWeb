// Somente fixture de QA; substituicao restrita ao config de QA.
import type { SessaoAnotacoes } from "../src/modulos/mochila/anotacoes/contratos"
import { definirContaSincronizacao } from "../src/modulos/mochila/sincronizacao/transporte"

export const sessaoFixture: SessaoAnotacoes = {
  uid: "a",
  projeto: "demo-etapa9",
  ambiente: "http://127.0.0.1:45994",
  obterToken: async () => "fixture-integracao-a",
}
export const firebaseConfigurado = true
let atual: SessaoAnotacoes | null = sessaoFixture
const listeners = new Set<(s: SessaoAnotacoes | null) => void>()
export function observarLoginAnotacoes(fn: (s: SessaoAnotacoes | null) => void) {
  listeners.add(fn)
  queueMicrotask(() => {
    definirContaSincronizacao(atual)
    fn(atual)
  })
  return () => {
    listeners.delete(fn)
  }
}
export async function sairAnotacoes() {
  atual = null
  definirContaSincronizacao(null)
  listeners.forEach((fn) => fn(null))
}
export async function entrarAnotacoes() {
  atual = sessaoFixture
  definirContaSincronizacao(atual)
  listeners.forEach((fn) => fn(atual))
}

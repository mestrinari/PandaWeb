import { QueryClient } from "@tanstack/react-query"

import { type SessaoAnotacoes, particaoSessao } from "../anotacoes/contratos"

// Cache de servidor em memoria. Fila/rascunhos duraveis continuam no IndexedDB.
export const consultasEstudo = new QueryClient({
  defaultOptions: {
    queries: { retry: false, gcTime: 300_000, refetchOnWindowFocus: false },
    mutations: { retry: false },
  },
})
export const chaveConsultaEstudo = (s: SessaoAnotacoes, rota: string) =>
  ["estudo", s.projeto, s.ambiente, s.uid, rota.split(/[/?]/)[0], rota] as const
let conta: string | null | undefined
export function trocarContaConsultas(s: SessaoAnotacoes | null) {
  const nova = s ? particaoSessao(s) : null
  if (conta !== nova) {
    void consultasEstudo.cancelQueries()
    consultasEstudo.clear()
    conta = nova
  }
}
function conferir(s: SessaoAnotacoes, signal: AbortSignal) {
  signal.throwIfAborted()
  if (conta !== undefined && conta !== particaoSessao(s))
    throw new DOMException("Conta suspensa", "AbortError")
}
export async function invalidarEstudo(s: SessaoAnotacoes, rota: string) {
  const raiz = rota.split(/[/?]/)[0]
  const dominios =
    raiz === "planos-estudo"
      ? ["planos-estudo", "estudos", "sessoes-estudo"]
      : raiz === "sessoes-estudo"
        ? ["sessoes-estudo", "estudos", "planos-estudo"]
        : raiz === "exercicios" || raiz === "admin"
          ? ["exercicios", "planos-estudo"]
          : [raiz]
  await consultasEstudo.invalidateQueries({
    predicate: (q) =>
      q.queryKey[0] === "estudo" &&
      q.queryKey[1] === s.projeto &&
      q.queryKey[2] === s.ambiente &&
      q.queryKey[3] === s.uid &&
      dominios.includes(String(q.queryKey[4])),
    refetchType: "none",
  })
}
class FalhaConsulta extends Error {
  status: number
  resposta: Response
  constructor( resposta: Response) {
    super(resposta.statusText)
    this.status = resposta.status
    this.resposta = resposta
  }
}
export async function consultarEstudo(
  s: SessaoAnotacoes,
  signal: AbortSignal,
  rota: string,
  buscar: () => Promise<Response>,
): Promise<Response> {
  conferir(s, signal)
  try {
    const valor = await consultasEstudo.fetchQuery({
      queryKey: chaveConsultaEstudo(s, rota),
      staleTime: rota.startsWith("catalogos/") ? 3_600_000 : 0,
      queryFn: async () => {
        conferir(s, signal)
        const r = await buscar()
        conferir(s, signal)
        if (!r.ok) throw new FalhaConsulta(r)
        return { corpo: await r.text(), status: r.status, headers: [...r.headers.entries()] }
      },
    })
    conferir(s, signal)
    return new Response(valor.corpo, { status: valor.status, headers: valor.headers })
  } catch (e) {
    if (e instanceof FalhaConsulta) return e.resposta
    throw e
  }
}

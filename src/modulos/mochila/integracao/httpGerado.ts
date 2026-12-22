import { type RequestConfig, createFetch } from "../../../api/estudo-gerado/.kubb/client"
import * as operacoes from "../../../api/estudo-gerado/clients"
import { rotasEstudo } from "./rotasGeradas"
import { PUBLICACAO_EQUIPE, origemPublicacao } from "../../../compartilhado/publicacaoEquipe"

// Ponte dos adaptadores existentes para os clients Kubb. O transporte conserva a
// resposta original e os validadores de dominio dos adaptadores; nunca faz retry proprio.
export async function httpEstudoGerado(
  base: string,
  rota: string,
  init: RequestInit,
): Promise<Response> {
  if (PUBLICACAO_EQUIPE) base = origemPublicacao()
  const url = new URL(base.replace(/\/+$/, "") + "/api/v1/" + rota)
  const metodo = init.method || "GET"
  let params: Record<string, string> = {}
  const entrada = rotasEstudo.find((r) => {
    if (r.metodo !== metodo) return false
    const nomes: string[] = []
    const regex = new RegExp(
      "^" +
        r.rota.replace(/\{([^}]+)\}/g, (_m, n) => {
          nomes.push(n)
          return "([^/]+)"
        }) +
        "$",
    )
    const m = regex.exec(url.pathname)
    if (!m) return false
    params = Object.fromEntries(nomes.map((n, i) => [n, decodeURIComponent(m[i + 1])]))
    return true
  })
  if (!entrada) throw new Error("Operação de estudo fora do contrato publicado.")
  let resposta: Response | undefined
  const client = createFetch({
    baseURL: base,
    retry: false,
    transport: async (request) => {
      resposta = await fetch(request.url, init)
      if (PUBLICACAO_EQUIPE && resposta.status === 403) {
        const [{ revalidarContaDivergente }, { obterAuthAnotacoes }] = await Promise.all([
          import("../../../api/sessaoAccess"), import("../../../api/firebaseAuth"),
        ])
        await revalidarContaDivergente(resposta, obterAuthAnotacoes())
      }
      return resposta.clone()
    },
  })
  const chamar = (
    operacoes as unknown as Record<string, (opcoes: RequestConfig) => Promise<unknown>>
  )[entrada.client]
  await chamar({
    client,
    path: params,
    query: Object.fromEntries(url.searchParams),
    headers: Object.fromEntries(new Headers(init.headers).entries()),
    body: typeof init.body === "string" ? JSON.parse(init.body) : undefined,
    signal: init.signal || undefined,
    throwOnError: false,
    validate: false,
    retry: false,
  })
  if (!resposta) throw new Error("Resposta não recebida.")
  return resposta
}

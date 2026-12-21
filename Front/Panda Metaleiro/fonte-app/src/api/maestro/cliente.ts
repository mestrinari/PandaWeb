import { obterTokenApi } from "../autenticacao"
import { PUBLICACAO_EQUIPE, origemPublicacao } from "../../compartilhado/publicacaoEquipe"
import {
  type ClientInstance,
  type Transport,
  createFetch,
  defaultTransport,
} from "../kubb/.kubb/client"
import { MaestroError } from "./erros"

export const MAESTRO_URL_PADRAO = PUBLICACAO_EQUIPE ? origemPublicacao() : import.meta.env.VITE_MAESTRO_API_URL || "https://localhost:7174"
export const MAESTRO_REFERENCIA_PADRAO = 440
export const MAESTRO_REFERENCIA_MIN = 420
export const MAESTRO_REFERENCIA_MAX = 460
export const CHAVE_STORAGE_URL_MAESTRO = "panda-metaleiro:maestro-base-url"

export const ACIDENTES_MAESTRO_VALIDOS = [
  "natural",
  "sustenido",
  "bemol",
  "duplo-sustenido",
  "duplo-bemol",
] as const

export type AcidenteMaestro = (typeof ACIDENTES_MAESTRO_VALIDOS)[number]

export function normalizarBaseUrlMaestro(url?: string): string {
  if (PUBLICACAO_EQUIPE) return origemPublicacao()
  const limpa = (url ?? "").trim()
  if (!limpa) return MAESTRO_URL_PADRAO
  return limpa.replace(/\/+$/, "").replace(/\/api\/v1$/i, "")
}

export function obterUrlMaestroSalva(): string {
  if (PUBLICACAO_EQUIPE) return origemPublicacao()
  if (typeof window === "undefined") return MAESTRO_URL_PADRAO
  try {
    const salva = window.localStorage.getItem(CHAVE_STORAGE_URL_MAESTRO)
    return salva ? normalizarBaseUrlMaestro(salva) : MAESTRO_URL_PADRAO
  } catch {
    return MAESTRO_URL_PADRAO
  }
}

export function salvarUrlMaestro(url: string): string {
  if (PUBLICACAO_EQUIPE) return origemPublicacao()
  const normalizada = normalizarBaseUrlMaestro(url)
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(CHAVE_STORAGE_URL_MAESTRO, normalizada)
    } catch {
      /* storage indisponível */
    }
  }
  return normalizada
}

export function ehIdNotaValido(id: number | null | undefined): id is number {
  return typeof id === "number" && Number.isInteger(id) && id >= 0
}

export function normalizarReferenciaMaestro(hz: number): number {
  if (!Number.isFinite(hz)) return MAESTRO_REFERENCIA_PADRAO
  return Math.min(MAESTRO_REFERENCIA_MAX, Math.max(MAESTRO_REFERENCIA_MIN, hz))
}

export function sanitizarQueryMaestro(
  query: Record<string, unknown>,
): Record<string, string | number | boolean> {
  const saida: Record<string, string | number | boolean> = {}

  for (const [chave, valor] of Object.entries(query)) {
    if (valor === undefined || valor === null) continue

    if (typeof valor === "number") {
      if (!Number.isFinite(valor)) {
        throw new MaestroError(400, {
          codigo: "PARAMETRO_INVALIDO",
          mensagem: `Parâmetro numérico inválido em "${chave}".`,
        })
      }
      saida[chave] = valor
      continue
    }

    if (typeof valor === "boolean") {
      saida[chave] = valor
      continue
    }

    if (typeof valor === "string") {
      if (chave === "acidente") {
        const limpo = valor.trim()
        if (!limpo) continue
        if (!(ACIDENTES_MAESTRO_VALIDOS as readonly string[]).includes(limpo)) {
          throw new MaestroError(400, {
            codigo: "PARAMETRO_INVALIDO",
            mensagem: `Acidente inválido: "${valor}".`,
          })
        }
        saida[chave] = limpo
        continue
      }
      saida[chave] = valor
    }
  }

  return saida
}

export function validarNumerosFinitos<T>(valor: T, caminho = "payload"): T {
  if (typeof valor === "number") {
    if (!Number.isFinite(valor)) {
      throw new MaestroError(400, {
        codigo: "PARAMETRO_INVALIDO",
        mensagem: `Número não finito detectado em "${caminho}".`,
      })
    }
    return valor
  }

  if (Array.isArray(valor)) {
    valor.forEach((item, idx) => validarNumerosFinitos(item, `${caminho}[${idx}]`))
    return valor
  }

  if (typeof valor === "object" && valor !== null) {
    for (const [chave, prop] of Object.entries(valor)) {
      validarNumerosFinitos(prop, `${caminho}.${chave}`)
    }
  }

  return valor
}

export function construirUrlMaestro(
  baseURL: string,
  path: string,
  query?: Record<string, unknown>,
): string {
  const baseLimpa = normalizarBaseUrlMaestro(baseURL)
  const caminho = path.startsWith("/") ? path : `/${path}`
  const url = new URL(`${baseLimpa}${caminho}`)

  if (query) {
    const limpa = sanitizarQueryMaestro(query)
    for (const [chave, valor] of Object.entries(limpa)) {
      url.searchParams.set(chave, String(valor))
    }
  }

  return url.toString()
}

export function criarClienteMaestro(
  opcoes: {
    baseURL?: string
    transport?: Transport
  } = {},
): ClientInstance {
  return createFetch({
    baseURL: normalizarBaseUrlMaestro(opcoes.baseURL),
    headers: {
      Accept: "application/json",
    },
    transport: async (request) => {
      const token = await obterTokenApi()
      const headers = new Headers(request.headers)
      if (token) headers.set("Authorization", `Bearer ${token}`)
      const autenticada = { ...request, headers: Object.fromEntries(headers.entries()) }
      const response = await (opcoes.transport ? opcoes.transport(autenticada) : defaultTransport(autenticada))
      const webResponse = "webResponse" in response ? response.webResponse : response
      if (PUBLICACAO_EQUIPE && webResponse.status === 403) {
        const [{ revalidarContaDivergente }, { obterAuthAnotacoes }] = await Promise.all([import("../sessaoAccess"), import("../firebaseAuth")])
        await revalidarContaDivergente(webResponse, obterAuthAnotacoes())
      }
      return response
    },
  })
}

export class ControladorCancelamentoMaestro {
  private controladores = new Map<string, AbortController>()

  public iniciar(chave: string): AbortSignal {
    this.cancelar(chave)
    const controller = new AbortController()
    this.controladores.set(chave, controller)
    return controller.signal
  }

  public cancelar(chave: string): void {
    const anterior = this.controladores.get(chave)
    if (anterior) {
      anterior.abort()
      this.controladores.delete(chave)
    }
  }

  public cancelarTodos(): void {
    this.controladores.forEach((controller) => controller.abort())
    this.controladores.clear()
  }
}

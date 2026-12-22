import { PUBLICACAO_EQUIPE, origemPublicacao } from "../compartilhado/publicacaoEquipe"

export const MAESTRO_URL_PADRAO = PUBLICACAO_EQUIPE
  ? origemPublicacao()
  : import.meta.env.VITE_MAESTRO_API_URL || "https://localhost:7037"
// A nova API não deve herdar a URL do backend antigo salva pelo mesmo navegador.
export const CHAVE_STORAGE_URL_MAESTRO = "panda-metaleiro:panda-api-base-url"
let urlSemStorage: string | undefined

export function normalizarBaseUrlMaestro(url?: string): string {
  if (PUBLICACAO_EQUIPE) return origemPublicacao()
  return (url?.trim() || MAESTRO_URL_PADRAO).replace(/\/+$/, "").replace(/\/api\/v1$/i, "")
}

export function obterUrlMaestroSalva(): string {
  if (PUBLICACAO_EQUIPE) return origemPublicacao()
  if (urlSemStorage) return urlSemStorage
  try {
    const salva = window.localStorage.getItem(CHAVE_STORAGE_URL_MAESTRO)
    return normalizarBaseUrlMaestro(salva || undefined)
  } catch {
    return MAESTRO_URL_PADRAO
  }
}

export function salvarUrlMaestro(url: string): string {
  const normalizada = normalizarBaseUrlMaestro(url)
  if (!PUBLICACAO_EQUIPE) {
    try {
      window.localStorage.setItem(CHAVE_STORAGE_URL_MAESTRO, normalizada)
      urlSemStorage = undefined
    } catch { urlSemStorage = normalizada }
    window.dispatchEvent(new Event("maestro-api-config"))
  }
  return normalizada
}

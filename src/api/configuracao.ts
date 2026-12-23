function removerSufixoApi(url: string): string {
  return url.trim().replace(/\/+$/, "").replace(/\/api(?:\/v1)?$/i, "")
}

export const MAESTRO_URL_PADRAO = removerSufixoApi(
  import.meta.env.VITE_MAESTRO_API_URL || "https://sai-fora-mane.pandametaleiro.com.br",
)
// Não reaproveitar as URLs de backend local salvas pelos perfis anteriores.
export const CHAVE_STORAGE_URL_MAESTRO = "panda-metaleiro:api-publicada-base-url"
let urlSemStorage: string | undefined

export function normalizarBaseUrlMaestro(url?: string): string {
  return removerSufixoApi(url?.trim() || MAESTRO_URL_PADRAO)
}

export function obterUrlMaestroSalva(): string {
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
  try {
    window.localStorage.setItem(CHAVE_STORAGE_URL_MAESTRO, normalizada)
    urlSemStorage = undefined
  } catch { urlSemStorage = normalizada }
  window.dispatchEvent(new Event("maestro-api-config"))
  return normalizada
}

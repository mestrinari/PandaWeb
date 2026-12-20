export const PUBLICACAO_EQUIPE = import.meta.env.VITE_PUBLICACAO_EQUIPE === "true"
export function origemPublicacao(): string {
  return typeof window === "undefined" ? "https://www.pandametaleiro.com.br" : window.location.origin
}

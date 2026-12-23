export const PUBLICACAO_EQUIPE = import.meta.env.VITE_PUBLICACAO_EQUIPE === "true"
// O perfil visual de publicação não seleciona o provedor de login.
// A ponte antiga Access/Firebase só é usada quando explicitamente habilitada.
export const AUTENTICACAO_ACCESS = PUBLICACAO_EQUIPE && import.meta.env.VITE_AUTENTICACAO_ACCESS === "true"
export function origemPublicacao(): string {
  return typeof window === "undefined" ? "https://www.pandametaleiro.com.br" : window.location.origin
}

// Destino fixo: sair deve terminar na Home publica, sem iniciar outro login.
// Nao aceitar returnTo da URL atual nem de dados fornecidos pelo navegador.
export const URL_SAIDA_ACCESS = "/cdn-cgi/access/logout?returnTo=" + encodeURIComponent("https://www.pandametaleiro.com.br/")

export function sairDoAccess() {
  window.location.assign(URL_SAIDA_ACCESS)
}

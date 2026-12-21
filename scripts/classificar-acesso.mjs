export function classificarAcesso({ url, expected, status, contentType = "", location, body = "" }) {
  const redirects = [301, 302, 303, 307, 308]
  let target = null
  try { if (location) target = new URL(location, url) } catch { /* Destino invalido permanece recusado. */ }
  const redirect = redirects.includes(status)
  const access = redirect && target?.protocol === "https:" && target.hostname.endsWith(".cloudflareaccess.com")
  if (access) return { aprovado: true, estado: "Aprovado", redirecionaParaAccess: true, motivo: "Login Cloudflare Access exigido." }
  if (expected === "canonico" && redirect && target?.origin === "https://www.pandametaleiro.com.br")
    return { aprovado: true, estado: "Aprovado", redirecionaParaAccess: false, motivo: "Redirecionamento ao dominio oficial." }
  let data = null
  try { if (contentType.toLowerCase().includes("application/json")) data = JSON.parse(body) } catch { /* Nao comprova recusa da aplicacao. */ }
  if (expected !== "canonico" && [401, 403].includes(status) && data?.status === status &&
      ["ACESSO_NEGADO", "NAO_AUTENTICADO", "EQUIPE_NAO_AUTORIZADA"].includes(data?.codigo))
    return { aprovado: true, estado: "Aprovado", redirecionaParaAccess: false, motivo: "Aplicacao recusou acesso sem sessao; login positivo ainda precisa ser testado." }
  if ([401, 403].includes(status))
    return { aprovado: false, estado: "Inconclusivo", redirecionaParaAccess: false, motivo: "Bloqueio HTTP sem comprovacao de Access; pode ser WAF ou outra origem." }
  return { aprovado: false, estado: "Reprovado", redirecionaParaAccess: false,
    motivo: status === 503 ? "Aplicacao indisponivel (503); conferir configuracao e versao publicada." : "Resposta nao atende ao acesso restrito esperado." }
}

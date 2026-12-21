export function classificarAcesso({ url, expected, status, contentType = "", location, body = "" }) {
  const redirects = [301, 302, 303, 307, 308]
  let target = null
  try { if (location) target = new URL(location, url) } catch { /* Destino invalido permanece recusado. */ }
  const redirect = redirects.includes(status)
  const access = redirect && target?.protocol === "https:" && target.hostname.endsWith(".cloudflareaccess.com")
  if (expected === "publico") return { aprovado: status === 200 && contentType.toLowerCase().includes("text/html") && /id=["']root["']/.test(body),
    estado: status === 200 && contentType.toLowerCase().includes("text/html") && /id=["']root["']/.test(body) ? "Aprovado" : "Reprovado",
    redirecionaParaAccess: !!access, motivo: access ? "Access ainda exige login na navegacao publica." : "A interface publica deve retornar HTML da aplicacao com HTTP 200." }
  if (expected === "sessao-anonima") {
    let sessao
    try { if (contentType.toLowerCase().includes("application/json")) sessao = JSON.parse(body) } catch { /* Resposta invalida. */ }
    const aprovado = status === 200 && sessao?.autenticado === false && Object.keys(sessao).length === 1
    return { aprovado, estado: aprovado ? "Aprovado" : "Reprovado", redirecionaParaAccess: !!access,
      motivo: "A consulta publica sem cookies deve informar somente autenticado=false." }
  }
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

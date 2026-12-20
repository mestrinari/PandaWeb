const site = "https://www.pandametaleiro.com.br"
const tests = [
  [site + "/", "restrito"],
  [site + "/maestro/exercicios", "restrito"],
  [site + "/api/health/live", "restrito"],
  [site + "/api/rota-inexistente", "restrito"],
  ["https://origem-local.pandametaleiro.com.br/api/health/live", "restrito"],
  ["https://pandametaleiro.com.br/", "canonico"],
]
const results = []
for (const [url, expected] of tests) {
  try {
    const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(10000), cache: "no-store" })
    const location = response.headers.get("location")
    const target = location ? new URL(location, url) : null
    const redirect = [301, 302, 303, 307, 308].includes(response.status)
    const access = redirect && target?.protocol === "https:" && target.hostname.endsWith(".cloudflareaccess.com")
    const approved = expected === "canonico"
      ? redirect && target?.origin === site
      : access || [401, 403].includes(response.status)
    results.push({ url, status: response.status, aprovado: !!approved, redirecionaParaAccess: !!access })
    await response.body?.cancel()
  } catch {
    results.push({ url, aprovado: false, erro: "Endereco indisponivel; verificar DNS, certificado e servico." })
  }
}
console.log(JSON.stringify({ aprovado: results.every((r) => r.aprovado), verificacoes: results }, null, 2))
if (results.some((r) => !r.aprovado)) process.exitCode = 1

import { classificarAcesso } from "./classificar-acesso.mjs"

const site = "https://www.pandametaleiro.com.br"
const tests = [
  [site + "/", "publico"],
  [site + "/maestro/exercicios", "publico"],
  [site + "/auth/sessao", "sessao-anonima"],
  [site + "/auth/entrar", "restrito"],
  [site + "/api/health/live", "restrito"],
  [site + "/api/rota-inexistente", "restrito"],
  ["https://sai-fora-mane.pandametaleiro.com.br/api/health/live", "restrito"],
  ["https://pandametaleiro.com.br/", "canonico"],
]
const results = []
for (const [url, expected] of tests) {
  try {
    const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(10000), cache: "no-store" })
    const classification = classificarAcesso({ url, expected, status: response.status,
      contentType: response.headers.get("content-type") || "", location: response.headers.get("location"), body: await response.text() })
    results.push({ url, status: response.status, ...classification })
  } catch {
    results.push({ url, aprovado: false, erro: "Endereco indisponivel; verificar DNS, certificado e servico." })
  }
}
console.log(JSON.stringify({ aprovado: results.every((r) => r.aprovado), verificacoes: results }, null, 2))
if (results.some((r) => !r.aprovado)) process.exitCode = 1

import { build } from "esbuild"
import { readFile, readdir, stat, writeFile } from "node:fs/promises"
import { join, relative } from "node:path"

await build({ entryPoints: ["cloudflare/worker.ts"], bundle: true, format: "esm", platform: "browser", target: "es2022", outfile: "dist/_worker.js", sourcemap: false, minify: true })
await writeFile("dist/_routes.json", JSON.stringify({ version: 1, include: ["/*"], exclude: [] }))
async function check(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isSymbolicLink()) throw new Error("Link inesperado no build")
    if (entry.isDirectory()) { await check(path); continue }
    const rel = relative("dist", path).replaceAll("\\", "/")
    if (/\.(?:pem|key|pfx|clixml|map|md|log)$/i.test(rel) || /(?:^|\/)(?:\.env[^/]*|service-account[^/]*\.json|secrets[^/]*\.json)$/i.test(rel)) throw new Error(`Arquivo indevido: ${rel}`)
    if ((await stat(path)).size > 25 * 1024 * 1024) throw new Error(`Arquivo acima de 25 MiB: ${rel}`)
    if (/\.(js|json|html|css)$/.test(rel)) {
      const body = await readFile(path, "utf8")
      if (/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|cfast_[A-Za-z0-9]{48}|github_pat_[A-Za-z0-9_]{50,}/.test(body)) throw new Error(`Candidato a segredo: ${rel}`)
    }
  }
}
await check("dist")
console.log("Build Pages protegido: Worker primeiro em todos os caminhos; sem arquivos internos detectados.")

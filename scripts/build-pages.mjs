import { spawnSync } from "node:child_process"
import { cp, readFile, rm } from "node:fs/promises"
import { basename, dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"

// O Pages pode ter sido configurado na raiz ou na pasta da aplicacao.
// Ambos os caminhos publicam o mesmo front e o mesmo Worker de autenticacao.
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const app = resolve(root, "Front/Panda Metaleiro/fonte-app")
function npm(args) {
  if (!process.env.npm_execpath) throw new Error("Execute npm run build a partir da raiz.")
  const result = spawnSync(process.execPath, [process.env.npm_execpath, ...args], {
    cwd: app, stdio: "inherit", env: process.env,
  })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}
npm(["ci", "--include=dev", "--no-audit", "--no-fund"])
npm(["run", "build"])
const routes = JSON.parse(await readFile(resolve(app, "dist/_routes.json"), "utf8"))
if (routes.include?.length !== 1 || routes.include[0] !== "/*" || routes.exclude?.length !== 0)
  throw new Error("Build sem protecao em todos os caminhos.")
// Limpar somente o dist desta raiz antes de copiar o build ja conferido.
const destination = resolve(root, "dist")
if (dirname(destination) !== root || basename(destination) !== "dist") throw new Error("Destino invalido.")
await rm(destination, { recursive: true, force: true })
await cp(resolve(app, "dist"), destination, { recursive: true, errorOnExist: true })
console.log("Pages: front completo e Worker publicados em dist/ da raiz.")

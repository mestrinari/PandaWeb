// Suite geral e manifesto das fontes efetivamente usadas, incluindo alteracoes paralelas.
const fs = require("node:fs")
const path = require("node:path")
const crypto = require("node:crypto")
const { spawnSync } = require("node:child_process")
const root = path.resolve(__dirname, "..")
const out = path.join(root, "evidencias/sincronizacao-etapa7")
fs.mkdirSync(out, { recursive: true })
function fontes() {
  const files = []
  function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name)
      if (e.isDirectory()) walk(p)
      else if (/\.(ts|tsx|js|css|json)$/.test(p)) files.push(p)
    }
  }
  for (const dir of ["src", "testes"]) walk(path.join(root, dir))
  for (const file of ["package.json", "pnpm-lock.yaml", "vite.config.ts"])
    files.push(path.join(root, file))
  return Object.fromEntries(
    files
      .sort()
      .map((p) => [
        path.relative(root, p).replaceAll("\\", "/"),
        crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex"),
      ]),
  )
}
const antes = fontes()
const log = fs.openSync(path.join(out, "suite-completa.log"), "w")
let r
try {
  r = spawnSync(
    process.execPath,
    [
      "node_modules/vitest/vitest.mjs",
      "run",
      "--maxWorkers=1",
      "--reporter=json",
      "--outputFile=evidencias/sincronizacao-etapa7/suite-completa.json",
    ],
    { cwd: root, stdio: ["ignore", log, log] },
  )
} finally {
  fs.closeSync(log)
}
const depois = fontes()
const estavel = JSON.stringify(antes) === JSON.stringify(depois)
fs.writeFileSync(
  path.join(out, "fontes-suite.json"),
  JSON.stringify(
    { semAlteracoesDuranteExecucao: estavel, exitCode: r.status, fontesSha256: depois },
    null,
    2,
  ),
)
console.log("Suite geral encerrada; fontes estaveis: " + estavel)
process.exitCode = estavel ? (r.status ?? 1) : 1

const { spawnSync } = require("node:child_process")
const fs = require("node:fs")
const path = require("node:path")
const crypto = require("node:crypto")
const root = path.resolve(__dirname, "..")
const out = path.join(root, "evidencias/anotacoes-etapa3")
fs.mkdirSync(out, { recursive: true })
const etapas = [
  ["tipos", ["node_modules/typescript/bin/tsc", "--noEmit"]],
  ["build", ["node_modules/vite/bin/vite.js", "build"]],
  [
    "unitarios",
    [
      "node_modules/vitest/vitest.mjs",
      "run",
      "testes/anotacoes-pessoais.test.tsx",
      "--reporter=json",
      "--outputFile=evidencias/anotacoes-etapa3/unitarios.json",
    ],
  ],
  ["browser", ["qa/anotacoes-etapa3.cjs"]],
]
const verificacoes = []
for (const [nome, args] of etapas) {
  const r = spawnSync(process.execPath, args, { cwd: root, encoding: "utf8" })
  fs.writeFileSync(path.join(out, nome + ".log"), r.stdout + r.stderr)
  verificacoes.push({ nome, aprovado: r.status === 0 })
  console.log(nome + ": " + (r.status === 0 ? "aprovado" : "falhou"))
  if (r.status !== 0) break
}
verificacoes.push({
  nome: "Build de producao sem pagina ou identidade de QA",
  aprovado:
    !fs.existsSync(path.join(root, "dist/anotacoes-offline/qa.html")) &&
    fs
      .readdirSync(path.join(root, "dist/assets"))
      .filter((n) => n.endsWith(".js"))
      .every(
        (n) =>
          !/assinatura-fixture|demo-maestro-anotacoes|qa-refresh-/.test(
            fs.readFileSync(path.join(root, "dist/assets", n), "utf8"),
          ),
      ),
})
verificacoes.push({
  nome: "Configuracao local ignorada pelo Git",
  aprovado: spawnSync("git", ["check-ignore", ".env.local"], { cwd: root }).status === 0,
})
const fontes = [
  "src/modulos/mochila/anotacoes",
  "src/modulos/mochila/abas/AnotacaoTab.tsx",
  "src/anotacoes-offline.tsx",
  "public/anotacoes-offline/sw.js",
  "anotacoes-offline/index.html",
  "vite.config.ts",
  "vitest.config.ts",
  "package.json",
  "pnpm-lock.yaml",
]
const hashes = {}
for (const source of fontes) {
  const files = fs.statSync(path.join(root, source)).isDirectory()
    ? fs.readdirSync(path.join(root, source)).map((n) => source + "/" + n)
    : [source]
  for (const file of files)
    hashes[file] = crypto
      .createHash("sha256")
      .update(fs.readFileSync(path.join(root, file)))
      .digest("hex")
}
const resultado = {
  aprovado: verificacoes.every((x) => x.aprovado),
  node: process.version,
  verificacoes,
  fontesSha256: hashes,
}
fs.writeFileSync(path.join(out, "entrega.json"), JSON.stringify(resultado, null, 2))
if (!resultado.aprovado) process.exitCode = 1

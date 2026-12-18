const fs = require("node:fs")
const path = require("node:path")
const crypto = require("node:crypto")
const { spawnSync } = require("node:child_process")
const root = path.resolve(__dirname, "..")
const out = path.join(root, "evidencias/sessoes-etapa6")
fs.mkdirSync(out, { recursive: true })
const verificacoes = []
for (const [nome, args] of [
  ["tipos", ["node_modules/typescript/bin/tsc", "--noEmit"]],
  ["build", ["node_modules/vite/bin/vite.js", "build"]],
  [
    "unitarios",
    [
      "node_modules/vitest/vitest.mjs",
      "run",
      "testes/sessoes-estudo.test.tsx",
      "testes/planos-conta.test.tsx",
      "testes/exercicios-conta.test.tsx",
      "testes/anotacoes-pessoais.test.tsx",
      "--reporter=json",
      "--outputFile=evidencias/sessoes-etapa6/unitarios.json",
    ],
  ],
  ["browser", ["qa/sessoes-etapa6.cjs"]],
  ["regressao-browser-planos", ["qa/planos-etapa5.cjs"]],
  ["regressao-browser-exercicios", ["qa/exercicios-etapa4.cjs"]],
  ["regressao-browser-anotacoes", ["qa/anotacoes-etapa3.cjs"]],
]) {
  const r = spawnSync(process.execPath, args, { cwd: root, encoding: "utf8" })
  fs.writeFileSync(path.join(out, nome + ".log"), r.stdout + r.stderr)
  verificacoes.push({ nome, aprovado: r.status === 0 })
  console.log(nome + ": " + (r.status === 0 ? "aprovado" : "falhou"))
  if (r.status !== 0) break
}
verificacoes.push({
  nome: "Producao sem entrada ou credencial de fixture",
  aprovado:
    !fs.existsSync(path.join(root, "dist/qa/sessoes.html")) &&
    fs
      .readdirSync(path.join(root, "dist/assets"))
      .filter((n) => n.endsWith(".js"))
      .every(
        (n) =>
          !fs
            .readFileSync(path.join(root, "dist/assets", n), "utf8")
            .includes("token-fixture-sessoes"),
      ),
})
const files = [
  "src/modulos/mochila/abas/PlanoEstudoTab.tsx",
  "src/modulos/mochila/abas/PlanoLocalLegado.tsx",
  "package.json",
  "pnpm-lock.yaml",
  ...fs
    .readdirSync(path.join(root, "src/modulos/mochila/sessoes"))
    .map((n) => "src/modulos/mochila/sessoes/" + n),
  ...fs
    .readdirSync(path.join(root, "src/modulos/mochila/planos"))
    .map((n) => "src/modulos/mochila/planos/" + n),
]
const fontesSha256 = Object.fromEntries(
  files.map((n) => [
    n,
    crypto
      .createHash("sha256")
      .update(fs.readFileSync(path.join(root, n)))
      .digest("hex"),
  ]),
)
fs.writeFileSync(
  path.join(out, "entrega.json"),
  JSON.stringify(
    {
      aprovado: verificacoes.every((x) => x.aprovado),
      node: process.version,
      verificacoes,
      fontesSha256,
    },
    null,
    2,
  ),
)
if (verificacoes.some((x) => !x.aprovado)) process.exitCode = 1

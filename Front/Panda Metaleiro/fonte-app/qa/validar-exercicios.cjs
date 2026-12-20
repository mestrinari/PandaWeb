const { spawnSync } = require("node:child_process")
const fs = require("node:fs")
const path = require("node:path")
const crypto = require("node:crypto")
const root = path.resolve(__dirname, "..")
const out = path.join(root, "evidencias/exercicios-etapa4")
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
      "testes/exercicios-conta.test.tsx",
      "testes/anotacoes-pessoais.test.tsx",
      "--reporter=json",
      "--outputFile=evidencias/exercicios-etapa4/unitarios.json",
    ],
  ],
  ["browser", ["qa/exercicios-etapa4.cjs"]],
  ["regressao-browser-anotacoes", ["qa/anotacoes-etapa3.cjs"]],
]) {
  const r = spawnSync(process.execPath, args, { cwd: root, encoding: "utf8" })
  fs.writeFileSync(path.join(out, nome + ".log"), r.stdout + r.stderr)
  verificacoes.push({ nome, aprovado: r.status === 0 })
  console.log(nome + ": " + (r.status === 0 ? "aprovado" : "falhou"))
  if (r.status !== 0) break
}
verificacoes.push({
  nome: "Producao sem pagina ou credencial de fixture",
  aprovado:
    !fs.existsSync(path.join(root, "dist/qa/exercicios.html")) &&
    fs
      .readdirSync(path.join(root, "dist/assets"))
      .filter((n) => n.endsWith(".js"))
      .every(
        (n) =>
          !fs
            .readFileSync(path.join(root, "dist/assets", n), "utf8")
            .includes("token-fixture-exercicios"),
      ),
})
const arquivos = [
  "src/modulos/mochila/abas/ExerciciosTab.tsx",
  "src/modulos/mochila/abas/ExerciciosLocaisLegados.tsx",
  "src/modulos/mochila/abas/MetronomoMochila.tsx",
  "src/modulos/mochila/Mochila.tsx",
  "package.json",
  "pnpm-lock.yaml",
  ...fs
    .readdirSync(path.join(root, "src/modulos/mochila/exercicios"))
    .map((n) => "src/modulos/mochila/exercicios/" + n),
]
const fontesSha256 = Object.fromEntries(
  arquivos.map((n) => [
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

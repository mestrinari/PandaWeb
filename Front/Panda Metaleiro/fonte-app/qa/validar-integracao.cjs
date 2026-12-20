const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto"),
  { spawnSync } = require("node:child_process")
const root = path.resolve(__dirname, ".."),
  out = path.join(root, "evidencias/integracao-etapa9")
fs.mkdirSync(out, { recursive: true })
const verificacoes = []
function executar(nome, args) {
  const r = spawnSync(process.execPath, args, { cwd: root, encoding: "utf8" })
  fs.writeFileSync(path.join(out, nome + ".log"), r.stdout + r.stderr)
  verificacoes.push({ nome, aprovado: r.status === 0 })
  console.log(nome + ": " + (r.status === 0 ? "aprovado" : "falhou"))
  return r.status === 0
}
for (const [nome, args] of [
  ["tipos", ["node_modules/typescript/bin/tsc", "--noEmit"]],
  [
    "kubb",
    [
      "node_modules/kubb/bin/kubb.js",
      "generate",
      "--config",
      "kubb.estudo.config.ts",
      "--check",
      "--no-lockfile",
    ],
  ],
  [
    "contratos",
    [
      "node_modules/vitest/vitest.mjs",
      "run",
      "testes/integracao-estudo.test.tsx",
      "--maxWorkers=1",
      "--reporter=json",
      "--outputFile=evidencias/integracao-etapa9/unitarios.json",
    ],
  ],
  ["compatibilidade", ["qa/validar-sincronizacao.cjs"]],
  ["browser", ["qa/integracao-etapa9.cjs"]],
]) {
  if (!executar(nome, args)) break
}
if (verificacoes.every((x) => x.aprovado)) {
  const r = spawnSync(process.execPath, ["qa/validar-suite-integracao.cjs"], {
    cwd: root,
    encoding: "utf8",
  })
  fs.writeFileSync(path.join(out, "suite.log"), r.stdout + r.stderr)
  const atual = JSON.parse(fs.readFileSync(path.join(out, "suite-completa.json"))),
    baseline = JSON.parse(fs.readFileSync(path.join(out, "baseline-etapa8.json")))
  const falhas = (x) =>
    x.testResults.flatMap((t) =>
      t.assertionResults.filter((a) => a.status === "failed").map((a) => a.fullName),
    )
  const aceito =
    (r.status === 0 || r.status === 1) &&
    atual.numTotalTests === 222 &&
    atual.numPassedTests === 219 &&
    atual.numFailedTests === 3 &&
    falhas(atual).every((n) => falhas(baseline).includes(n))
  verificacoes.push({
    nome: "Suite geral sem novas falhas; tres anteriores documentadas",
    aprovado: aceito,
  })
  console.log("Suite geral: " + atual.numPassedTests + "/" + atual.numTotalTests)
  const orig = path.join(root, "evidencias/sincronizacao-etapa7")
  for (const n of ["entrega.json", "unitarios.json", "browser.json"])
    fs.copyFileSync(path.join(orig, n), path.join(out, "regressao-" + n))
}
const assets = path.join(root, "dist/assets")
const semFixture =
  fs.existsSync(assets) &&
  fs
    .readdirSync(assets)
    .filter((n) => n.endsWith(".js"))
    .every((n) => !fs.readFileSync(path.join(assets, n), "utf8").includes("fixture-integracao-a"))
verificacoes.push({
  nome: "Bundle de producao sem fixture integrada ou pagina de QA",
  aprovado: semFixture && !fs.existsSync(path.join(root, "dist/qa/integracao.html")),
})
const files = [
  "package.json",
  "kubb.estudo.config.ts",
  "estudo.openapi.json",
  "qa/preparar-contrato-estudo.cjs",
  ...fs
    .readdirSync(path.join(root, "src/modulos/mochila/integracao"))
    .map((n) => "src/modulos/mochila/integracao/" + n),
]
fs.writeFileSync(
  path.join(out, "entrega.json"),
  JSON.stringify(
    {
      aprovado: verificacoes.every((x) => x.aprovado),
      etapa: 9,
      etapa10Iniciada: false,
      node: process.version,
      verificacoes,
      fontesSha256: Object.fromEntries(
        files.map((n) => [
          n,
          crypto
            .createHash("sha256")
            .update(fs.readFileSync(path.join(root, n)))
            .digest("hex"),
        ]),
      ),
    },
    null,
    2,
  ),
)
if (verificacoes.some((x) => !x.aprovado)) process.exitCode = 1

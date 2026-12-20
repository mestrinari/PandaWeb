const fs = require("node:fs")
const path = require("node:path")
const crypto = require("node:crypto")
const root = path.resolve(__dirname, "..")
const source = path.resolve(
  process.argv[2] ||
    path.join(root, "../../../../../Backend/PandaApi/Validacao/Entrega/openapi.json"),
)
const raw = fs.readFileSync(source)
const spec = JSON.parse(raw.toString("utf8").replace(/^\uFEFF/, ""))
const ops = Object.entries(spec.paths).flatMap(([rota, v]) =>
  Object.entries(v)
    .filter(([, o]) => o.operationId?.startsWith("UE_"))
    .map(([metodo, o]) => ({
      metodo: metodo.toUpperCase(),
      rota,
      client: o.operationId.replaceAll("_", ""),
      operationId: o.operationId,
    })),
)
if (ops.length !== 59 || new Set(ops.map((o) => o.operationId)).size !== 59)
  throw new Error("Contrato de estudo incompleto")
spec.paths = Object.fromEntries(
  Object.entries(spec.paths)
    .map(([p, v]) => [
      p,
      Object.fromEntries(Object.entries(v).filter(([, o]) => o.operationId?.startsWith("UE_"))),
    ])
    .filter(([, v]) => Object.keys(v).length),
)
// Preserva schemas publicados e suas referencias; nao inventa tipos ou endpoints.
fs.writeFileSync(path.join(root, "estudo.openapi.json"), JSON.stringify(spec, null, 2) + "\n")
fs.mkdirSync(path.join(root, "src/modulos/mochila/integracao"), { recursive: true })
fs.writeFileSync(
  path.join(root, "src/modulos/mochila/integracao/rotasGeradas.ts"),
  "// Gerado por qa/preparar-contrato-estudo.cjs; nao editar.\nexport const rotasEstudo = " +
    JSON.stringify(
      ops.map(({ operationId, ...o }) => o),
      null,
      2,
    ) +
    " as const;\n",
)
fs.mkdirSync(path.join(root, "evidencias/integracao-etapa9"), { recursive: true })
fs.writeFileSync(
  path.join(root, "evidencias/integracao-etapa9/origem-openapi.json"),
  JSON.stringify(
    {
      fonte: source,
      sha256: crypto.createHash("sha256").update(raw).digest("hex"),
      sha256Estudo: crypto
        .createHash("sha256")
        .update(fs.readFileSync(path.join(root, "estudo.openapi.json")))
        .digest("hex"),
      operacoes: 59,
    },
    null,
    2,
  ),
)
console.log("Contrato publicado: 59 operacoes de estudo.")

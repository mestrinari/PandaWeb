import react from "@vitejs/plugin-react"
import { createHash } from "node:crypto"
import { readFile, writeFile } from "node:fs/promises"
import { resolve } from "node:path"
import { URL, fileURLToPath } from "node:url"
import { defineConfig, loadEnv } from "vite"
import { validarAmbientePublicacao } from "./cloudflare/build-config.ts"

export default defineConfig(({ mode }) => {
  if (mode === "cloudflare") validarAmbientePublicacao(loadEnv(mode, process.cwd(), "VITE_"))
  return {
  plugins: [
    react(),
    {
      name: "versao-interface-anotacoes",
      async writeBundle(options) {
        const dir = options.dir || "dist"
        for (const pagina of ["anotacoes-offline", "estudos-offline"]) {
          const html = await readFile(resolve(dir, pagina + "/index.html"), "utf8")
          const versao = createHash("sha256").update(html).digest("hex").slice(0, 16)
          const workerPath = resolve(dir, pagina + "/sw.js")
          const worker = await readFile(workerPath, "utf8")
          await writeFile(workerPath, worker.replaceAll("__VERSAO_BUILD__", versao))
        }
      },
    },
  ],
  build: {
    manifest: true,
    rolldownOptions: {
      input: {
        app: fileURLToPath(new URL("./index.html", import.meta.url)),
        estudos: fileURLToPath(new URL("./estudos-offline/index.html", import.meta.url)),
        anotacoes: fileURLToPath(new URL("./anotacoes-offline/index.html", import.meta.url)),
      },
      output: {
        codeSplitting: {
          groups: [
            {
              name: "vendor-faker",
              test: /node_modules[\\/]@faker-js[\\/]faker/,
              maxSize: 400_000,
            },
            {
              name: "vendor-msw",
              test: /node_modules[\\/]msw/,
              maxSize: 400_000,
            },
            {
              name: "vendor-validadores",
              test: /node_modules[\\/](zod|valibot|validonce|ky)/,
            },
            {
              name: "kubb-gerados-base",
              test: /src[\\/]api[\\/]kubb[\\/]/,
              maxSize: 400_000,
            },
            {
              name: "kubb-gerados-extras",
              test: /src[\\/]api[\\/]kubb-(ky|mcp|validonce)[\\/]/,
              maxSize: 400_000,
            },
            {
              name: "vendor-maestro-partitura",
              test: /node_modules[\\/]maestro-partitura/,
            },
          ],
        },
      },
    },
  },
  server: {
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8787",
        changeOrigin: true,
      },
    },
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  }
})

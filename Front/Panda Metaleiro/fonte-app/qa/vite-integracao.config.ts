import { defineConfig,mergeConfig } from "vite";
import base from "../vite.config";
import { fileURLToPath } from "node:url";
export default mergeConfig(base, defineConfig({resolve:{alias:[{find:/.*\/anotacoes\/firebase$/,replacement:fileURLToPath(new URL("./firebase-integracao.ts",import.meta.url))}]}, build:{rolldownOptions:{input:{qaIntegracao:fileURLToPath(new URL("./integracao.html",import.meta.url))}}}}));

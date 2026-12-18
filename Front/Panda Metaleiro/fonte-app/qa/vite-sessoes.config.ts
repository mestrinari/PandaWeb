import { mergeConfig } from "vite";
import base from "../vite.config";
import { fileURLToPath } from "node:url";
export default mergeConfig(base, { build: { rolldownOptions: { input: { qaSessoes: fileURLToPath(new URL("./sessoes.html", import.meta.url)) } } } });

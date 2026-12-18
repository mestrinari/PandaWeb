import { mergeConfig } from "vite";
import base from "../vite.config";
import { fileURLToPath } from "node:url";
export default mergeConfig(base, { build: { rolldownOptions: { input: { qaPlanos: fileURLToPath(new URL("./planos.html", import.meta.url)) } } } });

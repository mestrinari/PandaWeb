import { mergeConfig } from "vite";
import base from "../vite.config";
import { fileURLToPath } from "node:url";
export default mergeConfig(base, { build: { rolldownOptions: { input: { qaExercicios: fileURLToPath(new URL("./exercicios.html", import.meta.url)) } } } });

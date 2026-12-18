import { fileURLToPath } from "node:url"
import { mergeConfig } from "vite"

import base from "../vite.config"

export default mergeConfig(base, {
  build: {
    rolldownOptions: {
      input: { qaExercicios: fileURLToPath(new URL("./exercicios.html", import.meta.url)) },
    },
  },
})

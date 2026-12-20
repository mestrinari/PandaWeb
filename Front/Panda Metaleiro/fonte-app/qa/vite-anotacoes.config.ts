import { fileURLToPath } from "node:url"
import { mergeConfig } from "vite"

import base from "../vite.config"

export default mergeConfig(base, {
  build: {
    rolldownOptions: {
      input: {
        qaAnotacoes: fileURLToPath(new URL("../anotacoes-offline/qa.html", import.meta.url)),
      },
    },
  },
})

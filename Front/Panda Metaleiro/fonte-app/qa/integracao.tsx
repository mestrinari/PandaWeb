import { StrictMode } from "react"

import { QueryClientProvider } from "@tanstack/react-query"
import { setupWorker } from "msw/browser"
import { createRoot } from "react-dom/client"

import { Tema } from "../src/compartilhado/tema"
import Mochila from "../src/modulos/mochila/Mochila"
import { consultasEstudo } from "../src/modulos/mochila/integracao/consultas"
import { fixtureEstudo } from "../testes/fixtures/estudoIntegrado"
import { rotinaGuitarra } from "../testes/fixtures/rotinaGuitarra"
import { sessaoFixture } from "./firebase-integracao"

const fixture = fixtureEstudo()
const worker = setupWorker(...fixture.handlers)
await worker.start({ onUnhandledRequest: "bypass", quiet: true })
;(window as any).qaEstudo = { fixture, rotina: () => rotinaGuitarra(sessaoFixture) }
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={consultasEstudo}>
      <Tema nome="bambu">
        <Mochila onClose={() => {}} />
      </Tema>
    </QueryClientProvider>
  </StrictMode>,
)

// Entrada exclusiva do build de QA. Nao integra os inputs do build de producao.
import { browserLocalPersistence, setPersistence, signInWithCustomToken } from "firebase/auth"

import { obterAuthAnotacoes } from "../src/modulos/mochila/anotacoes/firebase"

for (const [button, uid] of [
  ["a", "qa-a"],
  ["b", "qa-b"],
]) {
  document.getElementById(button)!.addEventListener("click", async () => {
    const auth = obterAuthAnotacoes()
    await setPersistence(auth, browserLocalPersistence)
    await signInWithCustomToken(auth, uid)
    document.getElementById("resultado")!.textContent = uid
  })
}

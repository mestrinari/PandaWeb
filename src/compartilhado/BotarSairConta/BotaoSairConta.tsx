import { LogOut } from "lucide-react"
import { useState } from "react"

import { sairDoAccess } from "../../api/saidaAccess"
import { AUTENTICACAO_ACCESS } from "../publicacaoEquipe"
import "./botaoSairConta.css"

export default function BotaoSairConta() {
  const [saindo, setSaindo] = useState(false)
  if (!AUTENTICACAO_ACCESS) return null

  const sair = async () => {
    if (saindo) return
    setSaindo(true)
    try {
      const { sairAnotacoes } = await import("../../modulos/mochila/anotacoes/firebase")
      await sairAnotacoes()
    } catch {
      sairDoAccess()
    }
  }

  return (
    <button
      type="button"
      className="conta-sair"
      aria-label="Sair do site"
      aria-busy={saindo}
      disabled={saindo}
      onClick={() => { void sair() }}
    >
      <LogOut size={17} aria-hidden="true" />
      {saindo ? "Saindo…" : "Sair"}
    </button>
  )
}

import { useEffect, useState, useSyncExternalStore } from "react"
import { sessaoLogin } from "../../api/sessaoLogin"
import { definirTokenApi } from "../../api/autenticacao"
import { Dialogo } from "../Dialogo"
import FormularioLogin from "./FormularioLogin"
import "../BotarSairConta/botaoSairConta.css"

export default function ContaApi() {
  const conta = useSyncExternalStore(sessaoLogin.observar, sessaoLogin.obterConta, () => null)
  const [aberto, setAberto] = useState(false)
  useEffect(() => sessaoLogin.observar(() => {
    if (sessaoLogin.obterConta()) setAberto(false)
  }), [])
  const sair = () => {
    definirTokenApi("")
    sessaoLogin.sair()
    void import("../../modulos/mochila/sincronizacao/transporte").then(({ definirContaSincronizacao }) => {
      if (!sessaoLogin.obterConta()) definirContaSincronizacao(null)
    }).catch(() => { /* O token já foi removido; sessões anteriores não podem iniciar novas chamadas. */ })
  }
  return <div className="conta-equipe">
    <span role="status">{conta ? `Conectado como ${conta.email}` : "Navegando sem conta"}</span>
    {conta ? <button className="conta-sair" type="button" onClick={sair}>Sair da conta</button>
      : <button className="conta-sair" type="button" onClick={() => setAberto(true)}>Entrar na conta</button>}
    {aberto && !conta && <Dialogo title="Entrar na conta" onClose={() => setAberto(false)}>
      <FormularioLogin aoEntrar={() => setAberto(false)} />
    </Dialogo>}
  </div>
}

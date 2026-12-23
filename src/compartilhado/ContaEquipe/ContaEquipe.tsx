import { consultarSessaoSite, type EstadoSessaoSite, URL_ENTRADA_SITE } from "../../api/sessaoSite"
import BotaoSairConta from "../BotarSairConta/BotaoSairConta"
import { AUTENTICACAO_ACCESS } from "../publicacaoEquipe"
import "./contaEquipe.css"
import ContaApi from "../ContaApi/ContaApi"

export default function ContaEquipe({ estado }: { estado: EstadoSessaoSite }) {
  if (!AUTENTICACAO_ACCESS) return <ContaApi />
  return <div className="conta-equipe">
    <span role="status">{estado === "autenticado" ? "Conta da equipe conectada" :
      estado === "inativo" || estado === "verificando" ? "Verificando sua conta…" :
      estado === "indisponivel" ? "Não foi possível verificar sua conta." : "Navegando sem conta"}</span>
    {estado === "autenticado" ? <BotaoSairConta /> : <>
      {estado === "indisponivel" && <button type="button" className="conta-sair" onClick={() => { void consultarSessaoSite(true).catch(() => {}) }}>Tentar novamente</button>}
      <a className="conta-sair" href={URL_ENTRADA_SITE}>Entrar na conta</a>
    </>}
  </div>
}

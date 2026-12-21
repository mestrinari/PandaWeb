import { useState, useSyncExternalStore } from "react"
import { PUBLICACAO_EQUIPE } from "../../../compartilhado/publicacaoEquipe"
import { estadoSessaoAccess, observarEstadoAccess } from "../../../api/sessaoAccess"
import { entrarAnotacoes } from "../anotacoes/firebase"
import { estadoSessaoSite, observarSessaoSite, URL_ENTRADA_SITE } from "../../../api/sessaoSite"

export default function EntradaConta({ descricao }: { descricao: string }) {
  const estado = useSyncExternalStore(observarEstadoAccess, estadoSessaoAccess, estadoSessaoAccess)
  const site = useSyncExternalStore(observarSessaoSite, estadoSessaoSite, estadoSessaoSite)
  const [erro, setErro] = useState("")
  const entrar = () => { setErro(""); void entrarAnotacoes().catch(() => setErro("Não foi possível conectar sua conta. Tente novamente.")) }
  if (PUBLICACAO_EQUIPE && site !== "autenticado") return <div>
    <p>{descricao} Você pode continuar usando as ferramentas sem entrar.</p>
    <a className="mochila-btn" href={URL_ENTRADA_SITE}>Entrar na conta</a>
  </div>
  if (PUBLICACAO_EQUIPE) return (
    <div>
      <p role="status">{estado === "indisponivel"
        ? "Seu acesso ao site já foi confirmado. O serviço de estudos está indisponível; seus rascunhos permanecem neste dispositivo."
        : "Conectando sua conta ao serviço de estudos…"}</p>
      <button type="button" className="mochila-btn" onClick={entrar} disabled={estado === "conectando" || estado === "saindo"}>Tentar conectar novamente</button>
      {erro && <p role="alert">{erro}</p>}
    </div>
  )
  return <div><p>{descricao}</p><button type="button" className="mochila-btn" onClick={entrar}>Entrar com Google</button>{erro && <p role="alert">{erro}</p>}</div>
}

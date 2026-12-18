import { useEffect, useState } from "react"

import PainelMochila from "../PainelMochila"
import AnotacoesPessoais from "../anotacoes/AnotacoesPessoais"
import { type SessaoAnotacoes, particaoSessao } from "../anotacoes/contratos"
import {
  entrarAnotacoes,
  firebaseConfigurado,
  observarLoginAnotacoes,
  sairAnotacoes,
} from "../anotacoes/firebase"
import AnotacaoLocalLegada from "./AnotacaoLocalLegada"

export default function AnotacaoTab() {
  const [sessao, setSessao] = useState<SessaoAnotacoes | null>(null)
  const [pronto, setPronto] = useState(false)
  const [erro, setErro] = useState("")
  useEffect(() => {
    if (!firebaseConfigurado) return
    return observarLoginAnotacoes((s) => {
      setSessao(s)
      setPronto(true)
    })
  }, [])
  if (!firebaseConfigurado) return <AnotacaoLocalLegada />
  return (
    <PainelMochila
      title="Anotações"
      detail="Ideias e rascunhos pessoais, salvos no dispositivo e sincronizados com sua conta."
      icon="file"
    >
      {!pronto ? (
        <p role="status">Recuperando sua sessão…</p>
      ) : sessao ? (
        <AnotacoesPessoais
          key={particaoSessao(sessao)}
          sessao={sessao}
          sair={sairAnotacoes}
        />
      ) : (
        <>
          <p>
            Entre para acessar suas anotações pessoais neste dispositivo e em outros navegadores.
          </p>
          <button
            type="button"
            className="mochila-btn"
            onClick={() => {
              setErro("")
              void entrarAnotacoes().catch(() =>
                setErro(
                  "Não foi possível entrar com Google. Verifique a conexão e tente novamente.",
                ),
              )
            }}
          >
            Entrar com Google
          </button>
          {erro && <p role="alert">{erro}</p>}
        </>
      )}
    </PainelMochila>
  )
}

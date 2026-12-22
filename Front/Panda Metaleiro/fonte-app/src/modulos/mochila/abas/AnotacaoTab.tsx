import EntradaConta from "../integracao/EntradaConta"
import { useEffect, useState } from "react"

import PainelMochila from "../PainelMochila"
import AnotacoesPessoais from "../anotacoes/AnotacoesPessoais"
import { type SessaoAnotacoes, particaoSessao } from "../anotacoes/contratos"
import {
  firebaseConfigurado,
  observarLoginAnotacoes,
  sairAnotacoes,
} from "../anotacoes/firebase"
import AnotacaoLocalLegada from "./AnotacaoLocalLegada"

export default function AnotacaoTab() {
  const [sessao, setSessao] = useState<SessaoAnotacoes | null>(null)
  const [pronto, setPronto] = useState(false)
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
        <EntradaConta descricao="Entre para acessar suas anotações pessoais neste dispositivo e em outros navegadores." />
      )}
    </PainelMochila>
  )
}

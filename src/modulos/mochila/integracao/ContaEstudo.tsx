import EntradaConta from "./EntradaConta"
import { useEffect, useState } from "react"

import PainelMochila from "../PainelMochila"
import { type SessaoAnotacoes, particaoSessao } from "../anotacoes/contratos"
import {
  firebaseConfigurado,
  observarLoginAnotacoes,
  sairAnotacoes,
} from "../anotacoes/firebase"
import ExecucoesEstudo from "../sessoes/ExecucoesEstudo"
import PerfilEstudo from "./PerfilEstudo"

export default function ContaEstudo({
  modo = "perfil",
}: {
  modo?: "perfil" | "pratica" | "historico"
}) {
  const [sessao, setSessao] = useState<SessaoAnotacoes | null>(null)
  const [pronto, setPronto] = useState(false)
  const [aviso, setAviso] = useState("")
  useEffect(() => {
    if (!firebaseConfigurado) return
    return observarLoginAnotacoes((s) => {
      setSessao(s)
      setPronto(true)
    })
  }, [])

  const titulo =
    modo === "perfil" ? "Conta" : modo === "pratica" ? "Prática diária" : "Histórico"
  const detalhe =
    modo === "perfil"
      ? "Perfil pessoal e sincronização da conta."
      : modo === "pratica"
        ? "Calendário e checklist de execuções."
        : "Execuções anteriores registradas."

  return (
    <PainelMochila
      title={titulo}
      detail={detalhe}
      icon={modo === "perfil" ? "file" : "list"}
    >
      {!firebaseConfigurado ? (
        <p>Configure o acesso da conta neste ambiente para usar os estudos pessoais.</p>
      ) : !pronto ? (
        <p role="status">Recuperando sessão…</p>
      ) : (
        <section
          aria-label={
            modo === "perfil"
              ? "Conta de estudo"
              : modo === "pratica"
                ? "Prática diária"
                : "Histórico pessoal"
          }
        >
          {!sessao ? (
            <EntradaConta descricao="Entre para acessar seus estudos pessoais." />
          ) : (
            <>
              <button
                type="button"
                className="mochila-btn"
                onClick={() =>
                  void sairAnotacoes().catch(() => setAviso("Não foi possível sair da conta."))
                }
              >
                Sair da conta
              </button>
              {modo === "perfil" ? (
                <PerfilEstudo
                  key={particaoSessao(sessao)}
                  sessao={sessao}
                />
              ) : (
                <ExecucoesEstudo
                  key={particaoSessao(sessao) + modo}
                  sessao={sessao}
                  plano={null}
                  somenteHistorico={modo === "historico"}
                />
              )}
            </>
          )}
          {aviso && <p role="alert">{aviso}</p>}
        </section>
      )}
    </PainelMochila>
  )
}

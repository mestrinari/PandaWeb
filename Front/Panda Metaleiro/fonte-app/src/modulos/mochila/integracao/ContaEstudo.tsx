import { useEffect, useState } from "react"

import { type SessaoAnotacoes, particaoSessao } from "../anotacoes/contratos"
import {
  entrarAnotacoes,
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
  if (!firebaseConfigurado)
    return <p>Configure o acesso da conta neste ambiente para usar os estudos pessoais.</p>
  if (!pronto) return <p role="status">Recuperando sessão…</p>
  return (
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
        <>
          <p>Entre para acessar seus estudos pessoais.</p>
          <button
            type="button"
            onClick={() =>
              void entrarAnotacoes().catch(() => setAviso("Não foi possível entrar com Google."))
            }
          >
            Entrar com Google
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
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
  )
}

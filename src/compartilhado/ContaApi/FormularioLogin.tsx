import { useEffect, useId, useRef, useState } from "react"
import { definirTokenApi } from "../../api/autenticacao"
import { ErroLoginApi } from "../../api/login/sessao"
import { sessaoLogin } from "../../api/sessaoLogin"
import "./contaApi.css"

export default function FormularioLogin({ aoEntrar }: { aoEntrar?: () => void }) {
  const id = useId()
  const [email, setEmail] = useState("")
  const [senha, setSenha] = useState("")
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState("")
  const tentativa = useRef<AbortController | null>(null)
  useEffect(() => () => tentativa.current?.abort(), [])

  return <form className="login-conta" aria-label="Login com e-mail e senha" onSubmit={async (event) => {
    event.preventDefault()
    if (ocupado) return
    const abort = new AbortController()
    tentativa.current = abort
    setOcupado(true)
    setErro("")
    definirTokenApi("")
    try {
      await sessaoLogin.entrar(email, senha, abort.signal)
      if (!abort.signal.aborted) aoEntrar?.()
    } catch (error) {
      if (!abort.signal.aborted) setErro(error instanceof ErroLoginApi ? error.message : "Não foi possível entrar. Tente novamente.")
    } finally {
      if (!abort.signal.aborted) { setSenha(""); setOcupado(false) }
    }
  }}>
    <fieldset disabled={ocupado}>
      <legend>Entrar na conta</legend>
      <label htmlFor={id + "-email"}>E-mail</label>
      <input id={id + "-email"} name="email" type="email" autoComplete="username" required maxLength={320}
        value={email} onChange={(event) => setEmail(event.target.value)} />
      <label htmlFor={id + "-senha"}>Senha</label>
      <input id={id + "-senha"} name="senha" type="password" autoComplete="current-password" required maxLength={4096}
        value={senha} onChange={(event) => setSenha(event.target.value)} />
      <button className="conta-sair" type="submit" aria-busy={ocupado}>{ocupado ? "Entrando…" : "Entrar"}</button>
    </fieldset>
    {erro && <p role="alert">{erro}</p>}
    <p className="login-conta-ajuda">Use o e-mail e a senha cadastrados na sua conta. Você pode continuar navegando sem entrar.</p>
  </form>
}

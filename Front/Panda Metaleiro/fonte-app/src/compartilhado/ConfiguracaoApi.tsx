import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { definirTokenApi } from "../api/autenticacao"
import { normalizarBaseUrlMaestro } from "../api/maestro/cliente"
import { useMaestroConfigStore } from "../api/maestro/useMaestroSessao"
import { PUBLICACAO_EQUIPE } from "./publicacaoEquipe"

export default function ConfiguracaoApi() {
  return PUBLICACAO_EQUIPE ? null : <ConfiguracaoApiLocal />
}

function ConfiguracaoApiLocal() {
  const baseURL = useMaestroConfigStore((s) => s.baseURL)
  const setBaseURL = useMaestroConfigStore((s) => s.setBaseURL)
  const [uri, setUri] = useState(baseURL)
  const [token, setToken] = useState("")
  const [aviso, setAviso] = useState("")
  const consultas = useQueryClient()
  return (
    <form aria-label="Configura??o da API" className="flex flex-wrap items-end gap-3 border-b bg-white p-3 text-black" onSubmit={(e) => {
      e.preventDefault()
      try {
        const normalizada = normalizarBaseUrlMaestro(uri)
        const url = new URL(normalizada)
        if (!["http:", "https:"].includes(url.protocol) || url.search || url.hash || url.username || url.password) throw new Error()
        definirTokenApi(token)
        setBaseURL(normalizada)
        setUri(normalizada)
        window.dispatchEvent(new Event("maestro-api-config"))
        void consultas.invalidateQueries()
        setAviso("Configura??o aplicada.")
      } catch {
        setAviso("Informe uma URI HTTP ou HTTPS v?lida, sem credenciais, consulta ou fragmento.")
      }
    }}>
      <label className="flex flex-col gap-1">URI da API
        <input className="rounded border px-2 py-1" type="url" required value={uri} onChange={(e) => setUri(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1">Token Bearer (opcional)
        <input className="rounded border px-2 py-1" type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Usar token do login Google" />
      </label>
      <button className="rounded border px-3 py-1" type="submit">Aplicar</button>
      <span role="status">{aviso}</span>
    </form>
  )
}

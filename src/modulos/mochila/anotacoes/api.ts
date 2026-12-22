import { consultarEstudo, invalidarEstudo } from "../integracao/consultas"
import { httpEstudoGerado } from "../integracao/httpGerado"
import { type Anotacao, type Comando, type SessaoAnotacoes, anotacaoSchema } from "./contratos"

export class ErroAnotacao extends Error {
  public status: number
  public retryDepois: number

  constructor(status: number, retryDepois = 0) {
    super(
      status === 412
        ? "Conflito: outra edição foi salva. Compare as versões."
        : status === 403
          ? "Acesso bloqueado; o rascunho continua neste dispositivo."
          : status === 401
            ? "Entre novamente para sincronizar."
            : status === 404
              ? "A anotação foi excluída ou está indisponível."
              : "Não foi possível sincronizar; rascunho preservado.",
    )
    this.status = status
    this.retryDepois = retryDepois
  }
}
export function criarApiAnotacoes(sessao: SessaoAnotacoes, signal: AbortSignal) {
  async function request(path: string, init: RequestInit = {}, renovar = false): Promise<Response> {
    signal.throwIfAborted()
    const token = await sessao.obterToken(renovar)
    signal.throwIfAborted()
    const headers = new Headers(init.headers)
    headers.set("Authorization", `Bearer ${token}`)
    const executar = () =>
      httpEstudoGerado(sessao.ambiente, path.slice(1), {
        ...init,
        headers,
        signal,
        cache: "no-store",
      })
    const r =
      !init.method || init.method === "GET"
        ? await consultarEstudo(sessao, signal, path.slice(1), executar)
        : await executar()
    if (r.status === 401 && !renovar) return request(path, init, true)
    if (!r.ok) {
      const retry = r.headers.get("Retry-After")
      const ms =
        retry && /^\d+$/.test(retry)
          ? Number(retry) * 1000
          : retry
            ? Date.parse(retry) - Date.now()
            : 0
      throw new ErroAnotacao(r.status, Date.now() + Math.max(0, Number.isFinite(ms) ? ms : 0))
    }
    if (init.method && init.method !== "GET") await invalidarEstudo(sessao, "anotacoes")
    return r
  }
  return {
    async provisionar() {
      await request("/usuarios/me/provisionar", { method: "POST" })
    },
    async listar(
      pagina = 1,
      estado = "ativas",
    ): Promise<{
      itens: Omit<Anotacao, "texto" | "criadoEm">[]
      total: number
      pagina: number
      tamanho: number
    }> {
      return (await request(`/anotacoes?pagina=${pagina}&estado=${estado}`)).json()
    },
    async obter(id: string): Promise<Anotacao> {
      return anotacaoSchema.parse(await (await request(`/anotacoes/${id}`)).json())
    },
    async enviar(id: string, c: Comando) {
      const headers: Record<string, string> = { "Idempotency-Key": c.chave }
      if (c.versao) headers["If-Match"] = `"${c.versao}"`
      let body: string | undefined
      if (c.metodo === "POST")
        body = JSON.stringify({ publicId: id, titulo: c.titulo, texto: c.texto })
      if (c.metodo === "PATCH") body = JSON.stringify({ titulo: c.titulo, texto: c.texto })
      if (c.metodo === "PUT") body = JSON.stringify({ arquivado: c.arquivado })
      if (body) headers["Content-Type"] = "application/json"
      await request(
        `/anotacoes${c.metodo === "POST" ? "" : "/" + id}${c.metodo === "PUT" ? "/arquivamento" : ""}`,
        { method: c.metodo, headers, body },
      )
    },
  }
}

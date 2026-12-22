import { ErroAnotacao, criarApiAnotacoes } from "./api"
import { type BancoAnotacoes, ConflitoLocalAnotacao, criarBancoAnotacoes } from "./banco"
import {
  type Anotacao,
  type Comando,
  type Rascunho,
  type SessaoAnotacoes,
  chaveRascunho,
  particaoSessao,
} from "./contratos"

export class EditorAnotacoes {
  private abort = new AbortController()
  private vivo = true
  private filas = new Map<string, Promise<unknown>>()
  private enviando = new Map<string, Promise<void>>()
  private bloqueados = new Set<string>()
  readonly particao: string
  readonly sessao: SessaoAnotacoes
  private avisar: () => void
  readonly banco: BancoAnotacoes
  api: ReturnType<typeof criarApiAnotacoes>
  itens: Rascunho[] = []
  status = "Carregando anotações…"
  constructor(
    sessao: SessaoAnotacoes,
    avisar: () => void,
    banco: BancoAnotacoes = criarBancoAnotacoes(),
  ) {
    this.sessao = sessao
    this.avisar = avisar
    this.banco = banco
    this.particao = particaoSessao(sessao)
    this.api = criarApiAnotacoes(sessao, this.abort.signal)
  }
  private publicar(r: Rascunho) {
    if (!this.vivo) return
    this.itens = [...this.itens.filter((x) => x.publicId !== r.publicId), r]
    this.avisar()
  }
  private async fila(id: string, action: () => Promise<Rascunho>): Promise<Rascunho> {
    const next = (this.filas.get(id) ?? Promise.resolve())
      .catch(() => {})
      .then(async () => {
        const result = await action()
        this.publicar(result)
        return result
      })
    this.filas.set(id, next)
    return next
  }
  async carregar() {
    if (!this.vivo) {
      this.vivo = true
      this.abort = new AbortController()
      this.api = criarApiAnotacoes(this.sessao, this.abort.signal)
    }
    const signal = this.abort.signal
    const itens = await this.banco.listar(this.particao)
    if (!signal.aborted && this.vivo) {
      this.itens = itens
      this.status = "Salvo no dispositivo"
      this.avisar()
    }
  }
  async criar(titulo: string | null = null, texto = "") {
    const id = crypto.randomUUID()
    const r = await this.banco.alterar(this.particao, id, () => ({
      chave: chaveRascunho(this.particao, id),
      particao: this.particao,
      publicId: id,
      titulo,
      texto,
      versao: null,
      arquivadoEm: null,
      revisao: 1,
      alterado: true,
      excluido: false,
      pendente: null,
      conflito: null,
      erro: null,
    }))
    this.publicar(r)
    return id
  }
  async abrir(id: string) {
    const local = this.itens.find((r) => r.publicId === id)
    if (local?.alterado || local?.pendente || local?.conflito || local?.erro) return
    try {
      const server = await this.api.obter(id)
      this.abort.signal.throwIfAborted()
      const saved = await this.fila(id, () =>
        this.banco.alterar(this.particao, id, (old) =>
          old?.alterado || old?.pendente
            ? old
            : { ...this.doServidor(server), revisao: (old?.revisao ?? 0) + 1 },
        ),
      )
      this.publicar(saved)
    } catch (e) {
      if (!local) throw e
    }
  }
  private doServidor(a: Anotacao): Rascunho {
    return {
      chave: chaveRascunho(this.particao, a.publicId),
      particao: this.particao,
      publicId: a.publicId,
      titulo: a.titulo,
      texto: a.texto,
      versao: a.versao,
      arquivadoEm: a.arquivadoEm,
      revisao: 1,
      alterado: false,
      excluido: false,
      pendente: null,
      conflito: null,
      erro: null,
    }
  }
  async editar(id: string, titulo: string | null, texto: string, revisao: number) {
    return this.fila(id, async () => {
      const salvo = await this.banco.alterar(this.particao, id, (old) => {
        if (!old || old.excluido) throw new Error("Anotação indisponível.")
        if (old.revisao !== revisao) throw new ConflitoLocalAnotacao()
        return {
          ...old,
          titulo,
          texto,
          revisao: old.revisao + 1,
          alterado: true,
          erro: old.conflito ? old.erro : null,
        }
      })
      this.publicar(salvo)
      return salvo
    }).catch((error) => {
      if (error instanceof ConflitoLocalAnotacao) this.bloqueados.add(id)
      throw error
    })
  }
  sincronizar(id: string): Promise<void> {
    if (this.enviando.has(id)) return this.enviando.get(id)!
    const run = this.executar(id).finally(() => this.enviando.delete(id))
    this.enviando.set(id, run)
    return run
  }
  private async executar(id: string) {
    await this.filas.get(id)?.catch(() => {})
    if (!this.vivo || this.bloqueados.has(id)) return
    let r = this.itens.find((x) => x.publicId === id)
    if (!r || r.conflito || r.erro || (!r.alterado && !r.pendente)) return
    try {
      if (!r.pendente) {
        const c: Comando = {
          chave: crypto.randomUUID(),
          metodo: r.versao ? "PATCH" : "POST",
          titulo: r.titulo,
          texto: r.texto,
          versao: r.versao,
          arquivado: Boolean(r.arquivadoEm),
        }
        r = await this.fila(id, () =>
          this.banco.alterar(this.particao, id, (old) => {
            if (!old) throw new Error("Rascunho ausente.")
            return old.pendente ? old : { ...old, pendente: c }
          }),
        )
        this.publicar(r)
      }
      const c = r.pendente!
      if ((r.proximaTentativa || 0) > Date.now() || (r.tentativas || 0) >= 5) return
      await this.api.enviar(id, c)
      this.abort.signal.throwIfAborted()
      if (c.metodo === "DELETE") {
        this.publicar(
          await this.banco.alterar(this.particao, id, (old) => ({
            ...old!,
            excluido: true,
            pendente: null,
            alterado: false,
          })),
        )
        return
      }
      const server = await this.api.obter(id)
      this.abort.signal.throwIfAborted()
      const salvo = await this.fila(id, () =>
        this.banco.alterar(this.particao, id, (old) => {
          if (!old || old.pendente?.chave !== c.chave) throw new ConflitoLocalAnotacao()
          const coincide =
            server.titulo === c.titulo &&
            server.texto === c.texto &&
            Boolean(server.arquivadoEm) === c.arquivado
          if (!coincide)
            return {
              ...old,
              pendente: null,
              conflito: server,
              erro: "Outra edição chegou ao servidor. Compare as versões.",
              revisao: old.revisao + 1,
            }
          const novoTexto = old.titulo !== c.titulo || old.texto !== c.texto
          return {
            ...old,
            versao: server.versao,
            arquivadoEm: server.arquivadoEm,
            pendente: null,
            alterado: novoTexto,
            erro: null,
            tentativas: 0,
            proximaTentativa: 0,
            retryObrigatorioAte: 0,
            revisao: old.revisao + 1,
          }
        }),
      )
      this.status = salvo.alterado ? "Salvo no dispositivo" : "Sincronizado"
      this.publicar(salvo)
    } catch (error) {
      if (!this.vivo) return
      let conflito: Anotacao | null = null
      if (error instanceof ErroAnotacao && error.status === 412) {
        try {
          conflito = await this.api.obter(id)
        } catch {
          /* manter rascunho */
        }
      }
      const permanente =
        error instanceof ErroAnotacao &&
        [400, 401, 403, 404, 409, 412, 422, 428].includes(error.status)
      const salvo = await this.fila(id, () =>
        this.banco.alterar(this.particao, id, (old) => ({
          ...old!,
          conflito,
          erro: permanente ? error.message : "Salvo no dispositivo · aguardando conexão",
          tentativas: (old?.tentativas || 0) + 1,
          retryObrigatorioAte: error instanceof ErroAnotacao ? error.retryDepois : 0,
          proximaTentativa: Math.max(
            error instanceof ErroAnotacao ? error.retryDepois : 0,
            Date.now() +
              Math.min(60000, 1000 * 2 ** Math.min(old?.tentativas || 0, 6)) *
                (0.75 + Math.random() * 0.5),
          ),
        })),
      )
      this.status = permanente
        ? (error as Error).message
        : "Salvo no dispositivo · aguardando conexão"
      this.publicar(salvo)
    }
  }
  async tentarNovamente(id: string, automatico = false) {
    const r = this.itens.find((x) => x.publicId === id)
    if ((r?.retryObrigatorioAte || 0) > Date.now()) return
    this.publicar(
      await this.banco.alterar(this.particao, id, (old) => ({
        ...old!,
        erro: null,
        tentativas: automatico ? old?.tentativas : 0,
        proximaTentativa: automatico ? old?.proximaTentativa : 0,
      })),
    )
    await this.sincronizar(id)
  }
  async resolver(id: string, usarServidor: boolean) {
    const server = await this.api.obter(id)
    const salvo = await this.fila(id, () =>
      this.banco.alterar(this.particao, id, (old) =>
        usarServidor
          ? { ...this.doServidor(server), revisao: old!.revisao + 1 }
          : {
              ...old!,
              versao: server.versao,
              conflito: null,
              erro: null,
              pendente: null,
              alterado: true,
              tentativas: 0,
              proximaTentativa: 0,
              retryObrigatorioAte: 0,
              revisao: old!.revisao + 1,
            },
      ),
    )
    this.publicar(salvo)
  }
  async definirEstado(id: string, acao: "arquivar" | "excluir", arquivado = false) {
    await this.filas.get(id)?.catch(() => {})
    const r = this.itens.find((x) => x.publicId === id)
    if (!r?.versao || r.alterado || r.pendente || r.erro)
      throw new Error("Sincronize ou resolva o rascunho antes desta ação.")
    const c: Comando = {
      chave: crypto.randomUUID(),
      metodo: acao === "excluir" ? "DELETE" : "PUT",
      titulo: r.titulo,
      texto: r.texto,
      versao: r.versao,
      arquivado,
    }
    this.publicar(await this.banco.alterar(this.particao, id, (old) => ({ ...old!, pendente: c })))
    await this.sincronizar(id)
  }
  encerrar() {
    this.vivo = false
    this.abort.abort()
    this.itens = []
    queueMicrotask(() => {
      if (!this.vivo) void this.banco.fechar()
    })
  }
}

import { type SessaoAnotacoes, particaoSessao } from "../anotacoes/contratos"

export type EnvioDuravel = {
  metodo: "POST" | "PATCH" | "PUT" | "DELETE"
  rota: string
  corpo?: unknown
  versao?: string
  chave: string
  dependeDe?: string
  atividadeOrigem?: string
  baseAtividade?: Record<string, unknown>
}
export type OperacaoLocal = {
  chave: string
  particao: string
  tipo: "operacao"
  id: string
  agregado: string
  envio: EnvioDuravel
  congelado?: EnvioDuravel
  estado: "pendente" | "enviada" | "aguardando" | "conflito" | "autenticacao" | "negada" | "dados"
  tentativas: number
  proxima: number
  retryDepois?: number
  criadaEm: number
  erro?: string
  remoto?: unknown
}
export type RegistroLocal =
  | OperacaoLocal
  | {
      chave: string
      particao: string
      tipo: "cache" | "rascunho" | "confirmacao"
      valor: any
      salvoEm: number
      revisao?: number
    }
const conexoes = new WeakMap<IDBFactory, Promise<IDBDatabase>>()
async function banco() {
  let p = conexoes.get(indexedDB)
  if (!p) {
    p = new Promise((resolve, reject) => {
      const r = indexedDB.open("maestro-estudo-offline-v1", 1)
      r.onupgradeneeded = () => {
        r.result
          .createObjectStore("registros", { keyPath: "chave" })
          .createIndex("particao", "particao")
      }
      r.onsuccess = () => {
        r.result.onversionchange = () => {
          r.result.close()
          conexoes.delete(indexedDB)
        }
        resolve(r.result)
      }
      r.onerror = () => {
        conexoes.delete(indexedDB)
        reject(new Error("Armazenamento local indisponível; nenhuma escrita foi enviada."))
      }
      r.onblocked = () => reject(new Error("Feche outra aba para abrir o armazenamento local."))
    })
    conexoes.set(indexedDB, p)
  }
  return p
}
export const chaveLocal = (p: string, tipo: RegistroLocal["tipo"], id: string) =>
  JSON.stringify([p, tipo, id])
export async function registros(p: string): Promise<RegistroLocal[]> {
  const db = await banco()
  return new Promise((resolve, reject) => {
    const tx = db.transaction("registros")
    const r = tx.objectStore("registros").index("particao").getAll(p)
    tx.oncomplete = () => resolve(r.result)
    tx.onerror = () => reject(new Error("Não foi possível ler os dados locais."))
  })
}
export async function registro(p: string, tipo: RegistroLocal["tipo"], id: string) {
  const db = await banco()
  return new Promise<RegistroLocal | undefined>((resolve, reject) => {
    const tx = db.transaction("registros")
    const r = tx.objectStore("registros").get(chaveLocal(p, tipo, id))
    tx.oncomplete = () => resolve(r.result)
    tx.onerror = () => reject(new Error("Não foi possível ler o registro local."))
  })
}
export async function salvar(...itens: RegistroLocal[]) {
  const db = await banco()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("registros", "readwrite")
    for (const item of itens) tx.objectStore("registros").put(item)
    tx.oncomplete = () => resolve()
    tx.onabort = tx.onerror = () =>
      reject(new Error("Não foi possível salvar no dispositivo; intenção preservada na tela."))
  })
}
export async function guardar(
  p: string,
  tipo: "cache" | "rascunho" | "confirmacao",
  id: string,
  valor: unknown,
) {
  await salvar({ chave: chaveLocal(p, tipo, id), particao: p, tipo, valor, salvoEm: Date.now() })
}
export async function guardarRascunho(p: string, id: string, valor: unknown, revisao: number) {
  const db = await banco()
  return new Promise<number>((resolve, reject) => {
    const tx = db.transaction("registros", "readwrite")
    const store = tx.objectStore("registros")
    const chave = chaveLocal(p, "rascunho", id)
    const r = store.get(chave)
    let conflito = false
    r.onsuccess = () => {
      if ((r.result?.revisao || 0) !== revisao) {
        conflito = true
        tx.abort()
        return
      }
      store.put({
        chave,
        particao: p,
        tipo: "rascunho",
        valor,
        salvoEm: Date.now(),
        revisao: revisao + 1,
      })
    }
    tx.oncomplete = () => resolve(revisao + 1)
    tx.onabort = tx.onerror = () =>
      reject(
        new Error(
          conflito
            ? "Outra aba alterou o rascunho. Seu texto continua na tela; compare antes de restaurar."
            : "Não foi possível persistir o rascunho.",
        ),
      )
  })
}
export async function remover(p: string, tipo: RegistroLocal["tipo"], id: string) {
  const db = await banco()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("registros", "readwrite")
    tx.objectStore("registros").delete(chaveLocal(p, tipo, id))
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(new Error("Não foi possível atualizar o armazenamento local."))
  })
}
export async function confirmar(op: OperacaoLocal, valor: unknown) {
  const db = await banco()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("registros", "readwrite")
    const store = tx.objectStore("registros")
    store.put({
      chave: chaveLocal(op.particao, "confirmacao", op.id),
      particao: op.particao,
      tipo: "confirmacao",
      valor,
      salvoEm: Date.now(),
    })
    store.delete(op.chave)
    tx.oncomplete = () => resolve()
    tx.onerror = () =>
      reject(new Error("Confirmação local não persistida; o reenvio manterá a mesma chave."))
  })
}
export async function limparCache(sessao: SessaoAnotacoes) {
  const p = particaoSessao(sessao)
  const rows = await registros(p)
  const deps = new Set(
    rows
      .flatMap((r) =>
        r.tipo === "operacao"
          ? [r.envio.dependeDe]
          : r.tipo === "rascunho"
            ? [r.valor?.operacao]
            : [],
      )
      .filter(Boolean),
  )
  await Promise.all(
    rows
      .filter(
        (r) =>
          r.tipo === "cache" || (r.tipo === "confirmacao" && !deps.has(JSON.parse(r.chave)[2])),
      )
      .map((r) => remover(p, r.tipo, JSON.parse(r.chave)[2])),
  )
}

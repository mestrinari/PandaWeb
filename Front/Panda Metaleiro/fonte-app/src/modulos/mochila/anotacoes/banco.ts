import { type Rascunho, chaveRascunho, rascunhoSchema } from "./contratos"

export class ConflitoLocalAnotacao extends Error {
  constructor() {
    super("Outra aba alterou este rascunho. Reabra para comparar antes de salvar.")
  }
}
export function criarBancoAnotacoes(nome = "maestro-anotacoes-v1") {
  let conexao: Promise<IDBDatabase> | null = null
  const abrir = () =>
    (conexao ??= new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(nome, 1)
      req.onupgradeneeded = () => {
        const store = req.result.createObjectStore("rascunhos", { keyPath: "chave" })
        store.createIndex("particao", "particao")
      }
      req.onsuccess = () => {
        req.result.onversionchange = () => {
          req.result.close()
          conexao = null
        }
        resolve(req.result)
      }
      req.onerror = () => {
        conexao = null
        reject(new Error("Não foi possível abrir o armazenamento das anotações."))
      }
      req.onblocked = () => reject(new Error("Feche outra aba para atualizar o armazenamento."))
    }))
  return {
    async listar(particao: string): Promise<Rascunho[]> {
      const db = await abrir()
      return new Promise((resolve, reject) => {
        const tx = db.transaction("rascunhos")
        const req = tx.objectStore("rascunhos").index("particao").getAll(particao)
        tx.oncomplete = () => {
          try {
            resolve(req.result.map((value) => rascunhoSchema.parse(value)))
          } catch {
            reject(new Error("Rascunho local incompatível; dados preservados no dispositivo."))
          }
        }
        tx.onerror = () => reject(new Error("Não foi possível ler os rascunhos."))
      })
    },
    async alterar(
      particao: string,
      id: string,
      mudar: (atual: Rascunho | null) => Rascunho,
    ): Promise<Rascunho> {
      const db = await abrir()
      return new Promise((resolve, reject) => {
        const tx = db.transaction("rascunhos", "readwrite")
        const store = tx.objectStore("rascunhos")
        const req = store.get(chaveRascunho(particao, id))
        let salvo: Rascunho
        let erro: unknown
        req.onsuccess = () => {
          try {
            const anterior = req.result ? rascunhoSchema.parse(req.result) : null
            salvo = rascunhoSchema.parse(mudar(anterior))
            if (
              salvo.particao !== particao ||
              salvo.publicId !== id ||
              salvo.chave !== chaveRascunho(particao, id)
            )
              throw new Error("Partição de rascunho divergente.")
            store.put(salvo)
          } catch (e) {
            erro = e
            tx.abort()
          }
        }
        tx.oncomplete = () => resolve(salvo!)
        tx.onabort = tx.onerror = () =>
          reject(erro ?? new Error("Não foi possível salvar no dispositivo."))
      })
    },
    async fechar() {
      ;(await conexao)?.close()
      conexao = null
    },
  }
}
export type BancoAnotacoes = ReturnType<typeof criarBancoAnotacoes>

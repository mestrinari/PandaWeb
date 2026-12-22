import {
  BANCO,
  type Evento,
  HISTORICO,
  REGISTROS,
  type Repositorio,
  VERSAO,
  conflitos,
  tornarRegistro,
  validarRegistro,
} from "./contratos"
import { migrarRegistro } from "./migracoes"

function requisicao<T>(pedido: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    pedido.onsuccess = () => resolve(pedido.result)
    pedido.onerror = () => reject(pedido.error)
  })
}

export function criarRepositorioIndexedDB(
  nome = BANCO,
  fabrica = () => globalThis.indexedDB,
): Repositorio {
  let conexao: Promise<IDBDatabase> | undefined
  let origem: IDBFactory | undefined
  function abrir() {
    const idb = fabrica()
    if (conexao && origem === idb) return conexao
    origem = idb
    conexao = new Promise<IDBDatabase>((resolve, reject) => {
      if (!idb) throw new Error("IndexedDB indisponível.")
      const pedido = idb.open(nome, VERSAO)
      let bloqueado = false
      pedido.onblocked = () => {
        bloqueado = true
        reject(new Error("Feche outras abas para atualizar o armazenamento."))
      }
      pedido.onupgradeneeded = ({ oldVersion }) => {
        const db = pedido.result
        const transacao = pedido.transaction
        if (!transacao) return
        if (bloqueado) {
          transacao.abort()
          return
        }
        if (oldVersion === 0) db.createObjectStore(REGISTROS, { keyPath: "chave" })
        if (!db.objectStoreNames.contains(HISTORICO))
          db.createObjectStore(HISTORICO, { keyPath: "id", autoIncrement: true })
        if (oldVersion !== 1) return
        const cursor = transacao.objectStore(REGISTROS).openCursor()
        cursor.onsuccess = () => {
          const item = cursor.result
          if (!item) return
          try {
            item.update(migrarRegistro(item.value))
            item.continue()
          } catch {
            transacao.abort()
          }
        }
      }
      pedido.onerror = () => reject(pedido.error)
      pedido.onsuccess = () => {
        const db = pedido.result
        if (bloqueado) {
          db.close()
          return
        }
        const fechar = () => {
          db.close()
          conexao = undefined
        }
        db.onversionchange = fechar
        db.onclose = fechar
        resolve(db)
      }
    }).catch((erro) => {
      conexao = undefined
      throw erro
    })
    return conexao
  }

  async function transacionar<T>(
    lojas: string[],
    modo: IDBTransactionMode,
    operar: (tx: IDBTransaction) => Promise<T>,
  ) {
    const tx = (await abrir()).transaction(lojas, modo)
    const fim = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error ?? new Error("A transação foi interrompida."))
    })
    try {
      const [resultado] = await Promise.all([operar(tx), fim])
      return resultado
    } catch (erro) {
      try {
        tx.abort()
      } catch {
        /* A transação já encerrou. */
      }
      throw erro
    }
  }

  return {
    ler: (chave, schema) =>
      transacionar([REGISTROS], "readonly", async (tx) => {
        const valor = await requisicao(tx.objectStore(REGISTROS).get(chave))
        return valor === undefined ? null : validarRegistro(valor, schema)
      }),
    listar: (prefixo, schema) =>
      transacionar([REGISTROS], "readonly", async (tx) => {
        const faixa = IDBKeyRange.bound(prefixo, prefixo + "\uffff")
        const valores = await requisicao(tx.objectStore(REGISTROS).getAll(faixa))
        return valores.map((valor) => validarRegistro(valor, schema))
      }),
    gravar: (chave, schema, dados, revisao, evento) =>
      transacionar(evento ? [REGISTROS, HISTORICO] : [REGISTROS], "readwrite", async (tx) => {
        const loja = tx.objectStore(REGISTROS)
        conflitos(revisao, await requisicao(loja.get(chave)))
        const novo = tornarRegistro(chave, schema, dados, revisao)
        const gravacao = requisicao(loja.put(novo))
        if (evento)
          await Promise.all([
            gravacao,
            requisicao(
              tx.objectStore(HISTORICO).add({ ...evento, chave, instante: novo.atualizadoEm }),
            ),
          ])
        else await gravacao
        return novo
      }),
    historico: () =>
      transacionar([HISTORICO], "readonly", async (tx) =>
        ((await requisicao(tx.objectStore(HISTORICO).getAll())) as Evento[]).reverse(),
      ),
    limparHistorico: () =>
      transacionar([HISTORICO], "readwrite", async (tx) => {
        await requisicao(tx.objectStore(HISTORICO).clear())
      }),
  }
}

export const repositorioLocal = criarRepositorioIndexedDB()

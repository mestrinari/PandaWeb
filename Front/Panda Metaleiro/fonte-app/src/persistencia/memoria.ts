import {
  type Evento,
  type Repositorio,
  conflitos,
  tornarRegistro,
  validarRegistro,
} from "./contratos"

export function criarRepositorioEmMemoria(): Repositorio {
  const registros = new Map<string, unknown>()
  const eventos: Evento[] = []
  return {
    async ler(chave, schema) {
      return registros.has(chave)
        ? validarRegistro(structuredClone(registros.get(chave)), schema)
        : null
    },
    async listar(prefixo, schema) {
      return [...registros]
        .filter(([chave]) => chave.startsWith(prefixo))
        .map(([, valor]) => validarRegistro(structuredClone(valor), schema))
    },
    async gravar(chave, schema, dados, revisao, evento) {
      conflitos(revisao, registros.get(chave))
      const novo = tornarRegistro(chave, schema, dados, revisao)
      registros.set(chave, structuredClone(novo))
      if (evento)
        eventos.unshift({
          ...evento,
          id: (eventos[0]?.id ?? 0) + 1,
          chave,
          instante: novo.atualizadoEm,
        })
      return novo
    },
    async historico() {
      return structuredClone(eventos)
    },
    async limparHistorico() {
      eventos.length = 0
    },
  }
}

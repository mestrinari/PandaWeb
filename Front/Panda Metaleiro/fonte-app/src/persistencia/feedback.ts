import { ConflitoDeRevisao } from "./contratos"

export function mensagemPersistencia(erro: unknown) {
  if (erro instanceof ConflitoDeRevisao)
    return "Outra aba alterou este registro. Recarregue a versão gravada ou salve uma cópia."
  if (erro instanceof DOMException && erro.name === "QuotaExceededError")
    return "Armazenamento cheio. A edição continua nesta sessão."
  return "Não foi possível acessar o armazenamento. A edição continua nesta sessão."
}

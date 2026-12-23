import type { ClientInstance } from "../kubb/.kubb/client"
import { getApiV1Notas } from "../kubb/clients/getApiV1Notas"
import { respostaListaNotasDtoSchema } from "../kubb/zod/respostaListaNotasDtoSchema"

export async function consultarNotasPorCifra(client: ClientInstance, cifra: string, referenciaHz = 440) {
  const resposta = await getApiV1Notas({
    client,
    query: { cifra, ...(referenciaHz !== 440 ? { referenciaHz } : {}) },
  })
  const validada = respostaListaNotasDtoSchema.safeParse(resposta.data)
  if (!validada.success) throw new Error("A API de notas retornou um formato de resposta inesperado.")
  return validada.data
}

import { z } from "zod"

export const modos = ["Chamado", "Tarefa", "Texto"] as const
export type Modo = (typeof modos)[number]
export const MAX_CAMPOS = 12
export const MAX_TEXTO = 4000

const campo = z.object({
  id: z.string().min(1).max(80),
  valor: z.string().max(MAX_TEXTO, "Use até 4.000 caracteres."),
})

export const esquemaRascunho = z
  .discriminatedUnion("modo", [
    z.object({ modo: z.literal("Chamado"), campos: z.array(campo).length(3) }),
    z.object({ modo: z.literal("Tarefa"), campos: z.array(campo).min(2).max(MAX_CAMPOS) }),
    z.object({ modo: z.literal("Texto"), campos: z.array(campo).min(1).max(MAX_CAMPOS) }),
  ])
  .superRefine(({ modo, campos }, ctx) => {
    const ids = new Set<string>()
    const fixos = definicoes[modo].filter((item) => item.obrigatorio || modo === "Chamado")
    for (const [index, item] of campos.entries()) {
      const fixo = fixos[index]
      const extraInicial = definicoes[modo].find((def) => def.id === item.id && !def.obrigatorio)
      if (
        ids.has(item.id) ||
        (fixo ? item.id !== fixo.id : !extraInicial && !item.id.startsWith("extra-"))
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["campos", index, "id"],
          message: "Identificador de campo inválido.",
        })
      }
      ids.add(item.id)
    }
  })

export type Rascunho = z.infer<typeof esquemaRascunho>

const definicoes = {
  Chamado: [
    {
      id: "resumo",
      titulo: "Resumo",
      obrigatorio: true,
      guia: "Descreva o problema em uma frase.",
    },
    { id: "ocorrencia", titulo: "Ocorrência", obrigatorio: true, guia: "Onde e quando aconteceu?" },
    { id: "impacto", titulo: "Impacto", obrigatorio: false, guia: "Quem ou o que foi afetado?" },
  ],
  Tarefa: [
    { id: "objetivo", titulo: "Objetivo", obrigatorio: true, guia: "O que precisa ser feito?" },
    {
      id: "contexto",
      titulo: "Contexto",
      obrigatorio: true,
      guia: "Qual cenário motivou esta tarefa?",
    },
    {
      id: "criterios",
      titulo: "Critérios de conclusão",
      obrigatorio: false,
      guia: "Como saberemos que o riff terminou bem?",
    },
  ],
  Texto: [
    {
      id: "texto",
      titulo: "Texto principal",
      obrigatorio: true,
      guia: "Escreva o conteúdo que quer organizar.",
    },
  ],
}

export function descreverCampo(modo: Modo, id: string, indice: number) {
  return (
    definicoes[modo].find((item) => item.id === id) ?? {
      id,
      titulo: `Novo passo ${indice + 1}`,
      obrigatorio: false,
      guia: "Adicione o conteúdo deste passo.",
    }
  )
}

export function rascunhoInicial(modo: Modo, vazio = false): Rascunho {
  const exemplos = [
    "Monitorar o desempenho da fila de atendimento após a atualização.",
    "Usuário relatou lentidão ao abrir o sistema de chamados pela manhã.",
    "Tempo de resposta estável durante 24 horas e logs coletados em caso de recorrência.",
  ]
  return {
    modo,
    campos: definicoes[modo].map(({ id }, i) => ({
      id,
      valor: modo === "Tarefa" && !vazio ? exemplos[i] : "",
    })),
  }
}

export const esquemaConfirmacao = esquemaRascunho.superRefine((rascunho, ctx) => {
  rascunho.campos.forEach((item, i) => {
    if (descreverCampo(rascunho.modo, item.id, i).obrigatorio && !item.valor.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["campos", i, "valor"],
        message: "Preencha este campo.",
      })
    }
  })
})

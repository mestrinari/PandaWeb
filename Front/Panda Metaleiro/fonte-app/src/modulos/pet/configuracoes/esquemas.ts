import { z } from "zod"

export const esquemaConfiguracoes = z.object({
  modelo: z.enum(["llama3.2:3b", "qwen2.5:7b"]),
  keepAlive: z
    .number()
    .int()
    .min(0, "Informe de 0 a 120 minutos.")
    .max(120, "Informe de 0 a 120 minutos."),
  revisora: z.boolean(),
  automatica: z.boolean(),
  estilo: z.enum(["Fluente", "Conservador"]),
  temperatura: z.number().int().min(0).max(100),
  prompt: z.string().max(2000),
  regraNome: z.string().max(80),
  regraModo: z.enum(["Tarefa", "Chamado", "Texto"]),
  gatilhos: z.string().max(500),
  estrutura: z.string().max(1000),
  formatacao: z.boolean(),
  regras: z.string().max(2000),
  modeloFish: z.enum(["s1", "speech-1.5"]),
  referencia: z.string().max(100),
  pasta: z.string().max(240),
  emocional: z.boolean(),
  normalizar: z.boolean(),
  tags: z.string().max(300),
})
export type Configuracoes = z.infer<typeof esquemaConfiguracoes>
export const configuracoesIniciais: Configuracoes = {
  modelo: "llama3.2:3b",
  keepAlive: 15,
  revisora: true,
  automatica: true,
  estilo: "Fluente",
  temperatura: 30,
  prompt:
    "Revise a transcrição em português brasileiro, preservando o sentido original, termos técnicos e nomes próprios.",
  regraNome: "Criar tarefa",
  regraModo: "Tarefa",
  gatilhos: "criar tarefa | nova tarefa | anotar tarefa",
  estrutura: "Objetivo: {objetivo}\nContexto: {contexto}\nCritérios: {criterios}",
  formatacao: true,
  regras: '"novo parágrafo" => \\n\\n\n"nova linha" => \\n',
  modeloFish: "s1",
  referencia: "panda-voice-br-01",
  pasta: "C:\\PetAI\\Fish\\Audios",
  emocional: true,
  normalizar: true,
  tags: "[happy], [serious], [whisper]",
}

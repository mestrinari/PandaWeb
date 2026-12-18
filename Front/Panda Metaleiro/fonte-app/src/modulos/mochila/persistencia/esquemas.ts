import { z } from "zod";

export const esquemaAnotacaoMochila = z.object({
  titulo: z.string(),
  texto: z.string(),
});

export type AnotacaoMochila = z.infer<typeof esquemaAnotacaoMochila>;

export const ANOTACAO_INICIAL: AnotacaoMochila = {
  titulo: "",
  texto: "",
};

export const esquemaItemPlanoEstudo = z.object({
  id: z.number(),
  name: z.string().min(1),
  done: z.boolean(),
});

export type ItemPlanoEstudo = z.infer<typeof esquemaItemPlanoEstudo>;

export const esquemaPlanoEstudoMochila = z.object({
  itens: z.array(esquemaItemPlanoEstudo),
});

export type PlanoEstudoMochila = z.infer<typeof esquemaPlanoEstudoMochila>;

export const PLANO_ESTUDO_INICIAL: PlanoEstudoMochila = {
  itens: [
    { id: 1, name: "Afinar e aquecer · 5 min", done: false },
    { id: 2, name: "Praticar trocas de acordes · 10 min", done: false },
    { id: 3, name: "Tocar uma música do início ao fim · 10 min", done: false },
  ],
};

export const esquemaTeoriaMochila = z.object({
  root: z.string(),
  scale: z.string(),
  chord: z.string(),
  interval: z.string(),
});

export type TeoriaMochila = z.infer<typeof esquemaTeoriaMochila>;

export const TEORIA_INICIAL: TeoriaMochila = {
  root: "Dó",
  scale: "Maior",
  chord: "Maior",
  interval: "Quinta justa",
};

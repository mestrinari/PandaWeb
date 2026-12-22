import type { Aba } from "../../compartilhado/ui"

export type ItemMochila = Aba & { id: string }
export const abasPadrao: readonly ItemMochila[] = [
  { id: "conta", nome: "Conta", icon: "file", meta: "Perfil pessoal" },
  { id: "pratica", nome: "Prática diária", icon: "list", meta: "Calendário e checklist" },
  { id: "historico", nome: "Histórico", icon: "list", meta: "Execuções anteriores" },
  { id: "treino", nome: "Treino", icon: "tuner", meta: "Afinador e metrônomo" },
  { id: "anotacao", nome: "Anotação", icon: "file", meta: "Rascunho de sessão" },
  { id: "teoria", nome: "Livro de teoria", icon: "notes", meta: "Escalas, acordes e intervalos" },
  { id: "exercicios", nome: "Exercícios", icon: "lab", meta: "Fichas e PDF" },
  { id: "plano", nome: "Plano de estudo", icon: "list", meta: "Checklist de treino" },
]

export const textosPadrao = {
  titulo: "Mochila", subtitulo: "Estudo musical", voltar: "← Voltar à clareira",
  destaque: "◆  Clareira de estudo", tituloHero: "Mochila",
  descricao: "Monte seu plano de estudo e organize seus materiais de estudo.",
  navegacao: "Ferramentas da Mochila", vazio: "Nenhuma ferramenta visível.",
}

type Parte = "cabecalho" | "marca" | "icone" | "titulo" | "subtitulo" | "voltar" |
  "contaEquipe" | "hero" | "destaque" | "tituloHero" | "descricao" | "arte" |
  "navegacao" | "avisos" | "painel"

export interface PreferenciasMochila {
  mostrar?: Partial<Record<Parte, boolean>>
  textos?: Partial<typeof textosPadrao>
  ordem?: readonly string[]
  abas?: Record<string, Partial<Pick<Aba, "nome" | "icon" | "meta">> & { visivel?: boolean }>
}

export function listarAbas(itens: readonly ItemMochila[], prefs: PreferenciasMochila = {}) {
  const mapa = new Map<string, ItemMochila>()
  const nomes = new Set<string>()
  for (const item of itens) {
    if (!item.id.trim() || mapa.has(item.id)) throw new Error("ID de aba vazio ou repetido")
    mapa.set(item.id, item)
  }
  const resultado: ItemMochila[] = []
  for (const id of new Set([...(prefs.ordem ?? []), ...mapa.keys()])) {
    const item = mapa.get(id)
    const ajuste = prefs.abas?.[id]
    if (!item || ajuste?.visivel === false) continue
    const nome = ajuste?.nome?.trim() || item.nome.trim()
    // O componente Abas compartilhado identifica cada botão pelo nome.
    if (!nome || nomes.has(nome)) throw new Error("Nome vazio ou duplicado na Mochila: " + nome)
    nomes.add(nome)
    resultado.push({ ...item, nome, icon: ajuste?.icon ?? item.icon, meta: ajuste?.meta ?? item.meta })
  }
  return resultado
}

export function selecionar(itens: readonly ItemMochila[], id: string) {
  return itens.find(item => item.id === id) ?? itens[0]
}

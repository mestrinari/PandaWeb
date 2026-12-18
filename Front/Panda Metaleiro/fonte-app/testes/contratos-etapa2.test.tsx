import { IDBFactory } from "fake-indexeddb"
import { expect, test } from "vitest"

import { consolidar, emTexto } from "../src/modulos/pet/campo-vivo/consolidar"
import {
  MAX_TEXTO,
  esquemaConfirmacao,
  esquemaRascunho,
  rascunhoInicial,
} from "../src/modulos/pet/campo-vivo/esquemas"
import {
  configuracoesIniciais,
  esquemaConfiguracoes,
} from "../src/modulos/pet/configuracoes/esquemas"
import { esquemaPreset, presetsIniciais } from "../src/modulos/tutor/presets/esquemas"
import { ConflitoDeRevisao, HISTORICO, REGISTROS } from "../src/persistencia/contratos"
import { criarRepositorioIndexedDB } from "../src/persistencia/indexed-db"
import { criarRepositorioEmMemoria } from "../src/persistencia/memoria"

test("preserva acentos, ordem e parágrafos no mesmo snapshot de confirmação", () => {
  const tarefa = rascunhoInicial("Tarefa")
  tarefa.campos[0].valor = "  Revisão\r\n\r\nLinha dois.  "
  tarefa.campos[1].valor = "Contexto A\nContexto B"
  tarefa.campos[2].valor = " "
  expect(emTexto(consolidar(esquemaConfirmacao.parse(tarefa)))).toBe(
    "Objetivo\nRevisão\n\nLinha dois.\n\nContexto\nContexto A\nContexto B",
  )
})

test("permite rascunho vazio e exige valores e chaves corretas para cada modo", () => {
  const chamado = rascunhoInicial("Chamado")
  expect(esquemaRascunho.safeParse(chamado).success).toBe(true)
  expect(esquemaConfirmacao.safeParse(chamado).success).toBe(false)
  chamado.campos.push({ id: "extra-4", valor: "" })
  expect(esquemaRascunho.safeParse(chamado).success).toBe(false)
  const texto = rascunhoInicial("Texto")
  texto.campos.push({ id: "texto", valor: "Repetido" })
  expect(esquemaRascunho.safeParse(texto).success).toBe(false)
  texto.campos = [{ id: "texto", valor: "x".repeat(MAX_TEXTO + 1) }]
  expect(esquemaRascunho.safeParse(texto).success).toBe(false)
})

test("valida os extremos dos parâmetros do Tutor e invalida intervalo invertido", () => {
  const preset = presetsIniciais.refrao
  expect(
    esquemaPreset.safeParse({ ...preset, inicio: 0, fim: 102, velocidade: 25, bpm: 300 }).success,
  ).toBe(true)
  expect(esquemaPreset.safeParse({ ...preset, inicio: 65, fim: 22 }).success).toBe(false)
  expect(esquemaPreset.safeParse({ ...preset, bpm: 29 }).success).toBe(false)
  expect(esquemaPreset.safeParse({ ...preset, nome: "   " }).success).toBe(false)
})

test("exclui credenciais desconhecidas do payload e valida keep_alive", () => {
  const dados = esquemaConfiguracoes.parse({ ...configuracoesIniciais, chaveApi: "valor de teste" })
  expect(dados).not.toHaveProperty("chaveApi")
  expect(esquemaConfiguracoes.safeParse({ ...dados, keepAlive: 121 }).success).toBe(false)
})

function repositorioIsolado() {
  const fabrica = new IDBFactory()
  return { fabrica, repositorio: criarRepositorioIndexedDB("teste", () => fabrica) }
}
const chave = "tutor/preset/refrao"
const inicial = presetsIniciais.refrao
const salvar = { acao: "salvar", nome: inicial.nome } as const

test.each(["memória", "IndexedDB"])(
  "impede sobrescrita de revisão e conserva histórico em %s",
  async (tipo) => {
    const r = tipo === "memória" ? criarRepositorioEmMemoria() : repositorioIsolado().repositorio
    await r.gravar(chave, esquemaPreset, inicial, 0, salvar)
    const resultados = await Promise.allSettled([
      r.gravar(chave, esquemaPreset, { ...inicial, nome: "Primeira aba" }, 1, salvar),
      r.gravar(chave, esquemaPreset, { ...inicial, nome: "Segunda aba" }, 1, salvar),
    ])
    expect(resultados.filter((x) => x.status === "fulfilled")).toHaveLength(1)
    expect(resultados.find((x) => x.status === "rejected")).toMatchObject({
      reason: expect.any(ConflitoDeRevisao),
    })
    expect((await r.ler(chave, esquemaPreset))?.dados?.nome).toBe("Primeira aba")
    expect(await r.historico()).toHaveLength(2)
    await r.gravar(chave, esquemaPreset, null, 2, { ...salvar, acao: "excluir" })
    expect(await r.ler(chave, esquemaPreset)).toMatchObject({ dados: null, revisao: 3 })
    await expect(r.gravar(chave, esquemaPreset, inicial, 0)).rejects.toBeInstanceOf(
      ConflitoDeRevisao,
    )
    await r.limparHistorico()
    expect(await r.historico()).toEqual([])
  },
)

async function criarV1(fabrica: IDBFactory, dados: unknown) {
  await new Promise<void>((resolve, reject) => {
    const pedido = fabrica.open("teste", 1)
    pedido.onupgradeneeded = () => {
      const loja = pedido.result.createObjectStore(REGISTROS, { keyPath: "chave" })
      loja.put({ chave, versao: 1, revisao: 7, atualizadoEm: 123, dados })
    }
    pedido.onerror = () => reject(pedido.error)
    pedido.onsuccess = () => {
      pedido.result.close()
      resolve()
    }
  })
}

test("migra o registro v1 e reabre v2 sem reiniciar a revisão", async () => {
  const { fabrica, repositorio } = repositorioIsolado()
  await criarV1(fabrica, inicial)
  expect(await repositorio.ler(chave, esquemaPreset)).toMatchObject({
    dados: inicial,
    versao: 2,
    revisao: 7,
  })
  expect(
    await criarRepositorioIndexedDB("teste", () => fabrica).ler(chave, esquemaPreset),
  ).toMatchObject({ revisao: 7 })
})

test("desfaz a migração inválida e mantém acesso à versão legada", async () => {
  const { fabrica, repositorio } = repositorioIsolado()
  await criarV1(fabrica, { nome: "inválido" })
  await expect(repositorio.ler(chave, esquemaPreset)).rejects.toBeDefined()
  const versao = await new Promise<number>((resolve, reject) => {
    const pedido = fabrica.open("teste", 1)
    pedido.onerror = () => reject(pedido.error)
    pedido.onsuccess = () => {
      resolve(pedido.result.version)
      pedido.result.close()
    }
  })
  expect(versao).toBe(1)
})

test("reverte a gravação quando o registro de histórico falha na mesma transação", async () => {
  const { fabrica, repositorio } = repositorioIsolado()
  await repositorio.gravar(chave, esquemaPreset, inicial, 0, { ...salvar, id: 5 })
  await expect(
    repositorio.gravar(chave, esquemaPreset, { ...inicial, nome: "Não confirmado" }, 1, {
      ...salvar,
      id: 5,
    }),
  ).rejects.toBeDefined()
  expect(await repositorio.ler(chave, esquemaPreset)).toMatchObject({ dados: inicial, revisao: 1 })
  expect(await repositorio.historico()).toHaveLength(1)
  expect(HISTORICO).toBe("historico")
})

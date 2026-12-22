import { useCallback, useEffect, useState } from "react"

import { useSessao } from "../../../estado/sessao"
import { useRepositorio } from "../../../persistencia/contexto"
import { type Evento, type Registro } from "../../../persistencia/contratos"
import { type Preset, esquemaPreset, presetsIniciais } from "./esquemas"

export function usePresets(revisaoSessao: number) {
  const repositorio = useRepositorio()
  const selecionado = useSessao((s) => s.preset)
  const selecionar = useSessao((s) => s.selecionarPreset)
  const [registros, setRegistros] = useState<Record<string, Registro<Preset>>>({})
  const [historico, setHistorico] = useState<Evento[]>([])
  const [erro, setErro] = useState<unknown>()
  const [pronto, setPronto] = useState(false)
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => {
    let ativo = true
    repositorio
      .listar("tutor/preset/", esquemaPreset)
      .then((lista) => {
        if (!ativo) return
        setRegistros(Object.fromEntries(lista.map((r) => [r.chave.split("/").at(-1)!, r])))
      })
      .catch((e) => {
        if (ativo) setErro(e)
      })
      .finally(() => {
        if (ativo) setPronto(true)
      })
    return () => {
      ativo = false
    }
  }, [repositorio])

  useEffect(() => {
    let ativo = true
    repositorio
      .historico()
      .then((eventos) => {
        if (ativo) setHistorico(eventos)
      })
      .catch((e) => {
        if (ativo) setErro(e)
      })
    return () => {
      ativo = false
    }
  }, [repositorio, revisaoSessao])

  const carregar = useCallback(
    (id: string) => {
      const registro = registros[id]
      return registro ? registro.dados : (presetsIniciais[id] ?? null)
    },
    [registros],
  )

  const itens = [...new Set([...Object.keys(presetsIniciais), ...Object.keys(registros)])].flatMap(
    (id) => {
      const preset = carregar(id)
      return preset ? [{ id, preset }] : []
    },
  )

  async function gravar(id: string, dados: Preset | null, acao: Evento["acao"]) {
    setOcupado(true)
    try {
      const registro = await repositorio.gravar(
        `tutor/preset/${id}`,
        esquemaPreset,
        dados,
        registros[id]?.revisao ?? 0,
        {
          acao,
          nome: dados?.nome ?? carregar(id)?.nome ?? "Ajuste de estudo",
        },
      )
      setRegistros((atual) => ({ ...atual, [id]: registro }))
      // A gravação já foi confirmada. Uma falha posterior de leitura pertence ao histórico.
      try {
        setHistorico(await repositorio.historico())
      } catch (e) {
        setErro(e)
      }
      return registro
    } finally {
      setOcupado(false)
    }
  }

  async function recarregar(id: string) {
    const registro = await repositorio.ler(`tutor/preset/${id}`, esquemaPreset)
    if (registro) setRegistros((atual) => ({ ...atual, [id]: registro }))
    return registro ? registro.dados : (presetsIniciais[id] ?? null)
  }

  async function limparHistorico() {
    await repositorio.limparHistorico()
    setHistorico(await repositorio.historico())
  }

  return {
    itens,
    selecionado,
    selecionar,
    carregar,
    gravar,
    recarregar,
    pronto,
    ocupado,
    historico,
    limparHistorico,
    erro,
  }
}

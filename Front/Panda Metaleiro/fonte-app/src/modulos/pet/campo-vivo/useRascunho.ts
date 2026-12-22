import { useEffect, useRef, useState } from "react"

import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"

import { useRepositorio } from "../../../persistencia/contexto"
import { ConflitoDeRevisao, type Repositorio } from "../../../persistencia/contratos"
import { mensagemPersistencia } from "../../../persistencia/feedback"
import {
  type Modo,
  type Rascunho,
  esquemaConfirmacao,
  esquemaRascunho,
  rascunhoInicial,
} from "./esquemas"

type Pendente = { dados: Rascunho; revisao: number }
const pendentes = new WeakMap<Repositorio, Map<string, Pendente>>()
const ATRASO = 450

export function useRascunho(modo: Modo, id: string) {
  const repositorio = useRepositorio()
  const chave = `campo/${modo}/${id}`
  if (!pendentes.has(repositorio)) pendentes.set(repositorio, new Map())
  const sessao = pendentes.get(repositorio)!
  const [pronto, setPronto] = useState(false)
  const [situacao, setSituacao] = useState("Carregando rascunho…")
  const [conflito, setConflito] = useState(false)
  const [copias, setCopias] = useState<string[]>([])
  const revisao = useRef(0)
  const salvo = useRef("")
  const fila = useRef<Promise<void>>(Promise.resolve())
  const bloqueado = useRef(false)
  const ativo = useRef(false)
  const form = useForm<Rascunho>({
    defaultValues: rascunhoInicial(modo),
    resolver: zodResolver(esquemaConfirmacao),
  })
  const { reset, getValues, control } = form
  const campos = useWatch({ control, name: "campos" })
  const snapshot = JSON.stringify({ modo, campos })

  async function hidratar(forcar = false) {
    if (forcar) await fila.current
    const anterior = forcar ? undefined : sessao.get(chave)
    try {
      const atual = await repositorio.ler(chave, esquemaRascunho)
      if (!ativo.current) return
      const dados = atual?.dados ?? rascunhoInicial(modo, atual?.removido)
      if (dados.modo !== modo) throw new Error("Modo incompatível.")
      revisao.current = anterior?.revisao ?? atual?.revisao ?? 0
      salvo.current = JSON.stringify(dados)
      const divergencia = !!anterior && anterior.revisao !== (atual?.revisao ?? 0)
      bloqueado.current = divergencia
      setConflito(divergencia)
      if (forcar) sessao.delete(chave)
      reset(anterior?.dados ?? dados)
      setSituacao(
        divergencia
          ? mensagemPersistencia(new ConflitoDeRevisao())
          : anterior
            ? "Alterações pendentes."
            : atual?.dados
              ? `Rascunho de ${modo} salvo`
              : "Rascunho inicial.",
      )
      const registros = await repositorio.listar(`campo/${modo}/copia-`, esquemaRascunho)
      if (ativo.current)
        setCopias(registros.filter((r) => !r.removido).map((r) => r.chave.split("/").at(-1)!))
    } catch (erro) {
      if (!ativo.current) return
      if (!forcar) salvo.current = JSON.stringify(rascunhoInicial(modo))
      if (!forcar && anterior) {
        revisao.current = anterior.revisao
        reset(anterior.dados)
      }
      setSituacao(mensagemPersistencia(erro))
    } finally {
      if (ativo.current) setPronto(true)
    }
  }

  useEffect(() => {
    ativo.current = true
    // A identidade do editor é fixa durante a montagem.
    void hidratar()
    return () => {
      ativo.current = false
    }
  }, [chave, repositorio])

  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  function salvar(explicito = false) {
    clearTimeout(timer.current)
    if (!pronto) return Promise.resolve()
    const dados = esquemaRascunho.parse(getValues())
    return enfileirar(dados, explicito)
  }

  function enfileirar(dados: Rascunho, explicito = false) {
    const serializado = JSON.stringify(dados)
    const operacao = fila.current.then(async () => {
      if (
        serializado === salvo.current &&
        (!explicito || revisao.current > 0) &&
        !bloqueado.current
      ) {
        sessao.delete(chave)
        if (ativo.current && explicito) setSituacao(`Rascunho de ${modo} salvo`)
        return
      }
      sessao.set(chave, { dados, revisao: revisao.current })
      if (bloqueado.current) return
      if (ativo.current) setSituacao("Gravando rascunho…")
      try {
        const gravado = await repositorio.gravar(chave, esquemaRascunho, dados, revisao.current)
        revisao.current = gravado.revisao
        salvo.current = serializado
        const corrente = getValues()
        if (JSON.stringify(corrente) === serializado) sessao.delete(chave)
        else sessao.set(chave, { dados: corrente, revisao: gravado.revisao })
        if (ativo.current)
          setSituacao(
            JSON.stringify(corrente) === serializado
              ? `Rascunho de ${modo} salvo`
              : "Alterações pendentes.",
          )
      } catch (erro) {
        bloqueado.current = erro instanceof ConflitoDeRevisao
        if (ativo.current) {
          setConflito(bloqueado.current)
          setSituacao(mensagemPersistencia(erro))
        }
      }
    })
    fila.current = operacao
    return operacao
  }

  useEffect(() => {
    if (!pronto || snapshot === salvo.current) return
    const dados = esquemaRascunho.safeParse(getValues())
    if (!dados.success) return
    sessao.set(chave, { dados: dados.data, revisao: revisao.current })
    if (!bloqueado.current) setSituacao("Alterações pendentes.")
    timer.current = setTimeout(() => {
      void enfileirar(dados.data)
    }, ATRASO)
    return () => clearTimeout(timer.current)
  }, [pronto, snapshot, chave])

  async function salvarCopia() {
    const idCopia = "copia-" + crypto.randomUUID()
    try {
      await fila.current
      await repositorio.gravar(`campo/${modo}/${idCopia}`, esquemaRascunho, getValues(), 0)
      sessao.delete(chave)
      return idCopia
    } catch (erro) {
      setSituacao(mensagemPersistencia(erro))
      return null
    }
  }

  async function remover() {
    clearTimeout(timer.current)
    try {
      await fila.current
      const removido = await repositorio.gravar(chave, esquemaRascunho, null, revisao.current)
      sessao.delete(chave)
      revisao.current = removido.revisao
      const dados = rascunhoInicial(modo, true)
      salvo.current = JSON.stringify(dados)
      reset(dados)
      setSituacao("Rascunho removido deste navegador.")
      return true
    } catch (erro) {
      setSituacao(mensagemPersistencia(erro))
      if (erro instanceof ConflitoDeRevisao) {
        bloqueado.current = true
        setConflito(true)
      }
      return false
    }
  }

  return {
    form,
    campos,
    pronto,
    situacao,
    conflito,
    copias,
    salvar,
    hidratar,
    salvarCopia,
    remover,
  }
}

import { useEffect, useRef, useState } from "react"

import { useQuery, useQueryClient } from "@tanstack/react-query"

import {
  type Capacidade,
  type Job,
  type ServicoTranscricao,
  conciliar,
  terminal,
} from "../../../api/transcricao/contrato"
import { ErroTranscricao, erroContrato } from "../../../api/transcricao/http"
import { MAX_BYTES, MAX_SEGUNDOS } from "../../../audio/navegador/formatos"
import { bytesTranscricao, quadrosTranscricao } from "../../../audio/navegador/wav-transcricao"
import type { SessaoAudio, Take } from "../../../audio/sessao/SessaoAudio"

export type Tentativa = { id: string; take: Take; jobId?: string; ambigua?: boolean }
type Operacao = "enviar" | "recuperar" | "cancelar"

export function cabe(take: Take, capacidade: Capacidade) {
  return (
    bytesTranscricao(take.duracao) <= Math.min(MAX_BYTES, capacidade.maxBytes) &&
    quadrosTranscricao(take.duracao) / 16000 <= Math.min(MAX_SEGUNDOS, capacidade.maxSegundos)
  )
}

export function useTranscricao(
  servico: ServicoTranscricao | null,
  audio: SessaoAudio,
  take: Take | null,
  ativa: boolean,
) {
  const cache = useQueryClient()
  const identidade = servico?.identidade
  const [tentativa, setTentativa] = useState<Tentativa>()
  const [pausada, pausar] = useState(false)
  const [erro, setErro] = useState<Error>()
  const [operacao, setOperacao] = useState<Operacao>()
  const [cancelamento, setCancelamento] = useState(false)
  const [bloqueio, setBloqueio] = useState(0)
  const requisicao = useRef<AbortController | null>(null)
  const falhas = useRef({ id: "", quantidade: 0 })
  const ativaAgora = useRef(ativa)
  ativaAgora.current = ativa
  const capacidade = useQuery({
    queryKey: ["transcricao", identidade, "capacidade"],
    enabled: false,
    queryFn: ({ signal }) => servico!.capacidade(signal),
    retry: false,
    staleTime: 60000,
  })

  const chave = ["transcricao", identidade, "job", tentativa?.jobId]
  const consulta = useQuery({
    queryKey: chave,
    enabled: Boolean(ativa && !pausada && identidade && tentativa?.jobId),
    queryFn: async ({ signal }) => {
      const id = tentativa!.jobId!
      if (falhas.current.id !== id) falhas.current = { id, quantidade: 0 }
      try {
        const proximo = await servico!.consultar(id, signal)
        if (proximo.tentativa !== tentativa?.id) throw erroContrato()
        falhas.current.quantidade = 0
        return conciliar(cache.getQueryData<Job>(chave), proximo)
      } catch (falha) {
        if (!signal.aborted) falhas.current.quantidade++
        throw falha
      }
    },
    refetchInterval: (query) => {
      if (!ativa || pausada || terminal(query.state.data)) return false
      if (query.state.error) {
        const e = query.state.error
        if (
          falhas.current.quantidade >= 4 ||
          (e instanceof ErroTranscricao && [401, 403, 404, 409].includes(e.status))
        )
          return false
        return Math.max(
          e instanceof ErroTranscricao ? (e.aguardarMs ?? 0) : 0,
          1000 * 2 ** falhas.current.quantidade,
        )
      }
      return capacidade.data?.intervaloMs ?? 1000
    },
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchOnMount: false,
    staleTime: Infinity,
  })

  useEffect(
    () => () => {
      requisicao.current?.abort()
    },
    [],
  )
  useEffect(() => {
    if (ativa) return
    if (tentativa || requisicao.current) pausar(true)
    requisicao.current?.abort()
    void cache.cancelQueries({ queryKey: ["transcricao", identidade] })
  }, [ativa, cache, identidade, tentativa])

  useEffect(() => {
    if (!bloqueio) return
    // setTimeout possui limite de 32 bits. Manter o bloqueio enquanto necessário.
    let timer: ReturnType<typeof setTimeout>
    const agendar = () => {
      const restante = bloqueio - Date.now()
      if (restante <= 0) setBloqueio(0)
      else timer = setTimeout(agendar, Math.min(2147483647, restante))
    }
    agendar()
    return () => clearTimeout(timer)
  }, [bloqueio])

  const takeId = take?.id
  useEffect(() => {
    if (!tentativa || tentativa.take.id === takeId) return
    pausar(true)
    requisicao.current?.abort()
    void cache.cancelQueries({ queryKey: ["transcricao", identidade, "job", tentativa.jobId] })
  }, [takeId, tentativa?.take.id, tentativa?.jobId, cache, identidade])

  useEffect(() => {
    const falha = consulta.error ?? capacidade.error ?? erro
    if (falha instanceof ErroTranscricao && falha.aguardarMs) {
      const ate = Date.now() + falha.aguardarMs
      setBloqueio((anterior) => Math.max(anterior, ate))
    }
  }, [consulta.error, capacidade.error, erro])

  function instalar(t: Tentativa, job: Job) {
    if (job.tentativa !== t.id) throw erroContrato()
    cache.setQueryData<Job>(["transcricao", identidade, "job", job.id], (anterior) =>
      conciliar(anterior, job),
    )
    setTentativa({ ...t, jobId: job.id, ambigua: false })
    if (ativaAgora.current && audio.estadoAtual().take?.id === t.take.id) pausar(false)
  }

  async function executar(tipo: Operacao, fn: (sinal: AbortSignal) => Promise<void>) {
    if (requisicao.current || !ativa || Date.now() < bloqueio) return
    const controlador = new AbortController()
    requisicao.current = controlador
    setErro(undefined)
    setOperacao(tipo)
    try {
      await fn(controlador.signal)
    } catch (falha) {
      if (!controlador.signal.aborted) setErro(falha instanceof Error ? falha : erroContrato())
    } finally {
      requisicao.current = null
      setOperacao(undefined)
    }
  }

  async function enviar() {
    if (!servico || !capacidade.data || !take || tentativa || !cabe(take, capacidade.data)) return
    await executar("enviar", async (sinal) => {
      const wav = await audio.exportarParaTranscricao(take.id, sinal)
      sinal.throwIfAborted()
      if (audio.estadoAtual().take?.id !== take.id) return
      const t = { id: crypto.randomUUID(), take, ambigua: true }
      setTentativa(t)
      await servico
        .criar(
          {
            tentativa: t.id,
            audio: wav,
            midia: {
              takeId: take.id,
              origem: take.origem,
              formato: "audio/wav",
              bytes: wav.size,
              segundos: quadrosTranscricao(take.duracao) / 16000,
            },
          },
          sinal,
        )
        .then((job) => instalar(t, job))
        .catch((falha) => {
          if (
            falha instanceof ErroTranscricao &&
            [400, 401, 403, 413, 415, 429].includes(falha.status)
          ) {
            setTentativa(undefined)
          }
          throw falha
        })
    })
  }

  const recuperar = () =>
    executar("recuperar", async (sinal) => {
      if (!servico || !tentativa) return
      // A sessão segue no cookie. Reconectar sozinho nunca cria um job.
      await servico.capacidade(sinal)
      const job = await servico.porTentativa(tentativa.id, sinal)
      falhas.current = { id: job.id, quantidade: 0 }
      instalar(tentativa, job)
    })

  const cancelar = () =>
    executar("cancelar", async (sinal) => {
      if (!servico || !tentativa?.jobId || !capacidade.data?.cancelar) return
      const job = await servico.cancelar(tentativa.jobId, sinal)
      instalar(tentativa, job)
      setCancelamento(!terminal(job))
    })

  function pararConsulta() {
    pausar(true)
    requisicao.current?.abort()
    void cache.cancelQueries({ queryKey: chave })
  }

  function reiniciar() {
    pararConsulta()
    cache.removeQueries({ queryKey: chave, exact: true })
    setTentativa(undefined)
    setErro(undefined)
    setCancelamento(false)
  }

  return {
    capacidade: capacidade.data,
    verificando: capacidade.isFetching,
    verificar: () => {
      if (!servico || Date.now() < bloqueio) return
      setErro(undefined)
      void capacidade.refetch()
    },
    job: consulta.data,
    erro: erro ?? consulta.error ?? capacidade.error,
    tentativa,
    pausada,
    bloqueada: Date.now() < bloqueio,
    operacao,
    cancelamento,
    enviar,
    recuperar,
    cancelar,
    pararConsulta,
    reiniciar,
  }
}

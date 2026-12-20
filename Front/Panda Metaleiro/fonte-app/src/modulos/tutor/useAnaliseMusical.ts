import { useCallback, useEffect, useRef, useState } from "react"

import { useQuery } from "@tanstack/react-query"

import {
  type AfinadorResultado,
  type ArtefatoRef,
  type EstruturaResultado,
  type GuitarSeparateResultado,
  type GuitarSuggestResultado,
  type HarmoniaResultado,
  type JobMusica,
  type LoudnessResultado,
  type OperacaoMusica,
  type RitmoResultado,
  type ServicoMusica,
  type StemsResultado,
  jobMusicaTerminal,
} from "../../api/musica/contrato"
import type { SessaoAudio, Take } from "../../audio/sessao/SessaoAudio"

export type ResultadosMusica = {
  tuner?: AfinadorResultado
  chords?: HarmoniaResultado
  structure?: EstruturaResultado
  loudness?: LoudnessResultado
  rhythm?: RitmoResultado
  stems?: StemsResultado
  guitarSuggest?: GuitarSuggestResultado
  guitarSeparate?: GuitarSeparateResultado
  warnings?: string[]
}

export function useAnaliseMusical(
  servico: ServicoMusica | null,
  audio: SessaoAudio,
  take: Take | null,
) {
  const [tokensPorTake, setTokensPorTake] = useState<Record<number, string>>({})
  const [resultadosPorTake, setResultadosPorTake] = useState<Record<number, ResultadosMusica>>({})
  const [jobsAtivos, setJobsAtivos] = useState<Partial<Record<OperacaoMusica, JobMusica>>>({})
  const [erros, setErros] = useState<Partial<Record<OperacaoMusica, string>>>({})
  const abortadores = useRef<Partial<Record<OperacaoMusica, AbortController>>>({})

  const saude = useQuery({
    queryKey: ["local", servico?.destino, "saude"],
    enabled: Boolean(servico),
    queryFn: ({ signal }) => servico!.saude(false, signal),
    retry: false,
    staleTime: 60000,
    refetchOnWindowFocus: false,
  })

  useEffect(() => {
    const mapa = abortadores.current
    return () => {
      for (const ctrl of Object.values(mapa)) ctrl?.abort()
    }
  }, [])

  const verificarSaude = useCallback(async () => {
    if (!servico) return
    await saude.refetch()
  }, [servico, saude])

  const garantirTakeToken = useCallback(
    async (takeAtual: Take, sinal: AbortSignal): Promise<string> => {
      const existente = tokensPorTake[takeAtual.id]
      if (existente) return existente
      await servico!.capacidade(sinal)
      const wav = await audio.exportarParaAnaliseMusical(takeAtual.id, sinal)
      const enviado = await servico!.enviarTake(wav, sinal)
      setTokensPorTake((prev) => ({ ...prev, [takeAtual.id]: enviado.takeToken }))
      return enviado.takeToken
    },
    [audio, servico, tokensPorTake],
  )

  const executar = useCallback(
    async (
      operacao: OperacaoMusica,
      config: Record<string, unknown> = {},
      artefatoRef?: ArtefatoRef,
    ) => {
      if (!servico || (!take && !artefatoRef)) return
      abortadores.current[operacao]?.abort()
      const ctrl = new AbortController()
      abortadores.current[operacao] = ctrl
      setErros((prev) => ({ ...prev, [operacao]: undefined }))
      if (operacao === "stems" && take) {
        setResultadosPorTake((prev) => ({
          ...prev,
          [take.id]: {
            ...prev[take.id],
            stems: undefined,
            guitarSeparate: undefined,
          },
        }))
      }

      try {
        const token = artefatoRef ? "" : await garantirTakeToken(take!, ctrl.signal)
        let job = await servico.criarJob(
          operacao,
          token,
          crypto.randomUUID(),
          config,
          ctrl.signal,
          artefatoRef,
        )
        setJobsAtivos((prev) => ({ ...prev, [operacao]: job }))

        while (!jobMusicaTerminal(job)) {
          await new Promise<void>((resolve, reject) => {
            const timer = setTimeout(resolve, 1000)
            ctrl.signal.addEventListener(
              "abort",
              () => {
                clearTimeout(timer)
                reject(ctrl.signal.reason)
              },
              { once: true },
            )
          })
          job = await servico.consultarJob(job.id, ctrl.signal)
          setJobsAtivos((prev) => ({ ...prev, [operacao]: job }))
        }

        if (job.estado === "concluido" && take) {
          if (job.resultado?.chords) {
            const h = job.resultado.chords
            console.group(`[HARMONIA] Resultado consolidado (take=${take.id})`)
            console.log("Resumo:", {
              tonalidade: h.tonalidade,
              acordeBase: h.acordeBase,
              confiancaTonalidade: h.confiancaTonalidade,
              acordesDistintos: h.acordesDistintos,
              acordoMedioPct: h.acordoMedioPct,
              motores: h.motores,
              totalSequencia: h.sequencia?.length ?? 0,
              totalComparativo: h.comparativo?.length ?? 0,
            })
            if (Array.isArray(h.comparativo) && h.comparativo.length > 0) {
              console.table(h.comparativo)
            }
            console.groupEnd()
          }
          setResultadosPorTake((prev) => ({
            ...prev,
            [take.id]: {
              ...prev[take.id],
              ...job.resultado,
            },
          }))
        } else if (job.estado === "falhou") {
          setErros((prev) => ({
            ...prev,
            [operacao]: job.detalhe || "A análise falhou no motor local.",
          }))
        }
      } catch (erro) {
        if (!ctrl.signal.aborted) {
          const msg = erro instanceof Error ? erro.message : "Falha na análise musical."
          setErros((prev) => ({ ...prev, [operacao]: msg }))
        }
      } finally {
        if (abortadores.current[operacao] === ctrl) {
          delete abortadores.current[operacao]
        }
      }
    },
    [garantirTakeToken, servico, take],
  )

  const cancelar = useCallback(
    async (operacao: OperacaoMusica) => {
      const job = jobsAtivos[operacao]
      abortadores.current[operacao]?.abort()
      if (servico && job && !jobMusicaTerminal(job)) {
        try {
          const atualizado = await servico.cancelarJob(job.id, AbortSignal.timeout(4000))
          setJobsAtivos((prev) => ({ ...prev, [operacao]: atualizado }))
        } catch {
          // O abort local já interrompeu o polling.
        }
      }
    },
    [jobsAtivos, servico],
  )

  const resultados = take ? resultadosPorTake[take.id] : undefined

  const abrirPasta = useCallback(
    async (jobId: string) => {
      if (!servico) return
      await servico.abrirPasta(jobId, AbortSignal.timeout(5000))
    },
    [servico],
  )

  return {
    disponivel: Boolean(servico),
    saude: saude.data,
    verificandoSaude: saude.isFetching,
    erroSaude: saude.error instanceof Error ? saude.error.message : undefined,
    verificarSaude,
    resultados,
    jobsAtivos,
    erros,
    executar,
    cancelar,
    abrirPasta,
  }
}

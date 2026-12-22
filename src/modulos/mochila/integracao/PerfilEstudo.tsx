import { useEffect,  useRef, useState } from "react"

import { useMutation } from "@tanstack/react-query"

import { createFetch } from "../../../api/estudo-gerado/.kubb/client"
import { UEU01ProvisionarPerfil, UEU03AtualizarPerfil } from "../../../api/estudo-gerado/clients"
import { useUEU02ObterPerfil } from "../../../api/estudo-gerado/hooks/useUEU02ObterPerfil"
import { usuarioDtoSchema } from "../../../api/estudo-gerado/zod/usuarioDtoSchema"
import type { SessaoAnotacoes } from "../anotacoes/contratos"
import RascunhoEstudo from "../sincronizacao/RascunhoEstudo"
import SincronizacaoConta from "../sincronizacao/SincronizacaoConta"
import { transporteEstudo } from "../sincronizacao/transporte"
import { chaveConsultaEstudo, consultasEstudo } from "./consultas"

export default function PerfilEstudo({ sessao }: { sessao: SessaoAnotacoes }) {
  const revisao = useRef(0)
  const [nome, setNome] = useState("")
  const [editado, setEditado] = useState(false)
  const [pronto, setPronto] = useState(false)
  const [aviso, setAviso] = useState("")
  const [api, setApi] = useState<ReturnType<typeof createFetch> | null>(null)
  useEffect(() => {
    const abort = new AbortController()
    const client = createFetch({
      baseURL: sessao.ambiente,
      retry: false,
      transport: async (r) => {
        const rota = new URL(r.url).pathname.replace("/api/v1/", "")
        const h = new Headers(r.headers)
        const corpo = typeof r.body === "string" ? JSON.parse(r.body) : undefined
        return transporteEstudo(
          sessao,
          abort.signal,
          rota,
          r.method,
          corpo,
          r.method === "PATCH"
            ? {
                rota,
                metodo: "PATCH",
                corpo,
                chave: h.get("Idempotency-Key")!,
                versao: h.get("If-Match")!.replace(/^"|"$/g, ""),
              }
            : undefined,
        )
      },
    })
    setApi(() => client)
    setPronto(false)
    void UEU01ProvisionarPerfil({ client })
      .then(() => {
        if (!abort.signal.aborted) setPronto(true)
      })
      .catch(() => {
        if (!abort.signal.aborted)
          setAviso("Não foi possível preparar o perfil. Verifique a conexão.")
      })
    return () => abort.abort()
  }, [sessao])
  const consulta = useUEU02ObterPerfil({
    client: { client: api || undefined },
    query: {
      client: consultasEstudo,
      queryKey: [...chaveConsultaEstudo(sessao, "usuarios/me"), "perfil"],
      enabled: pronto,
      retry: false,
    },
  })
  useEffect(() => {
    const confirmar = (e: Event) => {
      const d = (e as CustomEvent).detail
      if (
        d.rota === "usuarios/me" &&
        d.particao === JSON.stringify([sessao.projeto, sessao.ambiente, sessao.uid])
      )
        void consulta.refetch()
    }
    window.addEventListener("maestro-confirmada", confirmar)
    return () => window.removeEventListener("maestro-confirmada", confirmar)
  }, [sessao, consulta.refetch])
  const perfil =
    consulta.data && typeof consulta.data !== "string"
      ? usuarioDtoSchema.parse(consulta.data)
      : null
  useEffect(() => {
    if (perfil && !editado) setNome(perfil.nome || "")
  }, [perfil?.nome, editado])
  const mutacao = useMutation(
    {
      retry: false,
      mutationFn: async () => {
        if (!perfil || !api) throw new Error("Consulte o perfil antes de salvar.")
        const versao = perfil.versao
        const enviada = revisao.current
        const confirmacao = await UEU03AtualizarPerfil({
          client: api,
          headers: { "Idempotency-Key": crypto.randomUUID(), "If-Match": '"' + versao + '"' },
          body: { nome: nome || null },
        }).unwrap()
        return { confirmacao, enviada }
      },
      onSuccess: async ({ enviada }) => {
        setAviso("Perfil confirmado.")
        if (revisao.current === enviada) setEditado(false)
        await consulta.refetch()
      },
      onError: () =>
        setAviso("Nome preservado. Consulte a fila e releia o perfil antes de uma nova intenção."),
    },
    consultasEstudo,
  )
  return (
    <section aria-label="Perfil da conta">
      <h2>Minha conta</h2>
      <SincronizacaoConta sessao={sessao} />
      <RascunhoEstudo
        sessao={sessao}
        id="perfil"
        valor={{ nome, editado }}
        restaurar={(r) => {
          revisao.current++
          setNome(r.nome)
          setEditado(true)
        }}
      >
        {perfil && <p>{perfil.email || "Email não informado"}</p>}
        <label>
          Nome de exibição
          <input
            maxLength={150}
            value={nome}
            onChange={(e) => {
              revisao.current++
              setNome(e.target.value)
              setEditado(true)
            }}
          />
        </label>
        <button
          type="button"
          disabled={!perfil || mutacao.isPending || !editado}
          onClick={() => mutacao.mutate()}
        >
          Salvar nome
        </button>
        <button
          type="button"
          disabled={!pronto || mutacao.isPending}
          onClick={() => void consulta.refetch()}
        >
          Reler perfil preservando nome
        </button>
        {(consulta.isError || aviso) && (
          <p role="alert">
            {aviso || "Perfil indisponível. Entre novamente ou verifique a conexão."}
          </p>
        )}
      </RascunhoEstudo>
    </section>
  )
}

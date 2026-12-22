import { useEffect, useRef, useState } from "react"

import { type SessaoAnotacoes, particaoSessao } from "../anotacoes/contratos"
import { type OperacaoLocal, remover } from "./banco"
import {
  limparConsultasConta,
  operacoesConta,
  retomarOperacao,
  sincronizarConta,
} from "./transporte"

const descricao = (op: OperacaoLocal) =>
  op.envio.rota === "usuarios/me"
    ? "Nome de exibição"
    : op.envio.rota.endsWith("/conclusao")
      ? "Conclusão ou reabertura de atividade"
      : op.envio.rota.endsWith("/medicao")
        ? "Medidas da prática"
        : op.envio.rota.endsWith("/sessoes")
          ? "Abrir checklist"
          : op.envio.rota.startsWith("planos-estudo")
            ? "Planejamento de estudo"
            : "Ficha de exercício"
const apresentar = (valor: unknown) =>
  JSON.stringify(
    valor,
    (chave, v) => (/publicId|versao|usuarioId|operacaoId/i.test(chave) ? undefined : v),
    2,
  )
export default function SincronizacaoConta({ sessao }: { sessao: SessaoAnotacoes }) {
  const manual = useRef<AbortController | null>(null)
  const [fila, setFila] = useState<OperacaoLocal[]>([])
  const [aviso, setAviso] = useState("")
  const [comparar, setComparar] = useState<OperacaoLocal | null>(null)
  const [offline, setOffline] = useState(!navigator.onLine)
  const [cache, setCache] = useState("")
  const [ocupado, setOcupado] = useState(false)
  useEffect(() => {
    const abort = new AbortController()
    let running = false
    const ler = () => {
      void operacoesConta(sessao)
        .then((rows) => {
          if (!abort.signal.aborted) setFila(rows)
        })
        .catch((e) => {
          if (!abort.signal.aborted) setAviso(e.message)
        })
    }
    const sync = async () => {
      if (running || abort.signal.aborted) return
      running = true
      try {
        await sincronizarConta(sessao, abort.signal)
      } catch {
        /* conta suspensa ou armazenamento indisponivel */
      } finally {
        running = false
        ler()
      }
    }
    const rede = () => {
      setOffline(!navigator.onLine)
      if (navigator.onLine) void sync()
    }
    const local = (e: Event) => {
      const d = (e as CustomEvent).detail
      if (d.particao === particaoSessao(sessao))
        setCache(
          "Exibindo cópia local de " +
            new Date(d.salvoEm).toLocaleString() +
            ". Pode estar desatualizada.",
        )
    }
    ler()
    void sync()
    const timer = setInterval(() => void sync(), 2500)
    window.addEventListener("maestro-fila", ler)
    window.addEventListener("maestro-cache-local", local)
    window.addEventListener("online", rede)
    window.addEventListener("offline", rede)
    return () => {
      abort.abort()
      manual.current?.abort()
      clearInterval(timer)
      window.removeEventListener("maestro-fila", ler)
      window.removeEventListener("maestro-cache-local", local)
      window.removeEventListener("online", rede)
      window.removeEventListener("offline", rede)
    }
  }, [sessao])
  async function tentar(op: OperacaoLocal) {
    setOcupado(true)
    try {
      await retomarOperacao(sessao, op.id)
      const abort = new AbortController()
      manual.current = abort
      await sincronizarConta(sessao, abort.signal)
    } catch (e) {
      setAviso((e as Error).message)
    } finally {
      setOcupado(false)
    }
  }
  return (
    <section
      aria-label="Sincronização da conta"
      style={{ overflowWrap: "anywhere" }}
    >
      <h4>Sincronização</h4>
      <p role="status">
        {offline ? "Offline · salvo localmente" : "Conexão disponível"} · {fila.length}{" "}
        operação(ões) pendente(s).
      </p>
      {cache && <p>{cache}</p>}
      <p>
        Rascunhos e envios ficam neste navegador até você os resolver. Sair suspende a fila; voltar
        à mesma conta permite retomá-la. Este armazenamento não é um cofre.
      </p>
      <ul>
        {fila.map((op) => (
          <li key={op.id}>
            {descricao(op)} · {op.estado}
            {op.erro && <p>{op.erro}</p>}
            <div className="mochila-row-wrap">
              {["pendente", "enviada", "aguardando", "autenticacao", "negada"].includes(
                op.estado,
              ) && (
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => void tentar(op)}
                >
                  Retomar envio preservado
                </button>
              )}
              <button
                type="button"
                onClick={() => setComparar(op)}
              >
                Comparar intenção e servidor
              </button>
              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm(
                      "Retirar esta intenção da fila? Se já foi enviada, ela pode ter sido efetivada no servidor. O rascunho do formulário permanece; releia antes de criar outra intenção.",
                    )
                  )
                    void remover(op.particao, "operacao", op.id)
                      .then(() => window.dispatchEvent(new Event("maestro-fila")))
                      .catch((e) => setAviso(e.message))
                }}
              >
                Retirar intenção da fila
              </button>
            </div>
          </li>
        ))}
      </ul>
      {comparar && (
        <section aria-label="Comparação de conflito">
          <h5>Intenção preservada</h5>
          <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {apresentar(comparar.envio.corpo ?? {})}
          </pre>
          <h5>Estado consultado do servidor</h5>
          <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {apresentar(comparar.remoto ?? "Ainda não consultado")}
          </pre>
          <p>
            O conteúdo não será sobrescrito automaticamente. Após comparar, retire a intenção
            conflitante da fila, releia a versão preservando o formulário e envie sua resolução como
            uma nova intenção.
          </p>
          <button
            type="button"
            onClick={() => setComparar(null)}
          >
            Fechar comparação
          </button>
        </section>
      )}
      <button
        type="button"
        onClick={() => {
          if (
            window.confirm(
              "Limpar as cópias de consulta desta conta neste navegador? As operações e os rascunhos pendentes serão preservados.",
            )
          )
            void limparConsultasConta(sessao)
              .then(() => setAviso("Cópias de consulta removidas; rascunhos e fila preservados."))
              .catch((e) => setAviso(e.message))
        }}
      >
        Limpar cópias de consulta da conta
      </button>
      {aviso && <p role="alert">{aviso}</p>}
    </section>
  )
}

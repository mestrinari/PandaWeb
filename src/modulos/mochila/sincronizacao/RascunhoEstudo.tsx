import { type ReactNode, useEffect, useRef, useState } from "react"

import { type SessaoAnotacoes, particaoSessao } from "../anotacoes/contratos"
import { guardarRascunho, registro } from "./banco"

export default function RascunhoEstudo<T>({
  sessao,
  id,
  valor,
  restaurar,
  children,
}: {
  sessao: SessaoAnotacoes
  id: string
  valor: T
  restaurar: (valor: T) => void
  children: ReactNode
}) {
  const [salvo, setSalvo] = useState<T | null>(null)
  const [aviso, setAviso] = useState("")
  const mudou = useRef(false)
  const geracao = useRef(0)
  const p = particaoSessao(sessao)
  const serializado = JSON.stringify(valor)
  const revisao = useRef(0)
  const pausado = useRef(false)
  const cadeia = useRef(Promise.resolve())
  const [pronto, setPronto] = useState(false)
  useEffect(() => {
    let ativo = true
    mudou.current = false
    pausado.current = false
    revisao.current = 0

    void Promise.resolve().then(() => {
      if (ativo) {
        setPronto(false)
        setSalvo(null)
      }
    })

    void registro(p, "rascunho", id)
      .then((r) => {
        if (ativo) {
          if (r?.tipo === "rascunho") {
            setSalvo(r.valor)
            revisao.current = r.revisao || 0
          }
          setPronto(true)
        }
      })
      .catch((e) => {
        if (ativo) setAviso(e.message)
      })
    return () => {
      ativo = false
    }
  }, [p, id])
  useEffect(() => {
    if (!mudou.current || !pronto) return
    mudou.current = false
    const v = ++geracao.current
    cadeia.current = cadeia.current.then(async () => {
      if (pausado.current) return
      try {
        revisao.current = await guardarRascunho(p, id, JSON.parse(serializado), revisao.current)
        if (v === geracao.current) {
          setSalvo(JSON.parse(serializado))
          setAviso("Rascunho salvo localmente.")
        }
      } catch (e) {
        pausado.current = true
        setAviso((e as Error).message)
        const r = await registro(p, "rascunho", id).catch(() => undefined)
        if (r?.tipo === "rascunho") {
          setSalvo(r.valor)
          revisao.current = r.revisao || 0
        }
      }
    })
  }, [p, id, serializado, pronto])
  return (
    <div
      onChange={() => {
        mudou.current = true
      }}
    >
      <p>
        {salvo && (
          <button
            type="button"
            onClick={() => {
              restaurar(salvo)
              mudou.current = true
              pausado.current = false
            }}
          >
            Restaurar rascunho local deste formulário
          </button>
        )}
      </p>
      {children}
      {aviso && <p role="status">{aviso}</p>}
    </div>
  )
}

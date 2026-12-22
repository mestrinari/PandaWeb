import { useEffect, useState } from "react"

import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"

import { Dialogo } from "../../compartilhado/Dialogo"
import { BotaoTutor as B, CampoTutor as F } from "../../compartilhado/ui"
import { ConflitoDeRevisao } from "../../persistencia/contratos"
import { mensagemPersistencia } from "../../persistencia/feedback"
import { esquemaSessao } from "./presets/esquemas"

type Props = {
  nome: string
  titulo?: string
  onClose: () => void
  onSave: (nome: string) => Promise<void>
  onReload: () => Promise<string>
  onCopy?: (nome: string) => Promise<void>
}

export default function RenameModal({
  nome,
  titulo = "Renomear ajuste de estudo",
  onClose,
  onSave,
  onReload,
  onCopy,
}: Props) {
  const form = useForm({ defaultValues: { nome }, resolver: zodResolver(esquemaSessao) })
  const { reset } = form
  const [mensagem, setMensagem] = useState("")
  const [conflito, setConflito] = useState(false)
  useEffect(() => {
    reset({ nome })
  }, [nome, reset])
  async function executar(operacao: () => Promise<void>) {
    try {
      await operacao()
    } catch (erro) {
      setMensagem(
        erro instanceof ConflitoDeRevisao && !onCopy
          ? "Outra aba renomeou a sessão. Recarregue o nome gravado e tente novamente."
          : mensagemPersistencia(erro),
      )
      setConflito(erro instanceof ConflitoDeRevisao)
    }
  }

  return (
    <Dialogo
      tema="bambu"
      title={titulo}
      subtitle="O nome fica neste navegador."
      onClose={onClose}
      footer={
        <>
          <B onClick={onClose}>Cancelar</B>
          <B
            primary
            disabled={conflito || form.formState.isSubmitting}
            onClick={form.handleSubmit(({ nome }: { nome: string }) => executar(() => onSave(nome)))}
          >
            Renomear
          </B>
          {conflito && (
            <>
              <B
                onClick={() =>
                  void executar(async () => {
                    reset({ nome: await onReload() })
                    setConflito(false)
                    setMensagem("")
                  })
                }
              >
                Recarregar versão gravada
              </B>
              {onCopy && (
                <B onClick={form.handleSubmit(({ nome }: { nome: string }) => executar(() => onCopy(nome)))}>
                  Salvar cópia
                </B>
              )}
            </>
          )}
        </>
      }
    >
      <div className="rename-body">
        <F label="Novo nome">
          <input
            autoFocus
            maxLength={80}
            aria-invalid={!!form.formState.errors.nome}
            {...form.register("nome")}
          />
        </F>
        {form.formState.errors.nome && <p role="alert">{form.formState.errors.nome.message}</p>}
        {mensagem && <p role="status">{mensagem}</p>}
      </div>
    </Dialogo>
  )
}

import { forwardRef, useImperativeHandle, useRef, useState } from "react"

import { useFieldArray } from "react-hook-form"

import { Button, Icon } from "../../compartilhado/ui"
import { useSessao } from "../../estado/sessao"
import { type Blocos, consolidar, emTexto } from "./campo-vivo/consolidar"
import { MAX_CAMPOS, MAX_TEXTO, type Modo, descreverCampo, modos } from "./campo-vivo/esquemas"
import { useRascunho } from "./campo-vivo/useRascunho"

type Controle = { salvar(): Promise<void> }
type Props = { openTask: (blocos: Blocos) => void; status: (s: string) => void }

export default forwardRef<Controle, Props>(function CampoVivo(props, ref) {
  const modo = useSessao((s) => s.modo)
  const id = useSessao((s) => s.rascunhos[s.modo])
  const mudarModo = useSessao((s) => s.mudarModo)
  const selecionar = useSessao((s) => s.selecionarRascunho)
  const editor = useRef<Controle>(null)
  useImperativeHandle(
    ref,
    () => ({ salvar: () => editor.current?.salvar() ?? Promise.resolve() }),
    [],
  )
  return (
    <Editor
      key={`${modo}/${id}`}
      ref={editor}
      {...props}
      modo={modo}
      id={id}
      mudar={async (novo) => {
        if (modo !== novo) {
          await editor.current?.salvar()
          mudarModo(novo)
        }
      }}
      selecionar={(novo) => selecionar(modo, novo)}
    />
  )
})

const Editor = forwardRef<
  Controle,
  Props & { modo: Modo; id: string; mudar: (modo: Modo) => void; selecionar: (id: string) => void }
>(function Editor({ modo, id, mudar, selecionar, openTask, status }, ref) {
  const rascunho = useRascunho(modo, id)
  const { control, register, handleSubmit, formState } = rascunho.form
  const lista = useFieldArray({ control, name: "campos", keyName: "chaveFormulario" })
  const blocos = consolidar({ modo, campos: rascunho.campos ?? [] })
  const [editorAberto, setEditorAberto] = useState(false)
  const [confirmarRemocao, setConfirmarRemocao] = useState(false)
  useImperativeHandle(ref, () => ({ salvar: rascunho.salvar }))
  return (
    <div className="field-workspace">
      <div className="field-toolbar">
        <div>
          <span className="eyebrow">ESTRUTURA ATIVA</span>
          <h1>Campo Vivo</h1>
        </div>
        <div className="segmented">
          {modos.map((m) => (
            <button
              type="button"
              aria-pressed={modo === m}
              className={modo === m ? "active" : ""}
              onClick={() => mudar(m)}
              key={m}
            >
              {m}
            </button>
          ))}
        </div>
        <div className="toolbar-spacer" />
        {modo !== "Chamado" && (
          <Button
            icon="plus"
            disabled={!rascunho.pronto || lista.fields.length >= MAX_CAMPOS}
            onClick={() => lista.append({ id: "extra-" + crypto.randomUUID(), valor: "" })}
          >
            Campo
          </Button>
        )}
        <Button
          kind="primary"
          icon="layers"
          onClick={() => status("Campos consolidados na estrutura ativa.")}
        >
          Juntar tudo
        </Button>
      </div>
      <div className="estado-local">
        <span role="status">{rascunho.situacao}</span>
        {rascunho.copias.length > 0 && (
          <label>
            Rascunho{" "}
            <select
              value={id}
              onChange={async (e) => {
                const novo = e.target.value
                await rascunho.salvar()
                selecionar(novo)
              }}
            >
              <option value="principal">Principal</option>
              {rascunho.copias.map((copia, i) => (
                <option
                  key={copia}
                  value={copia}
                >
                  Cópia {i + 1}
                </option>
              ))}
            </select>
          </label>
        )}
        <Button
          disabled={!rascunho.pronto || rascunho.conflito}
          onClick={() => void rascunho.salvar(true)}
        >
          Salvar rascunho
        </Button>
        {rascunho.conflito && (
          <>
            <Button onClick={() => void rascunho.hidratar(true)}>Recarregar versão gravada</Button>
            <Button
              onClick={async () => {
                const copia = await rascunho.salvarCopia()
                if (copia) selecionar(copia)
              }}
            >
              Salvar cópia
            </Button>
          </>
        )}
      </div>
      {rascunho.pronto && (
        <div className="field-columns">
          <div className="dynamic-fields">
            <div className="section-caption">
              <span>{lista.fields.length} CAMPOS NA ESTRUTURA</span>
            </div>
            {lista.fields.map((item, i) => {
              const campo = descreverCampo(modo, item.id, i)
              const erro = formState.errors.campos?.[i]?.valor?.message
              const campoId = `campo-${item.id}`
              return (
                <article
                  className="dynamic-card"
                  key={item.chaveFormulario}
                >
                  <div className="field-number">{String(i + 1).padStart(2, "0")}</div>
                  <div className="dynamic-body">
                    <div className="dynamic-heading">
                      <div>
                        <h3>
                          <label htmlFor={campoId}>{campo.titulo}</label>
                        </h3>
                        <span className={campo.obrigatorio ? "required-tag" : "optional-tag"}>
                          {campo.obrigatorio ? "OBRIGATÓRIO" : "OPCIONAL"}
                        </span>
                      </div>
                      {!campo.obrigatorio && modo !== "Chamado" && (
                        <button
                          title="Remover campo extra"
                          aria-label={`Remover ${campo.titulo}`}
                          onClick={() => lista.remove(i)}
                        >
                          <Icon name="trash" />
                        </button>
                      )}
                    </div>
                    <p>{campo.guia}</p>
                    <textarea
                      id={campoId}
                      maxLength={MAX_TEXTO}
                      aria-invalid={!!erro}
                      aria-describedby={erro ? `erro-${campoId}` : undefined}
                      {...register(`campos.${i}.valor`)}
                    />
                    {erro && (
                      <p
                        className="erro-local"
                        id={`erro-${campoId}`}
                        role="alert"
                      >
                        {erro}
                      </p>
                    )}
                  </div>
                  <button
                    className="field-record"
                    title="Gravar este campo"
                    disabled
                  >
                    <Icon name="mic" />
                  </button>
                </article>
              )
            })}
          </div>
          <aside className="consolidated-panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">PRÉVIA</span>
                <h2>Resultado consolidado</h2>
              </div>
              <span className="tag">SOMENTE LEITURA</span>
            </div>
            <div className="consolidated-content">
              {blocos.map((bloco) => (
                <section key={bloco.id}>
                  <h4>{bloco.titulo}</h4>
                  <p>{bloco.texto}</p>
                </section>
              ))}
            </div>
            {editorAberto && (
              <textarea
                aria-label="Texto consolidado"
                readOnly
                value={emTexto(blocos)}
              />
            )}
            <div className="final-actions">
              <Button
                icon="copy"
                disabled={!blocos.length}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(emTexto(blocos))
                    status("Texto copiado.")
                  } catch {
                    setEditorAberto(true)
                    status("Selecione o texto consolidado para copiar.")
                  }
                }}
              >
                Copiar
              </Button>
              <Button
                icon="file"
                onClick={() => setEditorAberto(!editorAberto)}
              >
                {editorAberto ? "Fechar texto" : "Abrir no Editor"}
              </Button>
              {modo === "Tarefa" && (
                <Button
                  kind="primary"
                  icon="list"
                  onClick={handleSubmit((dados) => openTask(consolidar(dados)))}
                >
                  Abrir na Lista de Tarefas
                </Button>
              )}
              <Button
                kind="ghost"
                icon="trash"
                onClick={() => setConfirmarRemocao(true)}
              >
                Limpar
              </Button>
            </div>
            {confirmarRemocao && (
              <div className="estado-local">
                <span>Remover este rascunho do navegador?</span>
                <Button onClick={() => setConfirmarRemocao(false)}>Cancelar remoção</Button>
                <Button
                  kind="danger"
                  onClick={async () => {
                    if (await rascunho.remover()) {
                      setConfirmarRemocao(false)
                      if (id !== "principal") selecionar("principal")
                    }
                  }}
                >
                  Remover rascunho
                </Button>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  )
})

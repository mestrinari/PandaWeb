import { useEffect, useState } from "react"

import { zodResolver } from "@hookform/resolvers/zod"
import { FormProvider, useForm, useFormContext } from "react-hook-form"

import { Dialogo } from "../../compartilhado/Dialogo"
import {
  Abas,
  BarraStatus,
  Button,
  Field,
  Icon,
  type IconName,
  StatusDot,
} from "../../compartilhado/ui"
import { useRepositorio } from "../../persistencia/contexto"
import { ConflitoDeRevisao } from "../../persistencia/contratos"
import { mensagemPersistencia } from "../../persistencia/feedback"
import { type Blocos, emTexto } from "./campo-vivo/consolidar"
import {
  type Configuracoes,
  configuracoesIniciais,
  esquemaConfiguracoes,
} from "./configuracoes/esquemas"

export function SettingsModal({
  onClose,
  onSave,
}: {
  onClose: () => void
  onSave: (dados?: Configuracoes) => void
}) {
  const [section, setSection] = useState("Carga de Modelos")
  const [showKey, setShowKey] = useState(false)
  const repositorio = useRepositorio()
  const form = useForm<Configuracoes>({
    defaultValues: configuracoesIniciais,
    resolver: zodResolver(esquemaConfiguracoes),
  })
  const { reset } = form
  const [revisao, setRevisao] = useState(0)
  const [carregando, setCarregando] = useState(true)
  const [mensagem, setMensagem] = useState("")
  const [conflito, setConflito] = useState(false)
  const [chave, setChave] = useState("pet/config")
  const [copias, setCopias] = useState<string[]>([])
  const [recarregar, setRecarregar] = useState(0)
  const [remover, setRemover] = useState(false)
  useEffect(() => {
    let ativo = true
    setCarregando(true)
    Promise.all([
      repositorio.ler(chave, esquemaConfiguracoes),
      repositorio.listar("pet/config/copia-", esquemaConfiguracoes),
    ])
      .then(([registro, lista]) => {
        if (!ativo) return
        setRevisao(registro?.revisao ?? 0)
        reset(registro?.dados ?? configuracoesIniciais)
        setCopias(lista.filter((r) => !r.removido).map((r) => r.chave))
        setConflito(false)
        setMensagem("")
      })
      .catch((erro) => {
        if (ativo) setMensagem(mensagemPersistencia(erro))
      })
      .finally(() => {
        if (ativo) setCarregando(false)
      })
    return () => {
      ativo = false
    }
  }, [repositorio, reset, chave, recarregar])
  const salvar = form.handleSubmit(
    async (dados) => {
      try {
        await repositorio.gravar(chave, esquemaConfiguracoes, dados, revisao)
        onSave(chave === "pet/config" ? dados : undefined)
      } catch (erro) {
        setConflito(erro instanceof ConflitoDeRevisao)
        setMensagem(mensagemPersistencia(erro))
      }
    },
    (erros) => {
      const campo = Object.keys(erros)[0] as keyof Configuracoes | undefined
      if (campo === "keepAlive") setSection("Carga de Modelos")
      setMensagem(
        campo === "keepAlive"
          ? "Informe de 0 a 120 minutos no campo keep_alive."
          : "Revise os valores da configuração.",
      )
      if (campo) requestAnimationFrame(() => form.setFocus(campo))
    },
  )

  const sections: Array<[string, IconName, string]> = [
    ["Carga de Modelos", "cpu", "Ollama e keep_alive"],
    ["IA Revisora PT-BR", "spark", "Modelo e estilo"],
    ["Base de Conhecimento", "database", "RAG e chunks"],
    ["Gatilhos", "layers", "Estruturas personalizadas"],
    ["Formatação por Voz", "wave", "Regras automáticas"],
    ["Voz Fish Audio", "volume", "API e referências"],
  ]
  return (
    <Dialogo
      tema="urbano"
      wide
      title="Configurar IAs — Pet AI"
      subtitle="Modelos, conhecimento, automações e voz"
      onClose={onClose}
      footer={
        <>
          {mensagem && <span role="status">{mensagem}</span>}
          {conflito && (
            <>
              <Button onClick={() => setRecarregar((n) => n + 1)}>Recarregar versão gravada</Button>
              <Button
                onClick={form.handleSubmit(async (dados) => {
                  try {
                    const id = "pet/config/copia-" + crypto.randomUUID()
                    await repositorio.gravar(id, esquemaConfiguracoes, dados, 0)
                    setChave(id)
                  } catch (erro) {
                    setMensagem(mensagemPersistencia(erro))
                  }
                })}
              >
                Salvar cópia
              </Button>
            </>
          )}
          {remover ? (
            <>
              <Button onClick={() => setRemover(false)}>Cancelar remoção</Button>
              <Button
                kind="danger"
                disabled={carregando}
                onClick={async () => {
                  try {
                    await repositorio.gravar(chave, esquemaConfiguracoes, null, revisao)
                    if (chave !== "pet/config") setChave("pet/config")
                    else {
                      setRecarregar((n) => n + 1)
                      onSave(configuracoesIniciais)
                    }
                    setRemover(false)
                  } catch (erro) {
                    setMensagem(mensagemPersistencia(erro))
                    setConflito(erro instanceof ConflitoDeRevisao)
                  }
                }}
              >
                Remover deste navegador
              </Button>
            </>
          ) : (
            <Button
              kind="ghost"
              onClick={() => setRemover(true)}
            >
              Limpar configuração
            </Button>
          )}
          <Button onClick={onClose}>Fechar</Button>
          <Button
            kind="primary"
            icon="check"
            onClick={salvar}
            disabled={carregando || conflito || form.formState.isSubmitting}
          >
            Salvar configurações
          </Button>
        </>
      }
    >
      <div className="settings-layout">
        <nav className="settings-nav">
          {sections.map(([name, icon, meta], i) => (
            <button
              className={section === name ? "active" : ""}
              onClick={() => setSection(name)}
              key={name}
            >
              <span className="settings-index">{String(i + 1).padStart(2, "0")}</span>
              <Icon name={icon} />
              <span>
                <strong>{name}</strong>
                <small>{meta}</small>
              </span>
              {i < 2 || i === 5 ? <StatusDot tone="green" /> : null}
            </button>
          ))}
        </nav>
        <div className="settings-content">
          {copias.length > 0 && (
            <Field label="Configuração local">
              <select
                value={chave}
                onChange={(e) => setChave(e.target.value)}
              >
                <option value="pet/config">Principal</option>
                {copias.map((copia, i) => (
                  <option
                    key={copia}
                    value={copia}
                  >
                    Cópia {i + 1}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <FormProvider {...form}>
            {carregando ? (
              <p role="status">Carregando configurações…</p>
            ) : (
              <>
                {section === "Carga de Modelos" && <SettingsModels />}
                {section === "IA Revisora PT-BR" && <SettingsReviewer />}
                {section === "Base de Conhecimento" && <SettingsRag />}
                {section === "Gatilhos" && <SettingsTriggers />}
                {section === "Formatação por Voz" && <SettingsFormatting />}
                {section === "Voz Fish Audio" && (
                  <SettingsFish
                    showKey={showKey}
                    setShowKey={setShowKey}
                  />
                )}
              </>
            )}
          </FormProvider>
        </div>
      </div>
    </Dialogo>
  )
}

function SettingsHeader({
  eyebrow,
  title,
  copy,
}: {
  eyebrow: string
  title: string
  copy: string
}) {
  return (
    <div className="settings-header">
      <span className="eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      <p>{copy}</p>
    </div>
  )
}

function SettingsModels() {
  const { register, setValue, watch } = useFormContext<Configuracoes>()
  return (
    <>
      <SettingsHeader
        eyebrow="OLLAMA"
        title="Carga de Modelos"
        copy="Defina o modelo principal e por quanto tempo ele permanece carregado na memória."
      />
      <div className="connection-banner">
        <span className="connection-icon">
          <Icon name="check" />
        </span>
        <div>
          <strong>Ollama conectado</strong>
          <p>Servidor local respondendo em 18 ms</p>
        </div>
        <Button icon="refresh">Testar conexão</Button>
      </div>
      <section className="settings-card">
        <div className="settings-card-title">
          <Icon name="cpu" />
          <div>
            <h3>Modelo principal</h3>
            <p>Usado para conversar com o Pet e estruturar conteúdos.</p>
          </div>
        </div>
        <Field label="Modelo Ollama">
          <select {...register("modelo")}>
            <option value="llama3.2:3b">llama3.2:3b · 2.0 GB</option>
            <option value="qwen2.5:7b">qwen2.5:7b · 4.7 GB</option>
          </select>
        </Field>
        <Field label="keep_alive">
          <div className="input-suffix">
            <input
              type="number"
              min="0"
              max="120"
              {...register("keepAlive", { valueAsNumber: true })}
            />
            <span>minutos</span>
          </div>
        </Field>
      </section>
      <div className="info-callout">
        <Icon name="activity" />
        <p>
          O modelo permanecerá na memória entre operações para reduzir o tempo de resposta. Com a
          configuração atual, o consumo estimado é de <strong>2,4 GB de VRAM</strong>.
        </p>
      </div>
    </>
  )
}

function SettingsReviewer() {
  const { register, setValue, watch } = useFormContext<Configuracoes>()
  return (
    <>
      <SettingsHeader
        eyebrow="REVISÃO"
        title="IA Revisora PT-BR"
        copy="Ajuste clareza e gramática sem perder o sentido da transcrição original."
      />
      <section className="settings-card">
        <label className="switch-row">
          <span>
            <strong>Habilitar revisora PT-BR</strong>
            <small>Disponibiliza a revisão após transcrever</small>
          </span>
          <input
            type="checkbox"
            {...register("revisora")}
          />
          <i />
        </label>
        <label className="switch-row">
          <span>
            <strong>Revisar automaticamente</strong>
            <small>Executa a revisão ao concluir a transcrição</small>
          </span>
          <input
            type="checkbox"
            {...register("automatica")}
          />
          <i />
        </label>
      </section>
      <section className="settings-card">
        <div className="split-fields">
          <Field label="Modelo">
            <select
              disabled
              aria-label="Modelo da revisora"
            >
              <option>llama3.2:3b</option>
            </select>
          </Field>
          <Field label="Estilo">
            <div className="segmented full">
              {(["Fluente", "Conservador"] as const).map((estilo) => (
                <button
                  key={estilo}
                  aria-pressed={watch("estilo") === estilo}
                  className={watch("estilo") === estilo ? "active" : ""}
                  onClick={() => setValue("estilo", estilo, { shouldDirty: true })}
                >
                  {estilo}
                </button>
              ))}
            </div>
          </Field>
        </div>
        <Field label="Temperatura">
          <input
            type="range"
            {...register("temperatura", { valueAsNumber: true })}
          />
        </Field>
        <Field label="System Prompt customizado">
          <textarea
            maxLength={2000}
            {...register("prompt")}
          />
        </Field>
        <div className="align-right">
          <Button
            kind="ghost"
            icon="undo"
            onClick={() => setValue("prompt", configuracoesIniciais.prompt, { shouldDirty: true })}
          >
            Restaurar padrão
          </Button>
        </div>
      </section>
    </>
  )
}

function SettingsRag() {
  return (
    <>
      <SettingsHeader
        eyebrow="CONHECIMENTO"
        title="Base RAG & Chunks"
        copy="Gerencie documentos locais usados para contextualizar respostas e estruturas."
      />
      <div className="stats-grid">
        <div>
          <span>DOCUMENTOS</span>
          <strong>24</strong>
          <small>3 atualizados hoje</small>
        </div>
        <div>
          <span>CHUNKS</span>
          <strong>1.842</strong>
          <small>Índice saudável</small>
        </div>
        <div>
          <span>TAMANHO</span>
          <strong>18,6 MB</strong>
          <small>Última sync 14:08</small>
        </div>
      </div>
      <section className="settings-card">
        <div className="settings-card-title">
          <Icon name="database" />
          <div>
            <h3>Base local</h3>
            <p>Formatos aceitos: .md, .txt e .manote</p>
          </div>
        </div>
        <div className="rag-actions">
          <Button
            kind="primary"
            icon="plus"
          >
            Importar documento
          </Button>
          <Button icon="refresh">Sincronizar Glossário no RAG</Button>
        </div>
        <div className="danger-zone">
          <div>
            <strong>Limpar Base RAG</strong>
            <p>Remove documentos, chunks e o índice vetorial.</p>
          </div>
          <Button
            kind="danger"
            icon="trash"
          >
            Limpar base
          </Button>
        </div>
      </section>
    </>
  )
}

function SettingsTriggers() {
  const { register, setValue, watch } = useFormContext<Configuracoes>()
  return (
    <>
      <SettingsHeader
        eyebrow="AUTOMAÇÕES"
        title="Gatilhos e Estruturas"
        copy="Detecte intenções faladas e aplique automaticamente a estrutura correta."
      />
      <div className="trigger-editor">
        <aside>
          <div className="trigger-list-heading">
            <span>REGRAS</span>
            <button>
              <Icon name="plus" />
            </button>
          </div>
          {["Criar tarefa", "Abrir chamado", "Texto livre", "Resumo técnico"].map((x, i) => (
            <button
              className={i === 0 ? "active" : ""}
              key={x}
            >
              <span>{x}</span>
              <small>{i === 0 ? "3 gatilhos" : "2 gatilhos"}</small>
            </button>
          ))}
          <div className="trigger-actions">
            <button>Remover</button>
            <button>Restaurar padrões</button>
          </div>
        </aside>
        <section>
          <Field label="Nome da regra">
            <input
              maxLength={80}
              {...register("regraNome")}
            />
          </Field>
          <Field label="Modo">
            <select {...register("regraModo")}>
              <option>Tarefa</option>
              <option>Chamado</option>
              <option>Texto</option>
            </select>
          </Field>
          <Field label="Gatilhos separados por |">
            <input
              maxLength={500}
              {...register("gatilhos")}
            />
          </Field>
          <Field label="Estrutura de saída">
            <textarea
              maxLength={1000}
              {...register("estrutura")}
            />
          </Field>
        </section>
      </div>
    </>
  )
}

function SettingsFormatting() {
  const { register, setValue, watch } = useFormContext<Configuracoes>()
  return (
    <>
      <SettingsHeader
        eyebrow="VOZ"
        title="Formatação Automática"
        copy="Transforme comandos de voz em quebras, listas e marcações durante a captura."
      />
      <section className="settings-card">
        <label className="switch-row">
          <span>
            <strong>Habilitar formatação por gatilho</strong>
            <small>Aplica regras durante a transcrição</small>
          </span>
          <input
            type="checkbox"
            {...register("formatacao")}
          />
          <i />
        </label>
      </section>
      <section className="settings-card">
        <div className="code-header">
          <span>REGRAS EM LINHA</span>
          <Button
            kind="ghost"
            icon="undo"
            onClick={() => setValue("regras", configuracoesIniciais.regras, { shouldDirty: true })}
          >
            Restaurar exemplos
          </Button>
        </div>
        <textarea
          aria-label="Regras em linha"
          className="code-editor"
          maxLength={2000}
          {...register("regras")}
        />
      </section>
    </>
  )
}

function SettingsFish({
  showKey,
  setShowKey,
}: {
  showKey: boolean
  setShowKey: (x: boolean) => void
}) {
  const { register } = useFormContext<Configuracoes>()
  return (
    <>
      <SettingsHeader
        eyebrow="FISH AUDIO API"
        title="Voz Fish Audio"
        copy="Configure conexão, referências de voz e expressividade da síntese."
      />
      <div className="connection-banner">
        <span className="connection-icon">
          <Icon name="check" />
        </span>
        <div>
          <strong>API configurada</strong>
          <p>Último teste concluído agora</p>
        </div>
        <Button icon="refresh">Testar conexão</Button>
      </div>
      <section className="settings-card">
        <div className="settings-card-title">
          <Icon name="key" />
          <div>
            <h3>Conexão</h3>
            <p>A chave fica fora da gravação neste navegador.</p>
          </div>
        </div>
        <Field label="API Key">
          <div className="password-field">
            <input
              type={showKey ? "text" : "password"}
              autoComplete="off"
              placeholder="Credencial fora do armazenamento local"
            />
            <button
              aria-label={showKey ? "Ocultar chave" : "Mostrar chave"}
              onClick={() => setShowKey(!showKey)}
            >
              <Icon name="eye" />
            </button>
          </div>
        </Field>
        <div className="split-fields">
          <Field label="Modelo">
            <select {...register("modeloFish")}>
              <option>s1</option>
              <option>speech-1.5</option>
            </select>
          </Field>
          <Field label="Reference ID">
            <input
              maxLength={100}
              {...register("referencia")}
            />
          </Field>
        </div>
        <Field label="Pasta de áudios">
          <div className="inline-control">
            <input
              maxLength={240}
              {...register("pasta")}
            />
            <Button icon="folder">Abrir</Button>
          </div>
        </Field>
      </section>
      <section className="settings-card compact">
        <label className="check-row">
          <input
            type="checkbox"
            {...register("emocional")}
          />
          <span>Formatação emocional</span>
        </label>
        <label className="check-row">
          <input
            type="checkbox"
            {...register("normalizar")}
          />
          <span>Normalizar intensidade em listas</span>
        </label>
        <Field label="Tags personalizadas">
          <input
            maxLength={300}
            {...register("tags")}
          />
        </Field>
      </section>
    </>
  )
}

export function TaskModal({
  onClose,
  onCreate,
  blocos,
}: {
  onClose: () => void
  onCreate: () => void
  blocos: Blocos
}) {
  const content = emTexto(blocos)
  return (
    <Dialogo
      tema="urbano"
      title="Confirmar tarefa"
      subtitle="Revise o conteúdo antes de criar"
      onClose={onClose}
      footer={
        <>
          <div className="save-feedback">
            <Icon name="check" />
            Tudo pronto para salvar
          </div>
          <Button onClick={onClose}>Cancelar</Button>
          <Button
            kind="primary"
            icon="check"
            onClick={onCreate}
          >
            Criar e abrir tarefa
          </Button>
        </>
      }
    >
      <div className="task-modal-body">
        <div className="task-summary">
          <div className="task-summary-icon">
            <Icon name="list" />
          </div>
          <div>
            <span className="eyebrow">NOVA TAREFA</span>
            <h2>{blocos[0]?.texto}</h2>
            <p>{blocos.length} campos · Lista de Tarefas simulada</p>
          </div>
          <span className="tag success">PRONTA</span>
        </div>
        <section className="preview-block">
          <div className="preview-title">
            <span>TAREFA E CHECKLIST</span>
            <span>Somente leitura</span>
          </div>
          <div className="task-preview">
            {blocos.map((bloco) => (
              <div key={bloco.id}>
                <strong>{bloco.titulo}</strong>
                <p>{bloco.texto}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="preview-block notes">
          <div className="preview-title">
            <span>TEXTO PARA AS ANOTAÇÕES</span>
            <span>{content.length} caracteres</span>
          </div>
          <p>{content}</p>
        </section>
        <div className="modal-note">
          <Icon name="activity" />
          <span>Se precisar alterar algo, cancele e edite os campos no Campo Vivo.</span>
        </div>
      </div>
    </Dialogo>
  )
}

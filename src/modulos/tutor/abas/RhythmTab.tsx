import { Suspense, lazy, useEffect, useRef, useState } from "react"

import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"

import { jobMusicaTerminal } from "../../../api/musica/contrato"
import type { PresetEstudo, SugestaoEstudo } from "../../../audio/estudo/preset"
import type { TransporteEstudo } from "../../../audio/estudo/transporte"
import type { SessaoAudio, Take } from "../../../audio/sessao/SessaoAudio"
import { BotaoTutor as B, CampoTutor as F, Icon as G } from "../../../compartilhado/ui"
import { ConflitoDeRevisao } from "../../../persistencia/contratos"
import { mensagemPersistencia } from "../../../persistencia/feedback"
import OndaRitmicaCard from "../OndaRitmicaCard"
import { Section, Waveform } from "../Paineis"
import { type Preset, esquemaPreset, presetsIniciais } from "../presets/esquemas"
import { usePresets } from "../presets/usePresets"
import type { useAnaliseMusical } from "../useAnaliseMusical"

const RenameModal = lazy(() => import("../RenameModal"))

function tempo(segundos: number) {
  return `${String(Math.floor(segundos / 60)).padStart(2, "0")}:${String(segundos % 60).padStart(2, "0")}`
}

export default function RhythmTab({
  nomeSessao,
  revisaoSessao,
  temTake,
  take,
  audio,
  transporteEstudo,
  analise,
  ajusteEstudo,
  sugerirEstudo,
}: {
  nomeSessao: string
  revisaoSessao: number
  temTake: boolean
  take?: Take | null
  audio?: SessaoAudio
  transporteEstudo?: TransporteEstudo | null
  analise?: ReturnType<typeof useAnaliseMusical>
  ajusteEstudo?: PresetEstudo
  sugerirEstudo(valor: SugestaoEstudo): void
}) {
  const [modoRitmo, setModoRitmo] = useState<"direct" | "hpss">("direct")
  const [highpassHz, setHighpassHz] = useState(80)
  const [prominenceRatio, setProminenceRatio] = useState(0.06)
  const [minDistanceMs, setMinDistanceMs] = useState(40)
  const jobRitmo = analise?.jobsAtivos.rhythm
  const rodandoRitmo = Boolean(jobRitmo && !jobMusicaTerminal(jobRitmo))
  const jobLoudness = analise?.jobsAtivos.loudness
  const rodandoLoudness = Boolean(jobLoudness && !jobMusicaTerminal(jobLoudness))
  const ritmo = analise?.resultados?.rhythm
  const loudness = analise?.resultados?.loudness
  const erroAnalise = analise?.erros.rhythm ?? analise?.erros.loudness
  const presets = usePresets(revisaoSessao)
  const [mensagem, setMensagem] = useState("")
  const importacao = useRef<HTMLInputElement>(null)
  const [conflito, setConflito] = useState(false)
  const [renomear, setRenomear] = useState(false)
  const [acao, setAcao] = useState<"preset" | "historico" | null>(null)
  const form = useForm<Preset>({
    defaultValues: presetsIniciais.refrao,
    resolver: zodResolver(esquemaPreset),
  })
  const { register, reset, watch, formState } = form
  const [inicio, fim] = watch(["inicio", "fim"])
  const { carregar, pronto } = presets
  const [selecionado, setSelecionado] = useState("")
  const selecionar = (id: string) => setSelecionado(id)
  const [formPronto, setFormPronto] = useState(false)
  useEffect(() => {
    if (!pronto) return
    const item = carregar(selecionado)
    reset(item ?? { ...presetsIniciais.refrao, nome: "" })
    setFormPronto(true)
  }, [pronto, selecionado, reset])

  async function salvar(dados: Preset, copia = false) {
    const id = copiarId(copia)
    try {
      await presets.gravar(id, dados, "salvar")
      selecionar(id)
      reset(dados)
      setConflito(false)
      setMensagem("Ajuste salvo neste navegador.")
    } catch (erro) {
      setConflito(erro instanceof ConflitoDeRevisao)
      setMensagem(mensagemPersistencia(erro))
    }
  }

  function copiarId(novo: boolean) {
    return novo || !selecionado ? crypto.randomUUID() : selecionado
  }

  async function recarregar() {
    try {
      const dados = await presets.recarregar(selecionado)
      reset(dados ?? { ...presetsIniciais.refrao, nome: "" })
      if (!dados) selecionar("")
      setConflito(false)
      setMensagem("Versão gravada carregada.")
    } catch (erro) {
      setMensagem(mensagemPersistencia(erro))
    }
  }

  function exportar(dados: Preset) {
    const blob = new Blob(
      [JSON.stringify({ versao: dados.estudo ? 2 : 1, ajuste: dados }, null, 2)],
      { type: "application/json" },
    )
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "panda-ajuste-de-estudo.json"
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setMensagem("Exportação do ajuste iniciada.")
  }

  async function importar(arquivo: File) {
    try {
      if (arquivo.size > 16384) throw new Error("Tamanho do arquivo excedido.")
      const pacote: unknown = JSON.parse(await arquivo.text())
      if (
        typeof pacote !== "object" ||
        !pacote ||
        !("versao" in pacote) ||
        ![1, 2].includes(pacote.versao as number) ||
        !("ajuste" in pacote)
      ) {
        throw new Error("Formato de ajuste inválido.")
      }
      const dados = esquemaPreset.parse(pacote.ajuste)
      await salvar(dados, true)
    } catch {
      setMensagem(
        "Não foi possível importar. Escolha um JSON de ajuste v1 ou v2 válido de até 16 KiB.",
      )
    }
  }

  function comEstudo(dados: Preset) {
    return ajusteEstudo ? { ...dados, estudo: ajusteEstudo } : dados
  }

  function carregarDaLista(id: string) {
    selecionar(id)
    setConflito(false)
    setMensagem("")
    reset(carregar(id) ?? { ...presetsIniciais.refrao, nome: "" })
  }
  function exportarRitmoJson() {
    const dados = { ritmo: ritmo ?? null, loudness: loudness ?? null }
    const blob = new Blob([JSON.stringify(dados, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "panda-ritmo.json"
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div className="tab-stack">
      <div className="rhythm-toolbar">
        <B
          primary
          disabled={!analise?.disponivel || !temTake || rodandoRitmo}
          onClick={() =>
            void analise?.executar("rhythm", {
              mode: modoRitmo,
              highpass_hz: highpassHz,
              prominence_ratio: prominenceRatio,
              min_distance_ms: minDistanceMs,
            })
          }
        >
          {rodandoRitmo ? "Analisando ritmo…" : "Analisar ritmo"}
        </B>
        {rodandoRitmo && <B onClick={() => void analise?.cancelar("rhythm")}>Cancelar</B>}
        <div className="seg-control">
          <button
            type="button"
            className={modoRitmo === "direct" ? "active" : ""}
            onClick={() => setModoRitmo("direct")}
          >
            Áudio direto
          </button>
          <button
            type="button"
            className={modoRitmo === "hpss" ? "active" : ""}
            onClick={() => setModoRitmo("hpss")}
          >
            Percussão HPSS
          </button>
        </div>
        <B
          disabled={!analise?.disponivel || !temTake || rodandoLoudness}
          onClick={() => void analise?.executar("loudness")}
        >
          {rodandoLoudness ? "Medindo…" : "Medir loudness"}
        </B>
        <B
          disabled={!analise?.disponivel || analise.verificandoSaude}
          onClick={() => void analise?.verificarSaude()}
        >
          {analise?.verificandoSaude ? "Verificando…" : "Verificar ambiente"}
        </B>
        <span />
        <B
          disabled={!ritmo && !loudness}
          onClick={exportarRitmoJson}
        >
          JSON
        </B>
      </div>
      {erroAnalise && <p role="alert">{erroAnalise}</p>}
      {(ritmo || loudness) && (
        <div className="summary-strip">
          <div>
            <small>ANDAMENTO DETECTADO</small>
            <strong>{ritmo ? `${ritmo.bpm || "—"} BPM` : "—"}</strong>
            <span>
              {ritmo ? `${ritmo.compasso} · modo ${ritmo.modo}` : "Aguardando análise de ritmo"}
            </span>
          </div>
          <div>
            <small>BATIDAS E ATAQUES</small>
            <strong>{ritmo ? `${ritmo.totalBeats} beats` : "—"}</strong>
            <span>
              {ritmo
                ? `${ritmo.totalDownbeats} compassos · ${ritmo.totalOnsets} onsets`
                : "Beat This! + Onsets"}
            </span>
          </div>
          <div>
            <small>LOUDNESS INTEGRADO</small>
            <strong>
              {loudness?.integratedLufs != null
                ? `${loudness.integratedLufs.toFixed(1)} LUFS`
                : "—"}
            </strong>
            <span>
              {loudness?.samplePeakDbfs != null
                ? `Pico ${loudness.samplePeakDbfs.toFixed(1)} dBFS`
                : "ITU-R BS.1770"}
            </span>
          </div>
        </div>
      )}
      {ritmo && take && (
        <OndaRitmicaCard
          take={take}
          ritmo={ritmo}
          audio={audio}
          transporteEstudo={transporteEstudo}
        />
      )}
      <div className="rhythm-layout">
        {!temTake && (
          <Section
            title="Prévia ilustrativa de Ritmo"
            note="Importe ou grave um take para usar o transporte de estudo."
          >
            <div
              className="transport"
              inert
            >
              <button className="big-play">
                <G name="play" />
              </button>
              <div>
                <strong>{nomeSessao}</strong>
                <span>01:42 · 96 BPM · 4/4</span>
              </div>
              <B>Pausar</B>
              <B icon="stop">Parar</B>
              <button className="bookmark">Marcar início aqui</button>
              <button className="bookmark">Marcar fim aqui</button>
            </div>
            <Waveform />
            <div className="loop-sliders">
              <F label={`Início · ${tempo(inicio)}`}>
                <input
                  type="range"
                  min={0}
                  max={101}
                  disabled={!formPronto}
                  {...register("inicio", { valueAsNumber: true })}
                />
              </F>
              <F label={`Fim · ${tempo(fim)}`}>
                <input
                  type="range"
                  min={1}
                  max={102}
                  disabled={!formPronto}
                  {...register("fim", { valueAsNumber: true })}
                />
              </F>
            </div>
            <div className="study-controls">
              <label>
                <input
                  type="checkbox"
                  disabled={!formPronto}
                  {...register("repetir")}
                />{" "}
                Repetir trecho
              </label>
              <F label="Contagem inicial">
                <select
                  disabled={!formPronto}
                  {...register("contagem")}
                >
                  <option value="0">Sem contagem</option>
                  <option value="2">2 tempos</option>
                  <option value="4">4 tempos</option>
                </select>
              </F>
              <F label="Velocidade">
                <input
                  type="range"
                  min={25}
                  max={150}
                  disabled={!formPronto}
                  {...register("velocidade", { valueAsNumber: true })}
                />
              </F>
              <F label="Cliques">
                <input
                  type="range"
                  disabled={!formPronto}
                  {...register("cliques", { valueAsNumber: true })}
                />
              </F>
            </div>
          </Section>
        )}
        <div className="side-stack">
          <Section title="Ajustes de estudo">
            <F label="Ajuste selecionado">
              <select
                disabled={!pronto}
                value={selecionado}
                onChange={(e) => carregarDaLista(e.target.value)}
              >
                <option value="">Novo ajuste</option>
                {presets.itens.map(({ id, preset }) => (
                  <option
                    key={id}
                    value={id}
                  >
                    {preset.nome} · {tempo(preset.inicio)}–{tempo(preset.fim)}
                  </option>
                ))}
              </select>
            </F>
            <F label="Nome do ajuste">
              <input
                maxLength={80}
                disabled={!formPronto}
                {...register("nome")}
              />
            </F>
            {Object.values(formState.errors).map((erro, i) => (
              <p
                key={i}
                role="alert"
              >
                {erro.message}
              </p>
            ))}
            <div className="compact-actions">
              <button
                onClick={() => void recarregar()}
                disabled={!selecionado || !pronto || presets.ocupado}
              >
                Carregar
              </button>
              <button
                onClick={form.handleSubmit((dados) => salvar(comEstudo(dados)))}
                disabled={!formPronto || conflito || presets.ocupado || formState.isSubmitting}
              >
                Salvar
              </button>
              <button
                onClick={() => setRenomear(true)}
                disabled={!selecionado || !pronto || presets.ocupado}
              >
                Renomear…
              </button>
              <button
                onClick={() => setAcao("preset")}
                disabled={!selecionado || !pronto || presets.ocupado}
              >
                Excluir…
              </button>
              <button onClick={form.handleSubmit((dados) => exportar(comEstudo(dados)))}>
                Exportar
              </button>
              {temTake && (
                <button
                  onClick={form.handleSubmit((dados) =>
                    sugerirEstudo({ legado: dados, estudo: dados.estudo, nome: dados.nome }),
                  )}
                >
                  Selecionar para o take
                </button>
              )}
              <button
                onClick={() => importacao.current?.click()}
                disabled={!pronto || presets.ocupado}
              >
                Importar
              </button>
              <input
                ref={importacao}
                type="file"
                accept=".json,application/json"
                aria-label="Arquivo de ajuste"
                hidden
                onChange={(e) => {
                  const arquivo = e.currentTarget.files?.[0]
                  e.currentTarget.value = ""
                  if (arquivo) void importar(arquivo)
                }}
              />
              {conflito && (
                <button onClick={form.handleSubmit((dados) => salvar(comEstudo(dados), true))}>
                  Salvar cópia
                </button>
              )}
            </div>
            {(mensagem || Boolean(presets.erro)) && (
              <p role="status">{mensagem || mensagemPersistencia(presets.erro)}</p>
            )}
            {acao === "preset" && (
              <div className="compact-actions">
                <span>Excluir o ajuste selecionado deste navegador?</span>
                <button onClick={() => setAcao(null)}>Cancelar exclusão</button>
                <button
                  disabled={presets.ocupado}
                  onClick={async () => {
                    try {
                      await presets.gravar(selecionado, null, "excluir")
                      carregarDaLista("")
                      setAcao(null)
                      setMensagem("Ajuste removido.")
                    } catch (erro) {
                      setMensagem(mensagemPersistencia(erro))
                      setConflito(erro instanceof ConflitoDeRevisao)
                    }
                  }}
                >
                  Excluir ajuste
                </button>
              </div>
            )}
          </Section>
          <Section title="BPM & compasso">
            <div className="global-row">
              <F label="BPM manual">
                <input
                  inputMode="numeric"
                  type="number"
                  min={30}
                  max={300}
                  disabled={!formPronto}
                  {...register("bpm", { valueAsNumber: true })}
                />
              </F>
              <F label="Compasso">
                <select
                  disabled={!formPronto}
                  {...register("compasso")}
                >
                  <option>4/4</option>
                  <option>3/4</option>
                  <option>6/8</option>
                </select>
              </F>
            </div>
            {ritmo && ritmo.bpm > 0 && (
              <B
                onClick={() => {
                  form.setValue("bpm", Math.min(300, Math.max(30, ritmo.bpm)), {
                    shouldDirty: true,
                  })
                  form.setValue("compasso", ritmo.compasso, { shouldDirty: true })
                  setMensagem(
                    `BPM ${ritmo.bpm} e compasso ${ritmo.compasso} aplicados ao formulário.`,
                  )
                }}
              >
                Aplicar {ritmo.bpm} BPM ({ritmo.compasso})
              </B>
            )}
          </Section>
        </div>
      </div>
      <details className="t-accordion">
        <summary>
          Beat This! / Onsets / Ruptures{" "}
          <span>3 motores · {modoRitmo === "hpss" ? "HPSS" : "Direto"}</span>
        </summary>
        <div className="accordion-body parameter-grid">
          <F label="Highpass (Hz)">
            <input
              type="number"
              min={20}
              max={500}
              value={highpassHz}
              onChange={(e) => setHighpassHz(Number(e.target.value) || 80)}
            />
          </F>
          <F label="Proeminência">
            <input
              type="number"
              min={0.01}
              max={0.5}
              step={0.01}
              value={prominenceRatio}
              onChange={(e) => setProminenceRatio(Number(e.target.value) || 0.06)}
            />
          </F>
          <F label="Distância mín. (ms)">
            <input
              type="number"
              min={10}
              max={500}
              value={minDistanceMs}
              onChange={(e) => setMinDistanceMs(Number(e.target.value) || 40)}
            />
          </F>
        </div>
      </details>
      <Section
        title="Resultado por trecho"
        note={
          ritmo
            ? "Clique em um trecho para preparar o loop no painel de estudo"
            : "Prévia ilustrativa até analisar o take"
        }
      >
        <div className="result-chips">
          {ritmo ? (
            ritmo.trechos.length ? (
              ritmo.trechos.map((t) => (
                <button
                  type="button"
                  key={`${t.rotulo}-${t.inicio}`}
                  onClick={() => {
                    if (!temTake) return
                    sugerirEstudo({
                      nome: t.rotulo,
                      legado: {
                        inicio: t.inicio,
                        fim: t.fim,
                        bpm: Math.min(300, Math.max(30, t.bpm || ritmo.bpm || 96)),
                        compasso: ritmo.compasso,
                        contagem: "4",
                        repetir: true,
                        velocidade: 100,
                        cliques: 62,
                      },
                    })
                  }}
                >
                  {t.rotulo} · {t.bpm} BPM ({Math.round(t.inicio)}s–{Math.round(t.fim)}s)
                </button>
              ))
            ) : (
              <span>Nenhuma batida detectada neste trecho.</span>
            )
          ) : (
            <span>Nenhum trecho analisado ainda.</span>
          )}
        </div>
      </Section>
      <details className="t-accordion">
        <summary>Histórico local de ajustes e sessões</summary>
        <div className="accordion-body">
          {presets.historico.length ? (
            <ul>
              {presets.historico.map((evento) => (
                <li key={evento.id}>
                  {new Date(evento.instante).toLocaleString("pt-BR")} · {evento.acao} ·{" "}
                  {evento.nome}
                </li>
              ))}
            </ul>
          ) : (
            <p>Nenhuma alteração registrada.</p>
          )}
          {acao === "historico" ? (
            <div className="compact-actions">
              <button onClick={() => setAcao(null)}>Cancelar</button>
              <button
                onClick={async () => {
                  try {
                    await presets.limparHistorico()
                    setAcao(null)
                    setMensagem("Histórico local removido.")
                  } catch (erro) {
                    setMensagem(mensagemPersistencia(erro))
                  }
                }}
              >
                Confirmar limpeza
              </button>
            </div>
          ) : (
            <B
              onClick={() => setAcao("historico")}
              disabled={!presets.historico.length}
            >
              Limpar histórico
            </B>
          )}
        </div>
      </details>
      {renomear && (
        <Suspense fallback={<p role="status">Carregando diálogo…</p>}>
          <RenameModal
            nome={carregar(selecionado)?.nome ?? ""}
            onClose={() => setRenomear(false)}
            onSave={async (nome) => {
              const atual = carregar(selecionado)
              if (!atual) throw new Error("Ajuste ausente.")
              await presets.gravar(selecionado, { ...atual, nome }, "renomear")
              form.setValue("nome", nome)
              setRenomear(false)
              setMensagem("Ajuste renomeado.")
            }}
            onReload={async () => (await presets.recarregar(selecionado))?.nome ?? ""}
            onCopy={async (nome) => {
              const id = copiarId(true)
              await presets.gravar(id, { ...form.getValues(), nome }, "salvar")
              selecionar(id)
              setRenomear(false)
              setMensagem("Cópia do ajuste salva.")
            }}
          />
        </Suspense>
      )}
    </div>
  )
}

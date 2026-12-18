import { Suspense, lazy, useEffect, useState, useSyncExternalStore } from "react"

import { useForm, useWatch } from "react-hook-form"
import { createStore, useStore } from "zustand"

import { BotaoTutor as B, CampoTutor as F } from "../../compartilhado/ui"
import Metronomo from "../../componentes/Metronomo.tsx"
import type { SessaoAudio, Take } from "../sessao/SessaoAudio"
import { useEstadoAudio } from "../sessao/useSessaoAudio"
import "./painel.css"
import {
  type PresetEstudo,
  type SugestaoEstudo,
  adaptarPreset,
  framesDoTake,
  identificar,
} from "./preset"
import { type Ajuste, type Regiao, validarAjuste } from "./regiao"
import { TransporteEstudo } from "./transporte"

const Onda = lazy(() => import("./OndaEstudo"))

export default function PainelEstudo({
  audio,
  take,
  exibir,
  sugestao,
  confirmar,
  aoMudarTransporte,
}: {
  audio: SessaoAudio
  take: Take
  exibir: boolean
  sugestao: SugestaoEstudo | null
  confirmar(valor: PresetEstudo): void
  aoMudarTransporte?: (transporte: TransporteEstudo | null) => void
}) {
  const frames = framesDoTake(take)
  const [transporte] = useState(() => new TransporteEstudo(audio, take))
  const estado = useSyncExternalStore(transporte.assinar, transporte.ler)
  const [preferencias] = useState(() =>
    createStore<{ ajuste: Ajuste; zoom: number }>(() => ({
      ajuste: {
        regiao: { inicio: 0, fim: frames },
        modo: "taxa",
        velocidade: 100,
        bpm: 96,
        cliques: 40,
        contagem: "0",
        compasso: "4/4",
        repetir: true,
      },
      zoom: 1,
    })),
  )
  const ajuste = useStore(preferencias, (s) => s.ajuste)
  const zoom = useStore(preferencias, (s) => s.zoom)
  const { volume } = useEstadoAudio(audio)
  const { register, handleSubmit, setValue, reset, control, getValues } = useForm({
    defaultValues: ajuste,
  })
  const [inicio, fim] = useWatch({ control, name: ["regiao.inicio", "regiao.fim"] })
  const [erro, setErro] = useState("")
  const [ondaFalhou, setOndaFalhou] = useState(false)
  const [cursor, setCursor] = useState(0)
  const ligado = ["tocando", "contagem", "preparando"].includes(estado.fase)
  useEffect(() => transporte.destruir, [transporte])
  useEffect(() => {
    aoMudarTransporte?.(transporte)
    return () => aoMudarTransporte?.(null)
  }, [aoMudarTransporte, transporte])
  useEffect(() => {
    if (!exibir) transporte.pausar()
  }, [exibir, transporte])
  useEffect(() => {
    let raf = 0,
      ultima = -Infinity
    const atualizar = (t: number) => {
      if (t - ultima > 90) {
        ultima = t
        setCursor(Math.floor(transporte.frame()))
      }
      if (ligado) raf = requestAnimationFrame(atualizar)
    }
    const ouvir = transporte.assinar(() => setCursor(Math.floor(transporte.frame())))
    atualizar(performance.now())
    return () => {
      ouvir()
      cancelAnimationFrame(raf)
    }
  }, [ligado, transporte])
  if (!exibir) return null

  function aplicar(dados: Ajuste) {
    try {
      const valido = validarAjuste(dados, frames)
      preferencias.setState({ ajuste: valido })
      confirmar({ versao: 2, origem: identificar(take), ajuste: valido })
      if (ligado) void transporte.tocar(valido)
      setErro("")
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : "Ajuste inválido.")
    }
  }
  function mudarRegiao(regiao: Regiao) {
    setValue("regiao.inicio", regiao.inicio)
    setValue("regiao.fim", regiao.fim)
  }
  const segundos = (frame: number) => (frame / take.taxa).toFixed(3)
  const mesmaOrigem =
    sugestao?.estudo?.origem.assinatura === identificar(take).assinatura &&
    sugestao?.estudo?.origem.taxa === take.taxa &&
    sugestao?.estudo?.origem.frames === frames
  const regiaoDesenhada =
    Number.isFinite(inicio) && Number.isFinite(fim) && inicio >= 0 && fim <= frames && inicio < fim
      ? { inicio, fim }
      : ajuste.regiao

  return (
    <section
      className="painel-estudo"
      aria-label="Transporte de estudo"
    >
      <div className="estudo-cabecalho">
        <div>
          <h2>Transporte de estudo</h2>
          <p>
            {take.nome} · {take.taxa / 1000} kHz · {frames} frames
          </p>
        </div>
        <B onClick={audio.descartar}>Descartar take</B>
      </div>
      <Suspense fallback={<p>Preparando forma de onda…</p>}>
        <Onda
          take={take}
          regiao={regiaoDesenhada}
          zoom={zoom}
          transporte={transporte}
          mudar={mudarRegiao}
          buscar={(f) => transporte.buscar(f, ajuste.regiao)}
          falhou={() => setOndaFalhou(true)}
        />
      </Suspense>
      {ondaFalhou && (
        <p role="status">Forma de onda indisponível. Use a posição e os marcadores.</p>
      )}
      <div className="estudo-controles">
        <B
          primary
          onClick={() => void transporte.tocar(ajuste)}
          disabled={ligado}
        >
          Tocar estudo
        </B>
        <B
          onClick={transporte.pausar}
          disabled={!ligado}
        >
          Pausar estudo
        </B>
        <B
          icon="stop"
          onClick={transporte.parar}
        >
          Parar estudo
        </B>
        <F label="Posição no take">
          <input
            type="range"
            min={ajuste.regiao.inicio}
            max={ajuste.regiao.fim - 1}
            step={1}
            aria-valuetext={`${segundos(cursor)} segundos`}
            value={Math.min(ajuste.regiao.fim - 1, Math.max(ajuste.regiao.inicio, cursor))}
            onChange={(e) => transporte.buscar(e.currentTarget.valueAsNumber, ajuste.regiao)}
          />
        </F>
        <F label="Zoom da forma de onda">
          <input
            type="range"
            min={1}
            max={320}
            value={zoom}
            onChange={(e) => preferencias.setState({ zoom: e.currentTarget.valueAsNumber })}
          />
        </F>
        <span className="estudo-tempo">{segundos(cursor)} s</span>
      </div>
      <p className="estudo-regiao">
        Região aplicada de {segundos(ajuste.regiao.inicio)} a {segundos(ajuste.regiao.fim)} s ·{" "}
        {ajuste.velocidade}% ·{" "}
        {ajuste.modo === "pitch-lock" ? "pitch lock" : "pitch acompanha a velocidade"}
      </p>
      <div className="estudo-controles">
        <F label="Início da região (frame)">
          <input
            type="number"
            min={0}
            max={frames - 1}
            step={1}
            {...register("regiao.inicio", { valueAsNumber: true })}
          />
        </F>
        <F label="Fim da região (frame)">
          <input
            type="number"
            min={1}
            max={frames}
            step={1}
            {...register("regiao.fim", { valueAsNumber: true })}
          />
        </F>
        <B
          onClick={() =>
            setValue("regiao.inicio", Math.min(frames - 1, Math.floor(transporte.frame())))
          }
        >
          Marcar início aqui
        </B>
        <B onClick={() => setValue("regiao.fim", Math.max(1, Math.floor(transporte.frame())))}>
          Marcar fim aqui
        </B>
      </div>
      <div className="estudo-controles">
        <F label="Modo de velocidade">
          <select {...register("modo")}>
            <option value="taxa">Pitch acompanha a velocidade</option>
            <option value="pitch-lock">Preservar pitch</option>
          </select>
        </F>
        <F label="Velocidade de estudo (%)">
          <input
            type="number"
            min={25}
            max={150}
            {...register("velocidade", { valueAsNumber: true })}
          />
        </F>
        <F label="BPM do metrônomo">
          <input
            type="number"
            min={30}
            max={300}
            {...register("bpm", { valueAsNumber: true })}
          />
        </F>
        <F label="Compasso do metrônomo">
          <select {...register("compasso")}>
            <option>4/4</option>
            <option>3/4</option>
            <option>6/8</option>
          </select>
        </F>
        <F label="Contagem do estudo">
          <select {...register("contagem")}>
            <option value="0">Desligada</option>
            <option value="2">2 pulsos</option>
            <option value="4">4 pulsos</option>
          </select>
        </F>
        <F label="Volume dos cliques">
          <input
            type="range"
            min={0}
            max={100}
            {...register("cliques", { valueAsNumber: true })}
          />
        </F>
        <F label={`Volume do take (${Math.round(volume * 100)}%)`}>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            aria-label="Volume do take"
            aria-valuetext={`${Math.round(volume * 100)}%`}
            value={Math.round(volume * 100)}
            onChange={(e) => audio.definirVolume(e.currentTarget.valueAsNumber / 100)}
          />
        </F>
        <label>
          <input
            type="checkbox"
            {...register("repetir")}
          />{" "}
          Repetir região
        </label>
        <B onClick={handleSubmit(aplicar)}>Aplicar ajuste ao take</B>
      </div>
      {sugestao && (
        <div className="estudo-controles">
          <span>
            {mesmaOrigem
              ? "Ajuste com referência compatível"
              : "Ajuste de outro take ou em segundos"}{" "}
            · {sugestao.nome}
          </span>
          <B
            onClick={() => {
              try {
                const dados = adaptarPreset(take, sugestao)
                reset(dados)
                aplicar(dados)
              } catch (e) {
                setErro(e instanceof Error ? e.message : "Ajuste incompatível.")
              }
            }}
          >
            Aplicar preset a este take
          </B>
        </div>
      )}
      {erro && <p role="alert">{erro}</p>}
      {estado.mensagem && <p role="status">{estado.mensagem}</p>}
      {estado.mensagem && estado.fase !== "preparando" && ajuste.modo === "pitch-lock" && (
        <B
          onClick={() => {
            const dados = { ...getValues(), modo: "taxa" as const }
            setValue("modo", "taxa")
            aplicar(dados)
            if (!ligado) void transporte.tocar(dados)
          }}
        >
          Usar velocidade sem pitch lock
        </B>
      )}
      {estado.fase === "contagem" && <p role="status">Contagem inicial…</p>}
      <div className="estudo-metronomo">
        <Metronomo />
      </div>
    </section>
  )
}

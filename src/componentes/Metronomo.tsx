import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { CSSProperties, ReactElement } from "react"

import { Minus, Play, Plus, RotateCcw, Square } from "lucide-react"
import * as Tone from "tone"

import "./Metronomo.css"
import {
  CONFIGURACOES_SUBDIVISAO,
  type CelulaCompasso,
  type InstrumentosMetrônomo,
  REFERENCIAS_AUDIO,
  type TipoCompasso,
  type TipoReferenciaAudio,
  type TipoSubdivisao,
  chaveDaCelula,
  criarGradeInicial,
  criarInstrumentos,
  limitarBpm,
} from "./metronomo.ts"

export default function Metronomo(): ReactElement {
  const [bpm, setBpm] = useState(120)
  const [compasso, setCompasso] = useState<TipoCompasso>(4)
  const [subdivisaoAtiva, setSubdivisaoAtiva] = useState(true)
  const [subdivisao, setSubdivisao] = useState<TipoSubdivisao>("1/8")
  const [executando, setExecutando] = useState(false)
  const [celulaAtiva, setCelulaAtiva] = useState<string | null>(null)
  const [grade, setGrade] = useState<CelulaCompasso[]>(() => criarGradeInicial(4, "1/8"))
  const instrumentos = useRef<InstrumentosMetrônomo | null>(null)
  const eventoAgendado = useRef<number | null>(null)
  const indiceAgendado = useRef(0)
  const ultimaBatidaTap = useRef<number[]>([])
  const executandoRef = useRef(false)

  const quantidadePorTempo = subdivisaoAtiva
    ? CONFIGURACOES_SUBDIVISAO[subdivisao].quantidadePorTempo
    : 1
  const configuracaoAtual = CONFIGURACOES_SUBDIVISAO[subdivisao]
  const totalCelulas = compasso * quantidadePorTempo

  const gradePorChave = useMemo(
    () => new Map(grade.map((celula) => [chaveDaCelula(celula.tempo, celula.subtempo), celula])),
    [grade],
  )
  const gradePorChaveRef = useRef(gradePorChave)
  gradePorChaveRef.current = gradePorChave

  const parar = useCallback(() => {
    if (eventoAgendado.current !== null || executandoRef.current) {
      const transporte = Tone.getTransport()
      if (eventoAgendado.current !== null) {
        transporte.clear(eventoAgendado.current)
        eventoAgendado.current = null
      }
      transporte.stop()
      transporte.position = 0
    }
    executandoRef.current = false
    indiceAgendado.current = 0
    setExecutando(false)
    setCelulaAtiva(null)
  }, [])

  useEffect(() => {
    return () => {
      parar()
      instrumentos.current?.clique.dispose()
      instrumentos.current?.grave.dispose()
      instrumentos.current?.madeira.dispose()
      instrumentos.current?.cowbell.dispose()
      instrumentos.current = null
    }
  }, [parar])

  useEffect(() => {
    setGrade((gradeAnterior) => {
      const novaGrade = criarGradeInicial(compasso, subdivisao)
      return novaGrade.map((novaCelula) => {
        const antiga = gradeAnterior.find(
          (celula) => celula.tempo === novaCelula.tempo && celula.subtempo === novaCelula.subtempo,
        )
        return antiga ?? novaCelula
      })
    })
    indiceAgendado.current = 0
  }, [compasso, subdivisao])

  useEffect(() => {
    if (!executando) return
    Tone.getTransport().bpm.value = bpm
  }, [bpm, executando])

  const tocarReferencias = useCallback((referencias: TipoReferenciaAudio[], tempo: number) => {
    const instrumentosAtuais = instrumentos.current
    if (!instrumentosAtuais) return

    referencias.forEach((referencia) => {
      if (referencia === "grave") instrumentosAtuais.grave.triggerAttackRelease("C2", "16n", tempo)
      if (referencia === "clique")
        instrumentosAtuais.clique.triggerAttackRelease("C6", "32n", tempo)
      if (referencia === "madeira")
        instrumentosAtuais.madeira.triggerAttackRelease("C5", "32n", tempo)
      if (referencia === "cowbell")
        instrumentosAtuais.cowbell.triggerAttackRelease("G4", "16n", tempo)
    })
  }, [])

  const iniciar = async () => {
    await Tone.start()
    if (!instrumentos.current) {
      instrumentos.current = criarInstrumentos()
    }
    const transporte = Tone.getTransport()
    transporte.stop()
    transporte.cancel()
    transporte.position = 0
    transporte.bpm.value = bpm
    indiceAgendado.current = 0

    eventoAgendado.current = transporte.scheduleRepeat(
      (tempoAudio) => {
        const indice = indiceAgendado.current % totalCelulas
        const tempo = Math.floor(indice / quantidadePorTempo)
        const subtempo = indice % quantidadePorTempo
        const celula = gradePorChaveRef.current.get(chaveDaCelula(tempo, subtempo))
        if (celula) tocarReferencias(celula.referencias, tempoAudio)
        Tone.Draw.schedule(() => setCelulaAtiva(chaveDaCelula(tempo, subtempo)), tempoAudio)
        indiceAgendado.current += 1
      },
      subdivisaoAtiva ? configuracaoAtual.unidadeTone : "4n",
    )

    executandoRef.current = true
    transporte.start()
    setExecutando(true)
  }

  const alternarReferencia = (tempo: number, subtempo: number, referencia: TipoReferenciaAudio) => {
    setGrade((gradeAnterior) =>
      gradeAnterior.map((celula) => {
        if (celula.tempo !== tempo || celula.subtempo !== subtempo) return celula
        const possuiReferencia = celula.referencias.includes(referencia)
        return {
          ...celula,
          referencias: possuiReferencia
            ? celula.referencias.filter((item) => item !== referencia)
            : [...celula.referencias, referencia],
        }
      }),
    )
  }

  const atualizarSubdivisao = (valor: TipoSubdivisao) => {
    parar()
    setSubdivisao(valor)
  }

  const tocarTap = () => {
    const agora = performance.now()
    const toquesRecentes = [
      ...ultimaBatidaTap.current.filter((tempo) => agora - tempo < 2500),
      agora,
    ]
    ultimaBatidaTap.current = toquesRecentes.slice(-6)
    if (toquesRecentes.length >= 2) {
      const intervalos = toquesRecentes
        .slice(1)
        .map((tempo, indice) => tempo - toquesRecentes[indice])
      const media = intervalos.reduce((soma, intervalo) => soma + intervalo, 0) / intervalos.length
      setBpm(limitarBpm(60000 / media))
    }
  }

  const restaurarGrade = () => {
    parar()
    setGrade(criarGradeInicial(compasso, subdivisao))
  }

  return (
    <section
      className="metronomo-card"
      aria-label="Metrônomo"
    >
      <header className="metronomo-cabecalho">
        <div>
          <span className="metronomo-sobretitulo">RITMO</span>
          <h2>Metrônomo</h2>
        </div>
        <span className={`indicador-status ${executando ? "executando" : ""}`}>
          {executando ? "Executando" : "Parado"}
        </span>
      </header>

      <div className="painel-bpm">
        <span>BPM</span>
        <strong>{bpm}</strong>
        <input
          aria-label="BPM"
          type="range"
          min="30"
          max="260"
          value={bpm}
          onChange={(evento) => setBpm(limitarBpm(Number(evento.target.value)))}
        />
        <div className="controles-bpm">
          <button
            type="button"
            className="botao-icone"
            onClick={() => setBpm(limitarBpm(bpm - 1))}
            aria-label="Diminuir BPM"
          >
            <Minus size={16} />
          </button>
          <button
            type="button"
            className="botao-secundario"
            onClick={tocarTap}
          >
            Tap tempo
          </button>
          <button
            type="button"
            className="botao-icone"
            onClick={() => setBpm(limitarBpm(bpm + 1))}
            aria-label="Aumentar BPM"
          >
            <Plus size={16} />
          </button>
        </div>
      </div>

      <div className="linha-controles">
        <label>
          Compasso
          <select
            value={compasso}
            onChange={(evento) => setCompasso(Number(evento.target.value) as TipoCompasso)}
          >
            <option value={2}>2/4</option>
            <option value={3}>3/4</option>
            <option value={4}>4/4</option>
            <option value={6}>6/8</option>
          </select>
        </label>
        <label className="controle-subdivisao">
          <span>Subdivisão</span>
          <button
            type="button"
            className={`interruptor ${subdivisaoAtiva ? "ligado" : ""}`}
            onClick={() => {
              parar()
              setSubdivisaoAtiva(!subdivisaoAtiva)
            }}
            aria-pressed={subdivisaoAtiva}
          >
            <span />
          </button>
        </label>
        <select
          value={subdivisao}
          onChange={(evento) => atualizarSubdivisao(evento.target.value as TipoSubdivisao)}
          disabled={!subdivisaoAtiva}
          aria-label="Tipo de subdivisão"
        >
          <option value="1/4">1/4</option>
          <option value="1/8">1/8</option>
          <option value="tercinas">Tercinas</option>
          <option value="1/16">1/16</option>
        </select>
      </div>

      <div className="legenda">
        <span>Selecione os sons em cada tempo e subtempo</span>
        <button
          type="button"
          className="botao-restaurar"
          onClick={restaurarGrade}
        >
          <RotateCcw size={14} /> Restaurar
        </button>
      </div>
      <div
        className="grade-compasso"
        style={{ "--colunas": quantidadePorTempo } as CSSProperties}
      >
        {Array.from({ length: compasso }, (_, tempo) => (
          <div
            className="grupo-tempo"
            key={tempo}
          >
            <div className="rotulo-tempo">Tempo {tempo + 1}</div>
            <div className="celulas-tempo">
              {Array.from({ length: quantidadePorTempo }, (_, subtempo) => {
                const chave = chaveDaCelula(tempo, subtempo)
                const celula = gradePorChave.get(chave)
                return (
                  <div
                    className={`celula-audio ${celulaAtiva === chave ? "ativa" : ""}`}
                    key={chave}
                  >
                    <span className="rotulo-subtempo">
                      {quantidadePorTempo > 1 ? `+${subtempo + 1}` : "batida"}
                    </span>
                    <div className="seletor-referencias">
                      {REFERENCIAS_AUDIO.map((referencia) => (
                        <button
                          type="button"
                          key={referencia.tipo}
                          className={
                            celula?.referencias.includes(referencia.tipo) ? "selecionada" : ""
                          }
                          style={{ "--cor": referencia.cor } as CSSProperties}
                          onClick={() => alternarReferencia(tempo, subtempo, referencia.tipo)}
                          aria-label={`${referencia.nome} no tempo ${tempo + 1}`}
                          aria-pressed={celula?.referencias.includes(referencia.tipo)}
                        >
                          {referencia.atalho}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="legenda-referencias">
        {REFERENCIAS_AUDIO.map((referencia) => (
          <span key={referencia.tipo}>
            <i style={{ background: referencia.cor }} />
            {referencia.nome}
          </span>
        ))}
      </div>
      <div className="acoes-principais">
        <button
          type="button"
          className={`botao-execucao ${executando ? "parar" : ""}`}
          onClick={executando ? parar : iniciar}
        >
          {executando ? (
            <>
              <Square size={17} /> Parar
            </>
          ) : (
            <>
              <Play size={17} /> Iniciar
            </>
          )}
        </button>
      </div>
    </section>
  )
}

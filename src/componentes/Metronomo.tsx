import {
  type CSSProperties,
  type ReactElement,
  type RefObject,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react"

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

function sincronizarGrade(
  gradeAnterior: CelulaCompasso[],
  compasso: TipoCompasso,
  subdivisao: TipoSubdivisao,
): CelulaCompasso[] {
  const novaGrade = criarGradeInicial(compasso, subdivisao)
  return novaGrade.map((novaCelula) => {
    const antiga = gradeAnterior.find(
      (celula) => celula.tempo === novaCelula.tempo && celula.subtempo === novaCelula.subtempo,
    )
    return antiga ?? novaCelula
  })
}

export type VarianteMetronomo = "estudio" | "simples" | "micro"

export interface ControleMetronomo {
  alternar: () => void
}

export interface MetronomoProps {
  variante?: VarianteMetronomo
  emModal?: boolean
  bpmInicial?: number
  compassoInicial?: TipoCompasso
  controleRef?: RefObject<ControleMetronomo | null>
  onExecutandoChange?: (executando: boolean) => void
}

export default function Metronomo({
  variante = "estudio",
  emModal = false,
  bpmInicial,
  compassoInicial,
  controleRef,
  onExecutandoChange,
}: MetronomoProps = {}): ReactElement {
  const [bpm, setBpm] = useState(() => (bpmInicial !== undefined ? limitarBpm(bpmInicial) : 120))
  const [compasso, setCompasso] = useState<TipoCompasso>(compassoInicial ?? 4)
  const [subdivisaoAtiva, setSubdivisaoAtiva] = useState(true)
  const [subdivisao, setSubdivisao] = useState<TipoSubdivisao>("1/8")
  const [executando, setExecutando] = useState(false)
  const [celulaAtiva, setCelulaAtiva] = useState<string | null>(null)
  const [grade, setGrade] = useState<CelulaCompasso[]>(() =>
    criarGradeInicial(compassoInicial ?? 4, "1/8"),
  )
  const instrumentos = useRef<InstrumentosMetrônomo | null>(null)
  const eventoAgendado = useRef<number | null>(null)
  const indiceAgendado = useRef(0)
  const ultimaBatidaTap = useRef<number[]>([])
  const executandoRef = useRef(false)

  const quantidadePorTempo = subdivisaoAtiva
    ? CONFIGURACOES_SUBDIVISAO[subdivisao].quantidadePorTempo
    : 1
  const configuracaoAtual = CONFIGURACOES_SUBDIVISAO[subdivisao]

  const compassoRef = useRef(compasso)
  const quantidadePorTempoRef = useRef(quantidadePorTempo)
  const onExecutandoChangeRef = useRef(onExecutandoChange)

  useEffect(() => {
    compassoRef.current = compasso
  }, [compasso])

  useEffect(() => {
    quantidadePorTempoRef.current = quantidadePorTempo
  }, [quantidadePorTempo])

  useEffect(() => {
    onExecutandoChangeRef.current = onExecutandoChange
  }, [onExecutandoChange])

  const gradePorChave = useMemo(
    () => new Map(grade.map((celula) => [chaveDaCelula(celula.tempo, celula.subtempo), celula])),
    [grade],
  )
  const gradePorChaveRef = useRef(gradePorChave)

  useEffect(() => {
    gradePorChaveRef.current = gradePorChave
  }, [gradePorChave])

  const parar = useCallback(() => {
    if (eventoAgendado.current !== null || executandoRef.current) {
      const transporte = Tone.getTransport()
      if (eventoAgendado.current !== null) {
        transporte.clear(eventoAgendado.current)
        eventoAgendado.current = null
      }
      Tone.getDraw().cancel()
      transporte.stop()
      transporte.position = 0
    }
    executandoRef.current = false
    indiceAgendado.current = 0
    setExecutando(false)
    setCelulaAtiva(null)
    onExecutandoChangeRef.current?.(false)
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
    Tone.getDraw().cancel()
    transporte.stop()
    transporte.cancel()
    transporte.position = 0
    transporte.bpm.value = bpm
    indiceAgendado.current = 0

    eventoAgendado.current = transporte.scheduleRepeat(
      (tempoAudio) => {
        const qtd = quantidadePorTempoRef.current
        const total = compassoRef.current * qtd
        const indice = indiceAgendado.current % total
        const tempo = Math.floor(indice / qtd)
        const subtempo = indice % qtd
        const chave = chaveDaCelula(tempo, subtempo)
        const celula = gradePorChaveRef.current.get(chave)
        if (celula) tocarReferencias(celula.referencias, tempoAudio)
        Tone.getDraw().schedule(
          () => {
            if (executandoRef.current) setCelulaAtiva(chave)
          },
          Math.max(0, tempoAudio - 0.02),
        )
        indiceAgendado.current += 1
      },
      subdivisaoAtiva ? configuracaoAtual.unidadeTone : "4n",
    )

    executandoRef.current = true
    transporte.start("+0.03")
    setExecutando(true)
    onExecutandoChangeRef.current?.(true)
  }

  useImperativeHandle(controleRef, () => ({
    alternar: () => {
      if (executandoRef.current) parar()
      else void iniciar()
    },
  }))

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

  const atualizarCompasso = (valor: TipoCompasso) => {
    compassoRef.current = valor
    setCompasso(valor)
    setGrade((gradeAnterior) => sincronizarGrade(gradeAnterior, valor, subdivisao))
    indiceAgendado.current = 0
  }

  const atualizarSubdivisao = (valor: TipoSubdivisao) => {
    parar()
    setSubdivisao(valor)
    setGrade((gradeAnterior) => sincronizarGrade(gradeAnterior, compasso, valor))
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
      className={`metronomo-card ${variante} ${emModal ? "em-modal" : ""}`.trim()}
      aria-label="Metrônomo"
    >
      {!emModal && (
        <header className={`metronomo-cabecalho ${variante === "micro" ? "micro-cabecalho" : ""}`.trim()}>
          <div className="metronomo-titulo">
            <h2>Metrônomo</h2>
            {variante !== "micro" && (
              <span className={`indicador-status ${executando ? "executando" : ""}`}>
                {executando ? "Executando" : "Parado"}
              </span>
            )}
          </div>
          <button
            type="button"
            className={`botao-execucao ${executando ? "parar" : ""}`}
            onClick={executando ? parar : iniciar}
          >
            {executando ? (
              <>
                <Square size={15} /> {variante === "micro" ? "Parar" : "Parar"}
              </>
            ) : (
              <>
                <Play size={15} /> Iniciar
              </>
            )}
          </button>
        </header>
      )}

      {variante === "micro" ? (
        <div className="micro-corpo">
          <div className="micro-topo">
            <div className="bpm-leitura">
              <strong>{bpm}</strong>
              <span>BPM</span>
            </div>
            <div className="controles-bpm">
              <button
                type="button"
                className="botao-icone"
                onClick={() => setBpm(limitarBpm(bpm - 1))}
                aria-label="Diminuir BPM"
              >
                <Minus size={13} />
              </button>
              <button
                type="button"
                className="botao-secundario"
                onClick={tocarTap}
              >
                Tap
              </button>
              <button
                type="button"
                className="botao-icone"
                onClick={() => setBpm(limitarBpm(bpm + 1))}
                aria-label="Aumentar BPM"
              >
                <Plus size={13} />
              </button>
            </div>
            <select
              className="micro-compasso"
              aria-label="Compasso"
              value={compasso}
              onChange={(evento) => atualizarCompasso(Number(evento.target.value) as TipoCompasso)}
            >
              <option value={2}>2/4</option>
              <option value={3}>3/4</option>
              <option value={4}>4/4</option>
              <option value={6}>6/8</option>
            </select>
          </div>
          <input
            aria-label="BPM"
            type="range"
            min="30"
            max="260"
            value={bpm}
            onChange={(evento) => setBpm(limitarBpm(Number(evento.target.value)))}
          />
          <div
            className="pulso-micro"
            style={{ "--tempos": compasso } as CSSProperties}
            aria-label="Pulso do compasso"
          >
            {Array.from({ length: compasso }, (_, tempo) => {
              const tempoAtivo = celulaAtiva?.startsWith(`${tempo}-`) ?? false
              return (
                <span
                  className={`pulso-micro-item ${tempo === 0 ? "acento" : ""} ${tempoAtivo ? "ativo" : ""}`}
                  key={tempo}
                />
              )
            })}
          </div>
        </div>
      ) : (
        <>

      <div className="painel-bpm">
        <div className="bpm-topo">
          <div className="bpm-leitura">
            <strong>{bpm}</strong>
            <span>BPM</span>
          </div>
          <div className="controles-bpm">
            <button
              type="button"
              className="botao-icone"
              onClick={() => setBpm(limitarBpm(bpm - 1))}
              aria-label="Diminuir BPM"
            >
              <Minus size={15} />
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
              <Plus size={15} />
            </button>
          </div>
        </div>
        <input
          aria-label="BPM"
          type="range"
          min="30"
          max="260"
          value={bpm}
          onChange={(evento) => setBpm(limitarBpm(Number(evento.target.value)))}
        />
      </div>

      <div className="linha-controles">
        <label className="campo-controle">
          <span>Compasso</span>
          <select
            value={compasso}
            onChange={(evento) => atualizarCompasso(Number(evento.target.value) as TipoCompasso)}
          >
            <option value={2}>2/4</option>
            <option value={3}>3/4</option>
            <option value={4}>4/4</option>
            <option value={6}>6/8</option>
          </select>
        </label>

        <div className="campo-controle">
          <div className="campo-rotulo-linha">
            <span>Subdivisão</span>
            <button
              type="button"
              className={`interruptor ${subdivisaoAtiva ? "ligado" : ""}`}
              onClick={() => {
                parar()
                setSubdivisaoAtiva(!subdivisaoAtiva)
              }}
              aria-pressed={subdivisaoAtiva}
              aria-label="Ativar subdivisão"
            >
              <span />
            </button>
          </div>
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
      </div>

      {variante === "simples" ? (
        <div
          className="pulso-simples"
          style={{ "--tempos": compasso } as CSSProperties}
          aria-label="Pulso do compasso"
        >
          {Array.from({ length: compasso }, (_, tempo) => {
            const tempoAtivo = celulaAtiva?.startsWith(`${tempo}-`) ?? false
            return (
              <div
                className={`pulso-tempo ${tempo === 0 ? "acento" : ""} ${tempoAtivo ? "ativo" : ""}`}
                key={tempo}
              >
                <span className="pulso-numero">{tempo + 1}</span>
                {quantidadePorTempo > 1 && (
                  <div className="pulso-subdivisoes">
                    {Array.from({ length: quantidadePorTempo }, (_, subtempo) => (
                      <span
                        className={`pulso-ponto ${
                          celulaAtiva === chaveDaCelula(tempo, subtempo) ? "ativo" : ""
                        }`}
                        key={subtempo}
                      />
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      ) : (
        <>
          <div className="grade-barra">
            <div className="legenda-referencias">
              {REFERENCIAS_AUDIO.map((referencia) => (
                <span key={referencia.tipo}>
                  <i style={{ background: referencia.cor }} />
                  <strong>{referencia.atalho}</strong> {referencia.nome}
                </span>
              ))}
            </div>
            <button
              type="button"
              className="botao-restaurar"
              onClick={restaurarGrade}
            >
              <RotateCcw size={13} /> Restaurar
            </button>
          </div>

          <div
            className="grade-compasso"
            data-compasso={compasso}
            style={{ "--tempos": compasso } as CSSProperties}
          >
            {Array.from({ length: compasso }, (_, tempo) => {
              const tempoAtivo = celulaAtiva?.startsWith(`${tempo}-`) ?? false
              return (
                <div
                  className={`grupo-tempo ${tempoAtivo ? "ativo" : ""}`}
                  key={tempo}
                >
                  <div className="rotulo-tempo">
                    <span>Tempo {tempo + 1}</span>
                  </div>
                  <div className="celulas-tempo">
                    {Array.from({ length: quantidadePorTempo }, (_, subtempo) => {
                      const chave = chaveDaCelula(tempo, subtempo)
                      const celula = gradePorChave.get(chave)
                      return (
                        <div
                          className={`celula-audio ${celulaAtiva === chave ? "ativa" : ""}`}
                          key={chave}
                        >
                          {quantidadePorTempo > 1 && (
                            <span className="rotulo-subtempo">+{subtempo + 1}</span>
                          )}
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
                                title={referencia.nome}
                                aria-label={`${referencia.nome} no tempo ${tempo + 1}${quantidadePorTempo > 1 ? `, subdivisão ${subtempo + 1}` : ""}`}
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
              )
            })}
          </div>
        </>
      )}
        </>
      )}
    </section>
  )
}

import {
  type ReactElement,
  type RefObject,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react"

import { Mic, MicOff, RotateCcw, Settings2, Volume2 } from "lucide-react"

import "./Afinador.css"
import {
  type EstadoAfinacao,
  type ResultadoAcorde,
  type ResultadoNota,
  type TipoVelocidadeLeitura,
  amplitudeParaDecibeis,
  aplicarMediaExponencial,
  calcularEstadoAfinacao,
  calcularRms,
  detectarAcorde,
  detectarFrequenciaAutocorrelacao as detectarFrequencia,
  extrairPicosEspectrais,
  formatarDecibeis,
  frequenciaParaNota,
} from "./afinador.ts"
import { useAfinadorMaestro } from "./useAfinadorMaestro"

interface JanelaAudio {
  webkitAudioContext?: typeof AudioContext
}

interface DadosLeitura {
  frequencia: number
  nota: ResultadoNota
  cents: number
  decibeis: number
  decibeisPico: number
  rms: number
  confianca: number
  estabilidade: number
  estado: EstadoAfinacao
}

const LEITURAS_VELOCIDADE: Array<{ valor: TipoVelocidadeLeitura; nome: string }> = [
  { valor: 20, nome: "Muito rápida" },
  { valor: 50, nome: "Rápida" },
  { valor: 100, nome: "Equilibrada" },
  { valor: 200, nome: "Suave" },
]

const LEITURA_INICIAL: DadosLeitura = {
  frequencia: 0,
  nota: { nome: "--", classe: "--", oitava: 0, cents: 0, midi: 0, frequenciaAlvo: 0 },
  cents: 0,
  decibeis: -100,
  decibeisPico: -100,
  rms: 0,
  confianca: 0,
  estabilidade: 0,
  estado: "silencio",
}

export type VarianteAfinador = "estudio" | "simples"

export interface ControleAfinador {
  alternar: () => void
}

export interface AfinadorProps {
  variante?: VarianteAfinador
  emModal?: boolean
  controleRef?: RefObject<ControleAfinador | null>
  onOuvindoChange?: (ouvindo: boolean) => void
}

export default function Afinador({
  variante = "estudio",
  emModal = false,
  controleRef,
  onOuvindoChange,
}: AfinadorProps = {}): ReactElement {
  const [ouvindo, setOuvindo] = useState(false)
  const [leitura, setLeitura] = useState<DadosLeitura>(LEITURA_INICIAL)
  const [acorde, setAcorde] = useState<ResultadoAcorde>({
    nome: "Aguardando sinal",
    notas: [],
    confianca: 0,
    detectado: false,
  })
  const [referenciaLa, setReferenciaLa] = useState(440)
  const [velocidade, setVelocidade] = useState<TipoVelocidadeLeitura>(50)
  const [suavizacao, setSuavizacao] = useState(65)
  const [corteInferior, setCorteInferior] = useState(-55)
  const [corteSuperior, setCorteSuperior] = useState(-1)
  const [sensibilidadeAcorde, setSensibilidadeAcorde] = useState(-58)
  const [mostrarConfiguracoes, setMostrarConfiguracoes] = useState(true)
  const [modoMaestro, setModoMaestro] = useState(true)
  const [erro, setErro] = useState<string | null>(null)

  const maestro = useAfinadorMaestro({
    ativo: variante === "estudio" && modoMaestro && ouvindo,
    hzDetectado: leitura.frequencia > 0 ? leitura.frequencia : null,
    referenciaHz: referenciaLa,
    modoSimulado: true,
  })

  const contexto = useRef<AudioContext | null>(null)
  const fluxo = useRef<MediaStream | null>(null)
  const analisador = useRef<AnalyserNode | null>(null)
  const fonte = useRef<MediaStreamAudioSourceNode | null>(null)
  const frame = useRef<number | null>(null)
  const ouvindoRef = useRef(false)
  const onOuvindoChangeRef = useRef(onOuvindoChange)
  const ultimoProcessamento = useRef(0)

  useEffect(() => {
    onOuvindoChangeRef.current = onOuvindoChange
  }, [onOuvindoChange])
  const amostras = useRef<Float32Array<ArrayBuffer> | null>(null)
  const espectro = useRef<Float32Array<ArrayBuffer> | null>(null)
  const frequenciaSuave = useRef(0)
  const centsSuave = useRef(0)
  const historicoCents = useRef<number[]>([])
  const referenciaLaRef = useRef(referenciaLa)
  const velocidadeRef = useRef(velocidade)
  const suavizacaoRef = useRef(suavizacao)
  const corteInferiorRef = useRef(corteInferior)
  const corteSuperiorRef = useRef(corteSuperior)
  const sensibilidadeAcordeRef = useRef(sensibilidadeAcorde)
  const centsVisual = Math.max(-50, Math.min(50, leitura.cents))

  useEffect(() => {
    referenciaLaRef.current = referenciaLa
  }, [referenciaLa])
  useEffect(() => {
    velocidadeRef.current = velocidade
  }, [velocidade])
  useEffect(() => {
    suavizacaoRef.current = suavizacao
  }, [suavizacao])
  useEffect(() => {
    corteInferiorRef.current = corteInferior
  }, [corteInferior])
  useEffect(() => {
    corteSuperiorRef.current = corteSuperior
  }, [corteSuperior])
  useEffect(() => {
    sensibilidadeAcordeRef.current = sensibilidadeAcorde
  }, [sensibilidadeAcorde])

  const parar = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current)
    frame.current = null
    fluxo.current?.getTracks().forEach((trilha: MediaStreamTrack) => trilha.stop())
    fonte.current?.disconnect()
    analisador.current?.disconnect()
    void contexto.current?.close().catch(() => {})
    fluxo.current = null
    fonte.current = null
    analisador.current = null
    contexto.current = null
    amostras.current = null
    espectro.current = null
    frequenciaSuave.current = 0
    centsSuave.current = 0
    historicoCents.current = []
    ouvindoRef.current = false
    setOuvindo(false)
    onOuvindoChangeRef.current?.(false)
    setLeitura(LEITURA_INICIAL)
    setAcorde({ nome: "Aguardando sinal", notas: [], confianca: 0, detectado: false })
  }, [])


  function processar(tempoAtual: number) {
    const audio = contexto.current
    const analisadorAtual = analisador.current
    const buffer = amostras.current
    const bufferEspectro = espectro.current
    if (!audio || !analisadorAtual || !buffer || !bufferEspectro) return

    if (tempoAtual - ultimoProcessamento.current >= velocidadeRef.current) {
      ultimoProcessamento.current = tempoAtual
      analisadorAtual.getFloatTimeDomainData(buffer)
      const rms = calcularRms(buffer)
      const pico = buffer.reduce(
        (maior: number, amostra: number) => Math.max(maior, Math.abs(amostra)),
        0,
      )
      const decibeis = amplitudeParaDecibeis(rms)
      const decibeisPico = amplitudeParaDecibeis(pico)
      const resultado = detectarFrequencia(buffer, audio.sampleRate, 35, 1800, 0.004)

      if (
        decibeis < corteInferiorRef.current ||
        decibeis > corteSuperiorRef.current ||
        !resultado
      ) {
        setLeitura((anterior: DadosLeitura) => ({
          ...anterior,
          rms,
          decibeis,
          decibeisPico,
          estado: decibeis < corteInferiorRef.current ? "baixo" : "alto",
        }))
      } else {
        const frequencia = aplicarMediaExponencial(
          frequenciaSuave.current || resultado.frequencia,
          resultado.frequencia,
          suavizacaoRef.current,
        )
        frequenciaSuave.current = frequencia
        const nota = frequenciaParaNota(frequencia, referenciaLaRef.current)
        const cents = aplicarMediaExponencial(centsSuave.current, nota.cents, suavizacaoRef.current)
        centsSuave.current = cents
        historicoCents.current = [...historicoCents.current.slice(-11), cents]
        const desvio =
          historicoCents.current.reduce(
            (soma: number, valor: number) => soma + Math.abs(valor - cents),
            0,
          ) / historicoCents.current.length
        const estabilidade = Math.max(0, Math.min(100, 100 - desvio * 8))
        const estado = calcularEstadoAfinacao(
          cents,
          resultado.confianca,
          decibeis,
          corteInferiorRef.current,
          corteSuperiorRef.current,
        )
        setLeitura({
          frequencia,
          nota,
          cents,
          decibeis,
          decibeisPico,
          rms,
          confianca: resultado.confianca,
          estabilidade,
          estado: estabilidade < 42 ? "instavel" : estado,
        })
      }

      analisadorAtual.getFloatFrequencyData(bufferEspectro)
      const picos = extrairPicosEspectrais(
        bufferEspectro,
        audio.sampleRate,
        analisadorAtual.fftSize,
        sensibilidadeAcordeRef.current,
      )
      setAcorde(detectarAcorde(picos))
    }
    frame.current = requestAnimationFrame(processar)
  } 

  const iniciar = async () => {
    try {
      setErro(null)
      const navegador = window as Window & typeof globalThis & JanelaAudio
      const ConstrutorAudio = window.AudioContext || navegador.webkitAudioContext
      if (!ConstrutorAudio) throw new Error("Seu navegador não oferece Web Audio API.")
      if (!navigator.mediaDevices?.getUserMedia)
        throw new Error("Microfone indisponível neste navegador.")
      const novoFluxo = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 1,
        },
      })
      const novoContexto = new ConstrutorAudio()
      const novaFonte = novoContexto.createMediaStreamSource(novoFluxo)
      const novoAnalisador = novoContexto.createAnalyser()
      novoAnalisador.fftSize = 4096
      novoAnalisador.minDecibels = -100
      novoAnalisador.maxDecibels = -1
      novoAnalisador.smoothingTimeConstant = 0.08
      novaFonte.connect(novoAnalisador)
      await novoContexto.resume()
      fluxo.current = novoFluxo
      contexto.current = novoContexto
      fonte.current = novaFonte
      analisador.current = novoAnalisador
      amostras.current = new Float32Array(novoAnalisador.fftSize)
      espectro.current = new Float32Array(novoAnalisador.frequencyBinCount)
      ultimoProcessamento.current = 0
      ouvindoRef.current = true
      setOuvindo(true)
      onOuvindoChangeRef.current?.(true)
      frame.current = requestAnimationFrame(processar)
    } catch (erroCapturado) {
      setErro(
        erroCapturado instanceof DOMException && erroCapturado.name === "NotAllowedError"
          ? "Permita o acesso ao microfone para iniciar o afinador."
          : "Não foi possível iniciar o áudio neste navegador.",
      )
    }
  }

  const zerarConfiguracoes = () => {
    setReferenciaLa(440)
    setVelocidade(50)
    setSuavizacao(65)
    setCorteInferior(-55)
    setCorteSuperior(-1)
    setSensibilidadeAcorde(-58)
  }

  useImperativeHandle(controleRef, () => ({
    alternar: () => {
      if (ouvindoRef.current) parar()
      else void iniciar()
    },
  }))

  useEffect(() => () => parar(), [parar])

  const corEstado =
    leitura.estado === "afinado"
      ? "afinado"
      : leitura.estado === "silencio" || leitura.estado === "baixo" || leitura.estado === "alto"
        ? "neutro"
        : "desviado"

  return (
    <section
      className={`afinador-card ${variante === "simples" ? "simples" : ""} ${emModal ? "em-modal" : ""}`.trim()}
      aria-label="Afinador cromático"
    >
      {!emModal && (
        <header className="afinador-cabecalho">
          <div>
            {variante === "estudio" && (
              <span className="afinador-sobretitulo">ANÁLISE DE ÁUDIO</span>
            )}
            <h2>{variante === "simples" ? "Afinador" : "Afinador cromático"}</h2>
          </div>
          <button
            className={`botao-microfone ${ouvindo ? "ativo" : ""}`}
            type="button"
            onClick={ouvindo ? parar : iniciar}
          >
            {ouvindo ? (
              <>
                <MicOff size={16} /> Desativar
              </>
            ) : (
              <>
                <Mic size={16} /> Ativar microfone
              </>
            )}
          </button>
        </header>
      )}
      {erro && (
        <div
          className="mensagem-erro"
          role="alert"
        >
          {erro}
        </div>
      )}
      <div className={`visor-afinador ${corEstado}`}>
        <div className="linha-visor">
          <span className="rotulo-sinal">
            {ouvindo
              ? leitura.estado === "baixo"
                ? "Sinal baixo"
                : leitura.estado === "alto"
                  ? "Sinal alto"
                  : leitura.estado === "silencio"
                    ? "Aguardando"
                    : leitura.estado === "afinado"
                      ? "Afinado"
                      : variante === "simples" && leitura.frequencia > 0
                        ? leitura.cents < 0
                          ? "↑ Subir"
                          : "↓ Descer"
                        : "Analisando"
              : "Desativado"}
          </span>
          {variante === "estudio" ? (
            <span className="confianca">Confiança {Math.round(leitura.confianca * 100)}%</span>
          ) : (
            <span className="confianca">
              {leitura.frequencia ? `${leitura.frequencia.toFixed(1)} Hz` : "-- Hz"}
            </span>
          )}
        </div>
        {variante === "simples" ? (
          <div className="simples-leitura-centro">
            <strong className="nota-principal">{leitura.nota.nome}</strong>
            <span className="cents-inline">
              {leitura.frequencia
                ? `${leitura.cents > 0 ? "+" : ""}${leitura.cents.toFixed(1)} c`
                : "-- c"}
            </span>
          </div>
        ) : (
          <>
            <strong className="nota-principal">{leitura.nota.nome}</strong>
            <div className="frequencia-principal">
              {leitura.frequencia ? `${leitura.frequencia.toFixed(2)} Hz` : "-- Hz"}
            </div>
          </>
        )}
        <div className="medidor-cents">
          <span className="marcador-centro" />
          <span
            className="ponteiro"
            style={{ left: `${50 + centsVisual}%` }}
          />
          <div className="marcas">
            <span>♭</span>
            {variante === "estudio" && <span>−50</span>}
            <span>0</span>
            {variante === "estudio" && <span>+50</span>}
            <span>♯</span>
          </div>
        </div>
        {variante === "estudio" && (
          <div className="cents-principal">
            {leitura.frequencia
              ? `${leitura.cents > 0 ? "+" : ""}${leitura.cents.toFixed(1)} cents`
              : "-- cents"}
          </div>
        )}
      </div>

      {variante === "simples" ? (
        <div className="afinador-simples-barra">
          <span>
            Alvo:{" "}
            <strong>
              {leitura.nota.frequenciaAlvo ? `${leitura.nota.frequenciaAlvo.toFixed(2)} Hz` : "--"}
            </strong>
          </span>
          <div className="afinador-ref-controle">
            <span>A4</span>
            <button
              type="button"
              aria-label="Diminuir referência A4"
              onClick={() => setReferenciaLa((v) => Math.max(432, v - 1))}
            >
              −
            </button>
            <strong>{referenciaLa} Hz</strong>
            <button
              type="button"
              aria-label="Aumentar referência A4"
              onClick={() => setReferenciaLa((v) => Math.min(446, v + 1))}
            >
              +
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="painel-informacoes">
            <div>
              <span>Estabilidade</span>
              <strong>{Math.round(leitura.estabilidade)}%</strong>
              <div className="barra">
                <i style={{ width: `${leitura.estabilidade}%` }} />
              </div>
            </div>
            <div>
              <span>Nível RMS</span>
              <strong>{formatarDecibeis(leitura.decibeis)}</strong>
              <small>Pico {formatarDecibeis(leitura.decibeisPico)}</small>
            </div>
            <div>
              <span>Alvo</span>
              <strong>
                {leitura.nota.frequenciaAlvo
                  ? `${leitura.nota.frequenciaAlvo.toFixed(2)} Hz`
                  : "--"}
              </strong>
              <small>Referência A = {referenciaLa} Hz</small>
            </div>
          </div>

          <div className="painel-acorde">
            <div className="titulo-painel">
              <span>
                <Volume2 size={15} /> Harmônicos / acorde
              </span>
              <em>{Math.round(acorde.confianca * 100)}%</em>
            </div>
            <strong>{ouvindo ? acorde.nome : "Aguardando sinal"}</strong>
            <div className="notas-acorde">
              {acorde.notas.length ? (
                acorde.notas.map((nota) => <span key={nota}>{nota}</span>)
              ) : (
                <small>Toque duas ou mais notas simultaneamente para uma estimativa.</small>
              )}
            </div>
          </div>

          <div className="barra-configuracoes">
            <span>
              <Settings2 size={15} /> Ajustes de leitura
            </span>
            <div>
              <button
                type="button"
                className="botao-texto"
                aria-pressed={modoMaestro}
                onClick={() => setModoMaestro((v) => !v)}
              >
                {modoMaestro ? "Maestro N15: Ativo" : "Precisão Maestro (N15)"}
              </button>
              <button
                type="button"
                className="botao-texto"
                onClick={zerarConfiguracoes}
              >
                <RotateCcw size={13} /> Restaurar
              </button>
              <button
                type="button"
                className="botao-texto"
                onClick={() => setMostrarConfiguracoes(!mostrarConfiguracoes)}
              >
                {mostrarConfiguracoes ? "Ocultar" : "Mostrar"}
              </button>
            </div>
          </div>
          {modoMaestro && (
            <div
              className="painel-acorde"
              aria-label="Leitura Maestro N15"
            >
              <div className="titulo-painel">
                <span>Precisão Maestro (N15)</span>
                <em>A4 = {referenciaLa} Hz</em>
              </div>
              {maestro.leituraMaestro ? (
                <strong>
                  {maestro.leituraMaestro.notaPrincipal.cifra}
                  {maestro.leituraMaestro.notaPrincipal.oitava} · MIDI real{" "}
                  {Number(maestro.leituraMaestro.midiReal).toFixed(3)} ·{" "}
                  {Number(maestro.leituraMaestro.desvioCents).toFixed(1)} cents
                </strong>
              ) : (
                <small>Ative o microfone e toque uma nota para consultar o servidor Maestro.</small>
              )}
            </div>
          )}
          {mostrarConfiguracoes && (
            <div className="configuracoes">
              <label>
                Referência A <output>{referenciaLa} Hz</output>
                <input
                  type="range"
                  min="432"
                  max="446"
                  step="1"
                  value={referenciaLa}
                  onChange={(evento) => setReferenciaLa(Number(evento.target.value))}
                />
              </label>
              <label>
                Velocidade da leitura{" "}
                <output>
                  {velocidade} ms ·{" "}
                  {LEITURAS_VELOCIDADE.find((item) => item.valor === velocidade)?.nome}
                </output>
                <select
                  value={velocidade}
                  onChange={(evento) =>
                    setVelocidade(Number(evento.target.value) as TipoVelocidadeLeitura)
                  }
                >
                  {LEITURAS_VELOCIDADE.map((item) => (
                    <option
                      value={item.valor}
                      key={item.valor}
                    >
                      {item.valor} ms · {item.nome}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Estabilidade / suavização <output>{suavizacao}%</output>
                <input
                  type="range"
                  min="0"
                  max="95"
                  value={suavizacao}
                  onChange={(evento) => setSuavizacao(Number(evento.target.value))}
                />
              </label>
              <label>
                Corte inferior do sinal <output>{corteInferior} dB</output>
                <input
                  type="range"
                  min="-90"
                  max="-10"
                  value={corteInferior}
                  onChange={(evento) => setCorteInferior(Number(evento.target.value))}
                />
              </label>
              <label>
                Corte superior / saturação <output>{corteSuperior} dB</output>
                <input
                  type="range"
                  min="-20"
                  max="0"
                  value={corteSuperior}
                  onChange={(evento) => setCorteSuperior(Number(evento.target.value))}
                />
              </label>
              <label>
                Sensibilidade do acorde <output>{sensibilidadeAcorde} dB</output>
                <input
                  type="range"
                  min="-90"
                  max="-20"
                  value={sensibilidadeAcorde}
                  onChange={(evento) => setSensibilidadeAcorde(Number(evento.target.value))}
                />
              </label>
            </div>
          )}
          <footer className="rodape-afinador">
            Autocorrelação + FFT · análise local no navegador · sem envio de áudio
          </footer>
        </>
      )}
    </section>
  )
}

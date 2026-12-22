import { Suspense, lazy, useEffect, useId, useRef, useState } from "react"

import { Button, Icon } from "../../compartilhado/ui"
import { LIMITE_DURACAO, LIMITE_TAMANHO } from "../navegador/formatos"
import { type SessaoAudio } from "../sessao/SessaoAudio"
import { useEstadoAudio } from "../sessao/useSessaoAudio"
import { Medidor } from "./Medidor"
import "./audio.css"

const Onda = lazy(() => import("./Onda"))

function tempo(segundos: number) {
  const valor = Math.floor(Math.max(0, segundos))
  return `${String(Math.floor(valor / 60)).padStart(2, "0")}:${String(valor % 60).padStart(2, "0")}`
}

export function SeletorMicrofone({
  id,
  selecionar,
  texto = "Microfone",
}: {
  id: string
  selecionar: (id: string) => void
  texto?: string
}) {
  const [opcoes, setOpcoes] = useState<MediaDeviceInfo[]>([])
  const [erro, setErro] = useState(false)
  const geracao = useRef(0)
  async function carregar() {
    const atual = ++geracao.current
    try {
      const dispositivos = (await navigator.mediaDevices?.enumerateDevices()) ?? []
      if (atual !== geracao.current) return
      setOpcoes(
        dispositivos.filter(
          (item) => item.kind === "audioinput" && item.deviceId && item.deviceId !== "default",
        ),
      )
      setErro(false)
    } catch {
      if (atual === geracao.current) setErro(true)
    }
  }
  useEffect(() => {
    const dispositivos = navigator.mediaDevices
    const inicializacao = window.setTimeout(() => {
      void carregar()
    }, 0)
    dispositivos?.addEventListener("devicechange", carregar)
    return () => {
      window.clearTimeout(inicializacao)
      geracao.current++
      dispositivos?.removeEventListener("devicechange", carregar)
    }
  }, [])
  return (
    <div className="audio-acoes">
      <label className="audio-dispositivo">
        {texto}
        <select
          value={id}
          onChange={(e) => selecionar(e.target.value)}
        >
          <option value="">Padrão do navegador</option>
          {id && !opcoes.some((item) => item.deviceId === id) && (
            <option value={id}>Dispositivo selecionado indisponível</option>
          )}
          {opcoes.map((item, i) => (
            <option
              key={item.deviceId}
              value={item.deviceId}
            >
              {item.label || `Entrada ${i + 1}`}
            </option>
          ))}
        </select>
      </label>
      <Button
        icon="refresh"
        onClick={() => void carregar()}
      >
        Atualizar
      </Button>
      {erro && <small role="status">Não foi possível listar as entradas.</small>}
    </div>
  )
}

function Cronometro({ inicio }: { inicio: number | null }) {
  const [segundos, setSegundos] = useState(0)
  useEffect(() => {
    if (inicio === null) return
    const atualizar = () => setSegundos((performance.now() - inicio) / 1000)
    atualizar()
    const timer = setInterval(atualizar, 250)
    return () => clearInterval(timer)
  }, [inicio])
  return inicio === null ? null : <time>{tempo(segundos)}</time>
}

export function CapturaAudio({
  sessao,
  dispositivo,
  instrumento = false,
}: {
  sessao: SessaoAudio
  dispositivo: string
  instrumento?: boolean
}) {
  const estado = useEstadoAudio(sessao)
  const arquivo = useRef<HTMLInputElement>(null)
  const arquivosId = useId()
  const gravando = estado.fase === "gravando"
  const bloqueado = ["permissao", "finalizando"].includes(estado.fase)
  const ocupada = gravando || bloqueado || estado.fase === "preparando"
  return (
    <div className="audio-captura-controles">
      <div className="audio-acoes">
        <button
          type="button"
          className="btn audio-acao-principal record-button"
          disabled={bloqueado || estado.fase === "preparando"}
          onClick={() => (gravando ? sessao.concluirGravacao() : void sessao.gravar(dispositivo))}
        >
          <Icon name={gravando ? "stop" : "mic"} />
          {gravando ? "Parar gravação" : instrumento ? "Gravar violão" : "Gravar áudio"}
        </button>
        <Button
          icon="folder"
          disabled={gravando || bloqueado}
          onClick={() => arquivo.current?.click()}
        >
          Abrir áudio
        </Button>
        <label
          htmlFor={arquivosId}
          hidden
        >
          Arquivo de áudio local
        </label>
        <input
          id={arquivosId}
          aria-label="Arquivo de áudio local"
          ref={arquivo}
          hidden
          type="file"
          accept=".wav,.mp3,.ogg,.oga,.opus,.webm,audio/wav,audio/mpeg,audio/ogg,audio/webm"
          onChange={(e) => {
            const ficheiro = e.target.files?.[0]
            e.target.value = ""
            if (ficheiro) void sessao.importar(ficheiro)
          }}
        />
        {ocupada && <Button onClick={sessao.cancelarOperacao}>Cancelar operação</Button>}
        <Cronometro inicio={estado.iniciadaEm} />
      </div>
      <Medidor no={estado.medidor} />
      <small>
        Até {LIMITE_TAMANHO} e {LIMITE_DURACAO} · armazenamento temporário
      </small>
      {estado.mensagem && (
        <p
          className="audio-mensagem"
          role={estado.fase === "erro" ? "alert" : "status"}
        >
          {estado.mensagem}
        </p>
      )}
    </div>
  )
}

export function TransporteAudio({ sessao }: { sessao: SessaoAudio }) {
  const estado = useEstadoAudio(sessao)
  const take = estado.take
  const [segundos, setSegundos] = useState(0)
  useEffect(() => {
    let ultimo = -Infinity,
      quadro = 0
    const atualizar = () => setSegundos(sessao.posicao())
    const ler = (agora: number) => {
      if (agora - ultimo >= 100) {
        ultimo = agora
        atualizar()
      }
      quadro = requestAnimationFrame(ler)
    }
    atualizar()
    if (estado.tocando) quadro = requestAnimationFrame(ler)
    const cancelar = sessao.assinar(atualizar)
    return () => {
      cancelAnimationFrame(quadro)
      cancelar()
    }
  }, [sessao, take, estado.tocando])
  const ocupado = ["permissao", "gravando", "preparando", "finalizando"].includes(estado.fase)
  return (
    <section
      className="audio-timeline audio-transporte"
      aria-label="Transporte de áudio"
    >
      {take ? (
        <>
          <div className="audio-transporte-cabecalho">
            <strong>{take.nome}</strong>
            <small>
              {take.formato} · {take.canais === 1 ? "mono" : "estéreo"} · {take.taxa / 1000} kHz
            </small>
          </div>
          <Suspense fallback={<p>Preparando forma de onda…</p>}>
            <Onda
              key={take.id}
              sessao={sessao}
              take={take}
              tocando={estado.tocando}
            />
          </Suspense>
          <div className="audio-acoes">
            <Button
              disabled={ocupado}
              icon={estado.tocando ? "stop" : "play"}
              onClick={estado.tocando ? sessao.pausar : () => void sessao.tocar()}
            >
              {estado.tocando ? "Pausar" : "Reproduzir"}
            </Button>
            <label className="audio-posicao">
              Posição do áudio
              <input
                type="range"
                min={0}
                max={take.duracao}
                step="any"
                value={Math.min(take.duracao, segundos)}
                aria-valuetext={`${tempo(segundos)} de ${tempo(take.duracao)}`}
                onChange={(e) => sessao.buscar(e.target.valueAsNumber)}
              />
            </label>
            <time className="audio-tempo">
              {tempo(segundos)} / {tempo(take.duracao)}
            </time>
            <label className="audio-volume">
              Volume
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(estado.volume * 100)}
                aria-valuetext={`${Math.round(estado.volume * 100)}%`}
                onChange={(e) => sessao.definirVolume(e.target.valueAsNumber / 100)}
              />
            </label>
            <Button
              kind="ghost"
              icon="trash"
              onClick={sessao.descartar}
            >
              Descartar take
            </Button>
          </div>
        </>
      ) : (
        <p>Importe ou grave áudio para ouvir o take e navegar pela forma de onda.</p>
      )}
    </section>
  )
}

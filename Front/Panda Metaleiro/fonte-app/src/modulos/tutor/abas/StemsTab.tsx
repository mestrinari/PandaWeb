import { useEffect, useRef, useState } from "react"

import { type StemItem, jobMusicaTerminal } from "../../../api/musica/contrato"
import type { SessaoAudio, Take } from "../../../audio/sessao/SessaoAudio"
import { BotaoTutor as B, CampoTutor as F, Icon as G } from "../../../compartilhado/ui"
import { Section } from "../Paineis"
import type { useAnaliseMusical } from "../useAnaliseMusical"

function fmtDuracao(s: number) {
  if (!Number.isFinite(s) || s <= 0) return "00:00"
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`
}

export default function StemsTab({
  openMixer,
  audio,
  take,
  analise,
  onImportMixerSession,
}: {
  openMixer: () => void
  audio?: SessaoAudio
  take?: Take | null
  analise?: ReturnType<typeof useAnaliseMusical>
  onImportMixerSession?: (dados: Record<string, unknown>) => void
}) {
  const inputMusica = useRef<HTMLInputElement>(null)
  const inputSessao = useRef<HTMLInputElement>(null)
  const playerRef = useRef<HTMLAudioElement | null>(null)

  const [modelo, setModelo] = useState<"htdemucs_6s" | "htdemucs">("htdemucs_6s")
  const [shifts, setShifts] = useState(1)
  const [overlap, setOverlap] = useState(25)
  const [segment, setSegment] = useState("")
  const [selecionadoId, setSelecionadoId] = useState<string>("")
  const [tocandoId, setTocandoId] = useState<string>("")
  const [posAtual, setPosAtual] = useState(0)
  const [duracaoPlayer, setDuracaoPlayer] = useState(0)
  const [mensagem, setMensagem] = useState("")

  const [mostrarGuitarra, setMostrarGuitarra] = useState(false)
  const [refAIni, setRefAIni] = useState(0.5)
  const [refAFim, setRefAFim] = useState(2.5)
  const [refBIni, setRefBIni] = useState(3.5)
  const [refBFim, setRefBFim] = useState(5.5)

  const jobStems = analise?.jobsAtivos.stems
  const rodandoStems = Boolean(jobStems && !jobMusicaTerminal(jobStems))
  const jobGuitarSug = analise?.jobsAtivos.guitar_suggest
  const rodandoSug = Boolean(jobGuitarSug && !jobMusicaTerminal(jobGuitarSug))
  const jobGuitarSep = analise?.jobsAtivos.guitar_separate
  const rodandoSep = Boolean(jobGuitarSep && !jobMusicaTerminal(jobGuitarSep))

  const stemsRes = analise?.resultados?.stems
  const guitarRes = analise?.resultados?.guitarSeparate
  const guitarSug = analise?.resultados?.guitarSuggest
  const erro =
    analise?.erros.stems ?? analise?.erros.guitar_suggest ?? analise?.erros.guitar_separate

  const itensReais: StemItem[] = [...(stemsRes?.itens ?? []), ...(guitarRes?.itens ?? [])]
  const temReais = itensReais.length > 0
  const ativo = itensReais.find((s) => s.id === selecionadoId) ?? itensReais[0] ?? null

  useEffect(() => {
    if (guitarSug?.references) {
      setRefAIni(Number(guitarSug.references[0].toFixed(2)))
      setRefAFim(Number(guitarSug.references[1].toFixed(2)))
      setRefBIni(Number(guitarSug.references[2].toFixed(2)))
      setRefBFim(Number(guitarSug.references[3].toFixed(2)))
    }
  }, [guitarSug])

  useEffect(() => {
    return () => {
      playerRef.current?.pause()
      playerRef.current = null
    }
  }, [])

  function pararAudioStem() {
    if (playerRef.current) {
      playerRef.current.pause()
      playerRef.current.currentTime = 0
    }
    setTocandoId("")
    setPosAtual(0)
  }

  function tocarStem(stem: StemItem) {
    if (tocandoId === stem.id && playerRef.current && !playerRef.current.paused) {
      pararAudioStem()
      return
    }
    pararAudioStem()
    setSelecionadoId(stem.id)
    const el = new Audio(stem.url)
    playerRef.current = el
    el.ontimeupdate = () => setPosAtual(el.currentTime)
    el.onloadedmetadata = () => setDuracaoPlayer(el.duration || 0)
    el.onended = () => {
      setTocandoId("")
      setPosAtual(0)
    }
    void el
      .play()
      .then(() => setTocandoId(stem.id))
      .catch(() => setMensagem("Não foi possível reproduzir o stem."))
  }

  async function analisarStemSelecionado() {
    if (!ativo || !audio) return
    setMensagem(`Carregando ${ativo.arquivo} no Tutor…`)
    try {
      const resp = await fetch(ativo.url, { credentials: "same-origin" })
      if (!resp.ok) throw new Error("Falha ao baixar o WAV do stem.")
      const blob = await resp.blob()
      const arquivo = new File([blob], ativo.arquivo, { type: "audio/wav" })
      await audio.importar(arquivo)
      setMensagem(`${ativo.nome} carregado como take ativo para análise nas outras abas.`)
    } catch (err) {
      setMensagem(err instanceof Error ? err.message : "Erro ao carregar stem.")
    }
  }

  const stemGuitarra = stemsRes?.itens.find((i) => i.id === "guitar") ?? null
  const refParaGuitarra =
    stemGuitarra && stemsRes ? { jobId: stemsRes.jobId, arquivo: stemGuitarra.arquivo } : undefined

  const itensExibidos = temReais
    ? itensReais.map((s) => ({
        id: s.id,
        nome: s.nome,
        arquivo: s.arquivo,
        tamanho: `${(s.bytes / (1024 * 1024)).toFixed(1)} MB`,
        real: s,
      }))
    : []

  return (
    <div className="tab-stack">
      <input
        ref={inputMusica}
        type="file"
        accept="audio/*,.wav,.mp3,.ogg,.webm"
        hidden
        onChange={(e) => {
          const f = e.currentTarget.files?.[0]
          e.currentTarget.value = ""
          if (f && audio) void audio.importar(f)
        }}
      />
      <input
        ref={inputSessao}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={async (e) => {
          const f = e.currentTarget.files?.[0]
          e.currentTarget.value = ""
          if (!f) return
          try {
            const dados = JSON.parse(await f.text()) as Record<string, unknown>
            onImportMixerSession?.(dados)
          } catch {
            setMensagem("Arquivo de sessão da mesa inválido.")
          }
        }}
      />

      <div className="rhythm-toolbar wrap">
        <B
          primary
          icon="folder"
          disabled={!audio}
          onClick={() => inputMusica.current?.click()}
        >
          Escolher Música…
        </B>
        <F label="Modelo Demucs">
          <select
            value={modelo}
            onChange={(e) => setModelo(e.target.value as "htdemucs_6s" | "htdemucs")}
          >
            <option value="htdemucs_6s">6 Stems (htdemucs_6s)</option>
            <option value="htdemucs">4 Stems (htdemucs)</option>
          </select>
        </F>
        <B
          disabled={!analise?.disponivel || !take || rodandoStems}
          onClick={() =>
            void analise?.executar("stems", {
              model: modelo,
              shifts,
              overlap: overlap / 100,
              ...(segment ? { segment: Number(segment) } : {}),
            })
          }
        >
          {rodandoStems ? "Separando instrumentos…" : "Separar Instrumentos"}
        </B>
        {rodandoStems && <B onClick={() => void analise?.cancelar("stems")}>Cancelar</B>}
        <B
          disabled={!ativo || !audio}
          onClick={() => void analisarStemSelecionado()}
        >
          Analisar Stem Selecionado
        </B>
        <B
          disabled={!analise?.disponivel || (!take && !refParaGuitarra)}
          onClick={() => setMostrarGuitarra((v) => !v)}
        >
          Separar guitarra…
        </B>
        <B
          icon="play"
          disabled={!ativo}
          onClick={() => ativo && tocarStem(ativo)}
        >
          Ouvir Stem
        </B>
        <B
          icon="stop"
          disabled={!tocandoId}
          onClick={pararAudioStem}
        >
          Parar
        </B>
        <B
          primary
          onClick={openMixer}
        >
          Mesa de stems…
        </B>
        <B onClick={() => inputSessao.current?.click()}>Abrir sessão da mesa…</B>
        <B
          disabled={!stemsRes?.jobId && !guitarRes?.jobId}
          onClick={() => {
            const id = stemsRes?.jobId ?? guitarRes?.jobId
            if (id) void analise?.abrirPasta(id)
          }}
        >
          Abrir Pasta
        </B>
      </div>

      {erro && <p role="alert">{erro}</p>}
      {mensagem && <p role="status">{mensagem}</p>}

      {mostrarGuitarra && (
        <Section
          title="Separação guiada de guitarra (NMF CPU)"
          note={stemGuitarra ? "Usando o stem guitar.wav separado" : "Usando o take atual"}
        >
          <div className="rhythm-toolbar wrap">
            <B
              disabled={rodandoSug || (!take && !refParaGuitarra)}
              onClick={() => void analise?.executar("guitar_suggest", {}, refParaGuitarra)}
            >
              {rodandoSug ? "Sugerindo…" : "Sugerir referências A/B"}
            </B>
            <B
              primary
              disabled={rodandoSep || (!take && !refParaGuitarra)}
              onClick={() =>
                void analise?.executar(
                  "guitar_separate",
                  { references: [refAIni, refAFim, refBIni, refBFim] },
                  refParaGuitarra,
                )
              }
            >
              {rodandoSep ? "Separando guitarras…" : "Separar Guitarra A/B"}
            </B>
          </div>
          <div className="accordion-body parameter-grid">
            <F label="Ref A início (s)">
              <input
                type="number"
                step="0.1"
                value={refAIni}
                onChange={(e) => setRefAIni(Number(e.target.value))}
              />
            </F>
            <F label="Ref A fim (s)">
              <input
                type="number"
                step="0.1"
                value={refAFim}
                onChange={(e) => setRefAFim(Number(e.target.value))}
              />
            </F>
            <F label="Ref B início (s)">
              <input
                type="number"
                step="0.1"
                value={refBIni}
                onChange={(e) => setRefBIni(Number(e.target.value))}
              />
            </F>
            <F label="Ref B fim (s)">
              <input
                type="number"
                step="0.1"
                value={refBFim}
                onChange={(e) => setRefBFim(Number(e.target.value))}
              />
            </F>
          </div>
        </Section>
      )}

      <Section
        title="Stems separados"
        note={
          temReais
            ? `${itensReais.length} arquivos prontos · ${stemsRes?.model ?? ""}`
            : "Prévia ilustrativa até separar um áudio"
        }
      >
        <F
          label={`Posição · ${fmtDuracao(posAtual)} / ${fmtDuracao(duracaoPlayer || take?.duracao || 0)}`}
        >
          <input
            type="range"
            min={0}
            max={Math.max(1, duracaoPlayer || take?.duracao || 1)}
            step={0.1}
            value={posAtual}
            disabled={!playerRef.current}
            onChange={(e) => {
              const t = Number(e.target.value)
              setPosAtual(t)
              if (playerRef.current) playerRef.current.currentTime = t
            }}
          />
        </F>
        <div className="stem-list">
          {itensExibidos.length ? (
            itensExibidos.map((s) => {
              const selecionado = (ativo?.id ?? "guitar") === s.id
              return (
                <div
                  className={`stem-row ${selecionado ? "active" : ""}`}
                  key={s.id}
                  onClick={() => s.real && setSelecionadoId(s.id)}
                >
                  <button
                    type="button"
                    disabled={!s.real}
                    onClick={(e) => {
                      e.stopPropagation()
                      if (s.real) tocarStem(s.real)
                    }}
                  >
                    <G name={tocandoId === s.id ? "stop" : "play"} />
                  </button>
                  <span className="stem-color" />
                  <div>
                    <strong>{s.nome}</strong>
                    <small>{s.arquivo}</small>
                  </div>
                  <i>
                    <b style={{ width: tocandoId === s.id ? "100%" : "65%" }} />
                  </i>
                  <em>{s.tamanho}</em>
                  {s.real && (
                    <a
                      href={s.real.url}
                      download={s.real.arquivo}
                      onClick={(e) => e.stopPropagation()}
                    >
                      WAV
                    </a>
                  )}
                </div>
              )
            })
          ) : (
            <p>Nenhum stem separado ainda. Escolha uma música e clique em Separar Instrumentos.</p>
          )}
        </div>
      </Section>

      <details className="t-accordion">
        <summary>
          Demucs v4 <span>{modelo} · CPU</span>
        </summary>
        <div className="accordion-body parameter-grid">
          <F label="Shifts">
            <input
              type="number"
              min={1}
              max={5}
              value={shifts}
              onChange={(e) => setShifts(Number(e.target.value) || 1)}
            />
          </F>
          <F label="Overlap (%)">
            <input
              type="range"
              min={10}
              max={50}
              value={overlap}
              onChange={(e) => setOverlap(Number(e.target.value))}
            />
          </F>
          <F label="Segmento (5–7 s ou vazio)">
            <input
              placeholder="automático"
              value={segment}
              onChange={(e) => setSegment(e.target.value)}
            />
          </F>
        </div>
      </details>
    </div>
  )
}

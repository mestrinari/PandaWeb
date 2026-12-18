import { useEffect, useRef, useState } from "react"

import type { StemItem } from "../../api/musica/contrato"
import { exportarWavMusical } from "../../audio/navegador/wav-musical"
import { Dialogo } from "../../compartilhado/Dialogo"
import { BotaoTutor as B, CampoTutor as F } from "../../compartilhado/ui"

type CanalMixer = {
  id: string
  nome: string
  arquivo: string
  url?: string
  ativo: boolean
  mute: boolean
  solo: boolean
  volumeDb: number
  pan: number
}

function dbParaGanho(db: number) {
  return db <= -48 ? 0 : Math.pow(10, db / 20)
}

export default function MixerModal({
  onClose,
  stems = [],
  sessaoInicial = null,
}: {
  onClose: () => void
  stems?: StemItem[]
  sessaoInicial?: Record<string, unknown> | null
}) {
  const criarCanaisIniciais = (): CanalMixer[] => {
    const base: CanalMixer[] = stems.length
      ? stems.map((s) => ({
          id: s.id,
          nome: s.nome,
          arquivo: s.arquivo,
          url: s.url,
          ativo: true,
          mute: false,
          solo: false,
          volumeDb: 0,
          pan: 0,
        }))
      : ["Voz", "Bateria", "Baixo", "Guitarra", "Piano", "Outros"].map((nome) => ({
          id: nome.toLowerCase(),
          nome,
          arquivo: `stem_${nome.toLowerCase()}.wav`,
          ativo: true,
          mute: false,
          solo: false,
          volumeDb: 0,
          pan: 0,
        }))

    const canaisSalvos = Array.isArray(sessaoInicial?.canais)
      ? (sessaoInicial.canais as Partial<CanalMixer>[])
      : []
    return base.map((c) => {
      const salvo = canaisSalvos.find((x) => x.id === c.id || x.arquivo === c.arquivo)
      return salvo
        ? {
            ...c,
            ativo: salvo.ativo ?? c.ativo,
            mute: salvo.mute ?? c.mute,
            solo: salvo.solo ?? c.solo,
            volumeDb: typeof salvo.volumeDb === "number" ? salvo.volumeDb : c.volumeDb,
            pan: typeof salvo.pan === "number" ? salvo.pan : c.pan,
          }
        : c
    })
  }

  const [canais, setCanais] = useState<CanalMixer[]>(criarCanaisIniciais)
  const [masterDb, setMasterDb] = useState<number>(
    typeof sessaoInicial?.masterDb === "number" ? sessaoInicial.masterDb : 0,
  )
  const [normalizar, setNormalizar] = useState<boolean>(
    typeof sessaoInicial?.normalizar === "boolean" ? sessaoInicial.normalizar : true,
  )
  const [historico, setHistorico] = useState<CanalMixer[][]>([])
  const [futuro, setFuturo] = useState<CanalMixer[][]>([])
  const [buffers, setBuffers] = useState<Record<string, AudioBuffer>>({})
  const [carregando, setCarregando] = useState(false)
  const [tocando, setTocando] = useState(false)
  const [picoDb, setPicoDb] = useState<number | null>(null)
  const [mensagem, setMensagem] = useState("")

  const ctxRef = useRef<AudioContext | null>(null)
  const fontesRef = useRef<AudioBufferSourceNode[]>([])
  const ganhosRef = useRef<Record<string, GainNode>>({})
  const pansRef = useRef<Record<string, StereoPannerNode>>({})
  const masterNodeRef = useRef<GainNode | null>(null)

  useEffect(() => {
    let ativo = true
    const urls = stems.filter((s) => s.url)
    if (!urls.length) return
    setCarregando(true)
    const ctx = new AudioContext()
    ctxRef.current = ctx

    Promise.all(
      urls.map(async (s) => {
        const resp = await fetch(s.url, { credentials: "same-origin" })
        const arr = await resp.arrayBuffer()
        const buf = await ctx.decodeAudioData(arr)
        return [s.id, buf] as const
      }),
    )
      .then((lista) => {
        if (!ativo) return
        setBuffers(Object.fromEntries(lista))
        setMensagem(`${lista.length} stems decodificados para mixagem.`)
      })
      .catch(() => {
        if (ativo) setMensagem("Falha ao decodificar stems para o mixer.")
      })
      .finally(() => {
        if (ativo) setCarregando(false)
      })

    return () => {
      ativo = false
      pararMixagem()
      void ctx.close().catch(() => {})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const algumSolo = canais.some((c) => c.solo)
    for (const c of canais) {
      const g = ganhosRef.current[c.id]
      const p = pansRef.current[c.id]
      if (g) {
        const audivel = c.ativo && !c.mute && (!algumSolo || c.solo)
        g.gain.value = audivel ? dbParaGanho(c.volumeDb) : 0
      }
      if (p) p.pan.value = c.pan
    }
    if (masterNodeRef.current) {
      masterNodeRef.current.gain.value = dbParaGanho(masterDb)
    }
  }, [canais, masterDb])

  function atualizarCanais(fn: (prev: CanalMixer[]) => CanalMixer[]) {
    setCanais((prev) => {
      setHistorico((h) => [...h.slice(-19), prev])
      setFuturo([])
      return fn(prev)
    })
  }

  function desfazer() {
    setHistorico((h) => {
      if (!h.length) return h
      const anterior = h[h.length - 1]
      setCanais((atual) => {
        setFuturo((f) => [atual, ...f])
        return anterior
      })
      return h.slice(0, -1)
    })
  }

  function refazer() {
    setFuturo((f) => {
      if (!f.length) return f
      const proximo = f[0]
      setCanais((atual) => {
        setHistorico((h) => [...h, atual])
        return proximo
      })
      return f.slice(1)
    })
  }

  function pararMixagem() {
    for (const src of fontesRef.current) {
      try {
        src.stop()
        src.disconnect()
      } catch {
        // já encerrado
      }
    }
    fontesRef.current = []
    setTocando(false)
  }

  async function tocarMixagem() {
    const ctx = ctxRef.current
    const lista = Object.entries(buffers)
    if (!ctx || !lista.length) return
    pararMixagem()
    if (ctx.state === "suspended") await ctx.resume()

    const master = ctx.createGain()
    master.gain.value = dbParaGanho(masterDb)
    master.connect(ctx.destination)
    masterNodeRef.current = master

    const algumSolo = canais.some((c) => c.solo)
    const novasFontes: AudioBufferSourceNode[] = []
    for (const [id, buf] of lista) {
      const c = canais.find((x) => x.id === id)
      if (!c) continue
      const src = ctx.createBufferSource()
      src.buffer = buf
      const gain = ctx.createGain()
      const audivel = c.ativo && !c.mute && (!algumSolo || c.solo)
      gain.gain.value = audivel ? dbParaGanho(c.volumeDb) : 0
      const panner = ctx.createStereoPanner()
      panner.pan.value = c.pan
      src.connect(gain)
      gain.connect(panner)
      panner.connect(master)
      ganhosRef.current[id] = gain
      pansRef.current[id] = panner
      if (novasFontes.length === 0) {
        src.onended = () => setTocando(false)
      }
      src.start()
      novasFontes.push(src)
    }
    fontesRef.current = novasFontes
    setTocando(true)
  }

  async function renderizarMix(): Promise<AudioBuffer | null> {
    const lista = Object.entries(buffers)
    if (!lista.length) return null
    const taxa = lista[0][1].sampleRate
    const maxLen = Math.max(...lista.map(([, b]) => b.length))
    const off = new OfflineAudioContext(2, maxLen, taxa)
    const master = off.createGain()
    master.gain.value = dbParaGanho(masterDb)
    master.connect(off.destination)

    const algumSolo = canais.some((c) => c.solo)
    for (const [id, buf] of lista) {
      const c = canais.find((x) => x.id === id)
      if (!c || !c.ativo || c.mute || (algumSolo && !c.solo)) continue
      const src = off.createBufferSource()
      src.buffer = buf
      const gain = off.createGain()
      gain.gain.value = dbParaGanho(c.volumeDb)
      const pan = off.createStereoPanner()
      pan.pan.value = c.pan
      src.connect(gain)
      gain.connect(pan)
      pan.connect(master)
      src.start()
    }
    return off.startRendering()
  }

  async function medirPico() {
    const buf = await renderizarMix()
    if (!buf) return
    let maxVal = 0
    for (let ch = 0; ch < buf.numberOfChannels; ch++) {
      const data = buf.getChannelData(ch)
      for (let i = 0; i < data.length; i++) {
        const v = Math.abs(data[i])
        if (v > maxVal) maxVal = v
      }
    }
    setPicoDb(maxVal > 0 ? 20 * Math.log10(maxVal) : -96)
  }

  async function exportarWav() {
    const buf = await renderizarMix()
    if (!buf) return
    if (normalizar) {
      let maxVal = 0
      for (let ch = 0; ch < buf.numberOfChannels; ch++) {
        const data = buf.getChannelData(ch)
        for (let i = 0; i < data.length; i++) {
          const v = Math.abs(data[i])
          if (v > maxVal) maxVal = v
        }
      }
      if (maxVal > 0) {
        const fator = 0.95 / maxVal
        for (let ch = 0; ch < buf.numberOfChannels; ch++) {
          const data = buf.getChannelData(ch)
          for (let i = 0; i < data.length; i++) data[i] *= fator
        }
      }
    }
    const blob = await exportarWavMusical(buf, new AbortController().signal)
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "panda-mix-stems.wav"
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setMensagem("Mixagem exportada em WAV.")
  }

  function salvarSessao() {
    const payload = { versao: 1, masterDb, normalizar, canais }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "panda-mesa-stems.json"
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setMensagem("Sessão da mesa salva.")
  }

  return (
    <Dialogo
      tema="bambu"
      wide
      title="Panda · Mesa de stems"
      subtitle="Mixagem multitrack local no navegador"
      onClose={onClose}
      footer={
        <>
          <span className="mixer-safe">
            {picoDb !== null
              ? `Pico ${picoDb.toFixed(1)} dBFS`
              : carregando
                ? "Carregando stems…"
                : mensagem || "Pronto"}
          </span>
          <B
            disabled={!Object.keys(buffers).length}
            onClick={() => void medirPico()}
          >
            Medir pico
          </B>
          <B
            primary
            disabled={!Object.keys(buffers).length}
            onClick={() => void exportarWav()}
          >
            Exportar WAV…
          </B>
          <B onClick={onClose}>Fechar</B>
        </>
      }
    >
      <div className="mixer">
        <div className="mixer-toolbar">
          <B
            icon="play"
            primary
            disabled={!Object.keys(buffers).length || carregando}
            onClick={() => void tocarMixagem()}
          >
            {tocando ? "Reiniciar mixagem" : "Ouvir mixagem"}
          </B>
          <B
            icon="stop"
            disabled={!tocando}
            onClick={pararMixagem}
          >
            Parar
          </B>
          <B
            icon="save"
            onClick={salvarSessao}
          >
            Salvar sessão…
          </B>
          <B
            disabled={!historico.length}
            onClick={desfazer}
          >
            Desfazer
          </B>
          <B
            disabled={!futuro.length}
            onClick={refazer}
          >
            Refazer
          </B>
        </div>
        <div className="master-strip">
          <div>
            <span>VOLUME MASTER</span>
            <input
              type="range"
              min={-36}
              max={6}
              step={0.5}
              value={masterDb}
              onChange={(e) => setMasterDb(Number(e.target.value))}
            />
            <strong>{masterDb.toFixed(1)} dB</strong>
          </div>
          <label>
            <input
              type="checkbox"
              checked={normalizar}
              onChange={(e) => setNormalizar(e.target.checked)}
            />{" "}
            Normalizar ao exportar
          </label>
        </div>
        <div className="tracks">
          {canais.map((t) => (
            <div
              className="track"
              key={t.id}
            >
              <label>
                <input
                  type="checkbox"
                  checked={t.ativo}
                  onChange={(e) =>
                    atualizarCanais((prev) =>
                      prev.map((c) => (c.id === t.id ? { ...c, ativo: e.target.checked } : c)),
                    )
                  }
                />{" "}
                Ativar
              </label>
              <span className="track-color" />
              <div className="track-name">
                <strong>{t.nome}</strong>
                <small>{t.arquivo}</small>
              </div>
              <button
                type="button"
                className={t.mute ? "active" : ""}
                onClick={() =>
                  atualizarCanais((prev) =>
                    prev.map((c) => (c.id === t.id ? { ...c, mute: !c.mute } : c)),
                  )
                }
              >
                M
              </button>
              <button
                type="button"
                className={t.solo ? "active" : ""}
                onClick={() =>
                  atualizarCanais((prev) =>
                    prev.map((c) => (c.id === t.id ? { ...c, solo: !c.solo } : c)),
                  )
                }
              >
                S
              </button>
              <F label="Volume dB">
                <input
                  type="range"
                  min={-48}
                  max={6}
                  step={0.5}
                  value={t.volumeDb}
                  onChange={(e) =>
                    atualizarCanais((prev) =>
                      prev.map((c) =>
                        c.id === t.id ? { ...c, volumeDb: Number(e.target.value) } : c,
                      ),
                    )
                  }
                />
              </F>
              <em>{t.volumeDb.toFixed(1)}</em>
              <F label="Pan">
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.05}
                  value={t.pan}
                  onChange={(e) =>
                    atualizarCanais((prev) =>
                      prev.map((c) => (c.id === t.id ? { ...c, pan: Number(e.target.value) } : c)),
                    )
                  }
                />
              </F>
            </div>
          ))}
        </div>
      </div>
    </Dialogo>
  )
}

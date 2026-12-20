import { useEffect, useState } from "react"

import type { TimbrePartitura } from "./tipos"
import type { ControleAudioPartitura } from "./useAudioPartitura"

const VELOCIDADES = [0.5, 0.75, 1, 1.25] as const

export default function ControlesAudioPartitura({ audio }: { audio: ControleAudioPartitura }) {
  const { timeline } = audio
  const compassos = timeline?.compassos ?? []
  const primeiroCompasso = compassos[0]?.numero ?? 1
  const ultimoCompasso = compassos[compassos.length - 1]?.numero ?? 1

  const [loopInicio, setLoopInicio] = useState(primeiroCompasso)
  const [loopFim, setLoopFim] = useState(ultimoCompasso)

  useEffect(() => {
    setLoopInicio(primeiroCompasso)
    setLoopFim(ultimoCompasso)
  }, [primeiroCompasso, ultimoCompasso])

  const semEventos = !timeline || timeline.eventos.length === 0

  return (
    <section
      className="osmd-audio-box"
      role="region"
      aria-label="Player de áudio da partitura"
    >
      <div className="osmd-audio-row">
        <div className="osmd-toolbar-grupo">
          {audio.estado === "tocando" ? (
            <button
              type="button"
              className="osmd-btn osmd-btn--ativo"
              onClick={audio.pause}
              aria-label="Pausar execução da partitura"
            >
              ⏸ Pausar
            </button>
          ) : (
            <button
              type="button"
              className="osmd-btn osmd-btn--ativo"
              disabled={semEventos || audio.carregandoTimeline}
              onClick={() => void audio.play()}
              aria-label="Tocar partitura"
            >
              ▶ Tocar
            </button>
          )}
          <button
            type="button"
            className="osmd-btn"
            disabled={audio.estado === "parado" && audio.batidaAtual === 0}
            onClick={audio.stop}
            aria-label="Parar execução da partitura"
          >
            ■ Parar
          </button>
        </div>

        <span className="osmd-audio-status">
          {audio.carregandoTimeline
            ? "Preparando áudio…"
            : timeline
              ? `Compasso ${audio.compassoAtual} / ${compassos.length || 1}`
              : "Sem partitura carregada"}
        </span>

        {audio.notasAtivas.length > 0 && (
          <div
            className="osmd-notas-ativas"
            aria-live="polite"
            aria-label="Notas tocando agora"
          >
            {audio.notasAtivas.map((ev) => (
              <span
                key={ev.id}
                className="osmd-nota-badge"
              >
                {ev.cifra}
                {ev.oitava}
              </span>
            ))}
          </div>
        )}
      </div>

      {timeline && (
        <input
          type="range"
          className="osmd-audio-progress"
          aria-label="Progresso na partitura em batidas"
          min={0}
          max={Math.max(0.1, timeline.totalBatidas)}
          step={0.1}
          value={Math.min(timeline.totalBatidas, audio.batidaAtual)}
          onChange={(e) => audio.seekBatida(Number(e.target.value))}
        />
      )}

      <div className="osmd-audio-row">
        <label className="osmd-audio-campo">
          BPM
          <input
            type="number"
            className="osmd-input osmd-input--num"
            aria-label="Andamento em BPM"
            min={30}
            max={260}
            value={audio.bpm}
            onChange={(e) => audio.setBpm(Number(e.target.value))}
          />
        </label>

        <div
          className="osmd-toolbar-grupo"
          aria-label="Velocidade"
        >
          {VELOCIDADES.map((vel) => (
            <button
              key={vel}
              type="button"
              aria-pressed={audio.escalaVelocidade === vel}
              className={`osmd-btn ${audio.escalaVelocidade === vel ? "osmd-btn--ativo" : ""}`}
              onClick={() => audio.setEscalaVelocidade(vel)}
            >
              {Math.round(vel * 100)}%
            </button>
          ))}
        </div>

        <label className="osmd-audio-campo">
          Timbre
          <select
            className="osmd-select"
            aria-label="Timbre da síntese"
            value={audio.timbre}
            onChange={(e) => audio.setTimbre(e.target.value as TimbrePartitura)}
          >
            <option value="piano">Piano suave</option>
            <option value="violao">Violão</option>
            <option value="senoide">Senoide pura</option>
          </select>
        </label>

        <label className="osmd-audio-campo">
          Volume
          <input
            type="range"
            aria-label="Volume do áudio"
            min={0}
            max={1}
            step={0.05}
            value={audio.volume}
            onChange={(e) => audio.setVolume(Number(e.target.value))}
          />
        </label>

        <label className="osmd-audio-campo">
          A4 (Hz)
          <input
            type="number"
            className="osmd-input osmd-input--num"
            aria-label="Afinação de referência A4 em Hz"
            min={420}
            max={460}
            value={audio.referenciaHz}
            onChange={(e) => audio.setReferenciaHz(Number(e.target.value))}
          />
        </label>

        <label className="osmd-check">
          <input
            type="checkbox"
            checked={audio.metronomoAtivo}
            onChange={(e) => audio.setMetronomoAtivo(e.target.checked)}
          />
          Metrônomo
        </label>

        <label className="osmd-check">
          <input
            type="checkbox"
            checked={audio.preContagem}
            onChange={(e) => audio.setPreContagem(e.target.checked)}
          />
          Pré-contagem
        </label>
      </div>

      {compassos.length > 0 && (
        <div className="osmd-audio-row">
          <div
            className="osmd-compassos-bar"
            aria-label="Navegação por compassos"
          >
            {compassos.map((comp) => (
              <button
                key={comp.numero}
                type="button"
                className={`osmd-compasso-chip ${
                  audio.compassoAtual === comp.numero && audio.estado === "tocando"
                    ? "osmd-compasso-chip--ativo"
                    : ""
                }`}
                onClick={() => audio.seekCompasso(comp.numero)}
                title={`Ir para compasso ${comp.numero}`}
              >
                C{comp.numero}
              </button>
            ))}
          </div>

          <div className="osmd-toolbar-grupo">
            <label className="osmd-audio-campo">
              Loop C
              <input
                type="number"
                className="osmd-input osmd-input--mini"
                aria-label="Compasso inicial do loop"
                min={primeiroCompasso}
                max={ultimoCompasso}
                value={loopInicio}
                onChange={(e) => {
                  const val = Number(e.target.value)
                  setLoopInicio(val)
                  if (audio.loop) audio.setLoop({ inicioCompasso: val, fimCompasso: loopFim })
                }}
              />
            </label>
            <label className="osmd-audio-campo">
              até C
              <input
                type="number"
                className="osmd-input osmd-input--mini"
                aria-label="Compasso final do loop"
                min={primeiroCompasso}
                max={ultimoCompasso}
                value={loopFim}
                onChange={(e) => {
                  const val = Number(e.target.value)
                  setLoopFim(val)
                  if (audio.loop) audio.setLoop({ inicioCompasso: loopInicio, fimCompasso: val })
                }}
              />
            </label>
            <button
              type="button"
              aria-pressed={audio.loop !== null}
              className={`osmd-btn ${audio.loop !== null ? "osmd-btn--ativo" : ""}`}
              onClick={() =>
                audio.setLoop(
                  audio.loop ? null : { inicioCompasso: loopInicio, fimCompasso: loopFim },
                )
              }
            >
              {audio.loop ? "Loop ativo" : "Ativar loop"}
            </button>
          </div>
        </div>
      )}

      {timeline && timeline.partes.length > 1 && (
        <div
          className="osmd-audio-row"
          aria-label="Partes da partitura"
        >
          {timeline.partes.map((parte) => {
            const mutada = audio.partesMutadas.includes(parte.id)
            return (
              <button
                key={parte.id}
                type="button"
                aria-pressed={mutada}
                className={`osmd-btn ${mutada ? "" : "osmd-btn--ativo"}`}
                onClick={() => audio.alternarMuteParte(parte.id)}
              >
                {mutada ? `🔇 ${parte.nome}` : `🔊 ${parte.nome}`}
              </button>
            )
          })}
        </div>
      )}

      {audio.erroAudio && (
        <p
          className="osmd-erro"
          role="alert"
        >
          {audio.erroAudio}
        </p>
      )}
    </section>
  )
}

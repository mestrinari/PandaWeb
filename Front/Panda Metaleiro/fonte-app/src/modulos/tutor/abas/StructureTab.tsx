import { useState } from "react"

import { jobMusicaTerminal } from "../../../api/musica/contrato"
import type { SugestaoEstudo } from "../../../audio/estudo/preset"
import type { SessaoAudio, Take } from "../../../audio/sessao/SessaoAudio"
import { BotaoTutor as B, CampoTutor as F } from "../../../compartilhado/ui"
import { Section, Waveform } from "../Paineis"
import type { useAnaliseMusical } from "../useAnaliseMusical"

function fmtTempo(s: number) {
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`
}

export default function StructureTab({
  audio,
  take,
  analise,
  sugerirEstudo,
}: {
  audio?: SessaoAudio
  take?: Take | null
  analise?: ReturnType<typeof useAnaliseMusical>
  sugerirEstudo?: (valor: SugestaoEstudo) => void
}) {
  const [selecionada, setSelecionada] = useState(0)
  const [gaussianKernel, setGaussianKernel] = useState(24)
  const [medianFilter, setMedianFilter] = useState(3)
  const [peakDistance, setPeakDistance] = useState(20)

  const jobEstrutura = analise?.jobsAtivos.structure
  const rodandoEstrutura = Boolean(jobEstrutura && !jobMusicaTerminal(jobEstrutura))
  const jobLoudness = analise?.jobsAtivos.loudness
  const rodandoLoudness = Boolean(jobLoudness && !jobMusicaTerminal(jobLoudness))

  const estrutura = analise?.resultados?.structure
  const loudness = analise?.resultados?.loudness
  const erro = analise?.erros.structure ?? analise?.erros.loudness

  const secoes = estrutura?.secoes ?? []

  const ativa = secoes[Math.min(selecionada, Math.max(0, secoes.length - 1))]

  function exportarAudacity() {
    const linhas = secoes.map((s) => `${s.inicio.toFixed(3)}\t${s.fim.toFixed(3)}\t${s.rotulo}`)
    const blob = new Blob([linhas.join("\n") + "\n"], { type: "text/plain;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "marcadores-audacity.txt"
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div className="tab-stack">
      <div className="rhythm-toolbar">
        <B
          primary
          disabled={!analise?.disponivel || !take || rodandoEstrutura}
          onClick={() =>
            void analise?.executar("structure", {
              gaussian_kernel: gaussianKernel,
              median_filter: medianFilter,
              peak_distance: peakDistance,
            })
          }
        >
          {rodandoEstrutura ? "Detectando seções…" : "Detectar seções"}
        </B>
        {rodandoEstrutura && <B onClick={() => void analise?.cancelar("structure")}>Cancelar</B>}
        <B
          disabled={!analise?.disponivel || !take || rodandoLoudness}
          onClick={() => void analise?.executar("loudness")}
        >
          {rodandoLoudness ? "Medindo…" : "Medir loudness"}
        </B>
        <B
          onClick={exportarAudacity}
          disabled={!secoes.length}
        >
          Exportar marcadores do Audacity…
        </B>
        <B
          icon="play"
          disabled={!take || !audio || !ativa}
          onClick={() => {
            if (!audio || !ativa) return
            audio.buscar(ativa.inicio)
            void audio.tocar()
          }}
        >
          Ouvir seção
        </B>
        <B
          disabled={!take || !ativa || !sugerirEstudo}
          onClick={() => {
            if (!ativa || !sugerirEstudo) return
            sugerirEstudo({
              nome: ativa.rotulo,
              legado: {
                inicio: ativa.inicio,
                fim: ativa.fim,
                bpm: 96,
                compasso: "4/4",
                contagem: "4",
                repetir: true,
                velocidade: 100,
                cliques: 62,
              },
            })
          }}
        >
          Preparar loop
        </B>
        <B
          icon="stop"
          disabled={!audio}
          onClick={() => audio?.pausar()}
        >
          Parar seção
        </B>
      </div>

      {erro && <p role="alert">{erro}</p>}

      {loudness && (
        <div className="summary-strip">
          <div>
            <small>LOUDNESS INTEGRADO</small>
            <strong>
              {loudness.integratedLufs !== null
                ? `${loudness.integratedLufs.toFixed(1)} LUFS`
                : "—"}
            </strong>
            <span>ITU-R BS.1770</span>
          </div>
          <div>
            <small>SAMPLE PEAK</small>
            <strong>
              {loudness.samplePeakDbfs !== null
                ? `${loudness.samplePeakDbfs.toFixed(1)} dBFS`
                : "—"}
            </strong>
            <span>Pico digital</span>
          </div>
          <div>
            <small>DURAÇÃO MEDIDA</small>
            <strong>{loudness.durationSeconds.toFixed(1)} s</strong>
            <span>{estrutura ? `${estrutura.gruposDistintos} grupos` : "Sem segmentação"}</span>
          </div>
        </div>
      )}

      <div className="structure-layout">
        <Section
          title="Seções estimadas do áudio"
          note={estrutura ? "Segmentação real via MSAF Foote" : "Nenhuma seção detectada ainda"}
        >
          {secoes.length ? (
            secoes.map((s, i) => (
              <button
                type="button"
                className={`section-row ${i === selecionada ? "active" : ""}`}
                key={s.id}
                onClick={() => setSelecionada(i)}
              >
                <span className="section-color" />
                <b>{s.grupo}</b>
                <div>
                  <strong>{s.rotulo}</strong>
                  <small>
                    {fmtTempo(s.inicio)}–{fmtTempo(s.fim)}
                  </small>
                </div>
                <em>{i === selecionada ? "Selecionada" : "Selecionar"}</em>
              </button>
            ))
          ) : (
            <p>Importe um take e clique em Detectar seções.</p>
          )}
          <div className="group-nav">
            <B
              disabled={selecionada <= 0}
              onClick={() => setSelecionada((n) => Math.max(0, n - 1))}
            >
              ← Anterior
            </B>
            <span>
              Grupo {ativa?.grupo ?? "—"} · {selecionada + 1} de {secoes.length}
            </span>
            <B
              disabled={selecionada >= secoes.length - 1}
              onClick={() => setSelecionada((n) => Math.min(secoes.length - 1, n + 1))}
            >
              Próxima →
            </B>
          </div>
        </Section>
        <Section title="Mapa da música">
          <div className="song-map">
            {secoes.map((s, i) => (
              <div
                key={s.id}
                style={{ flex: Math.max(0.5, s.duracao) }}
                onClick={() => setSelecionada(i)}
              >
                <span>{s.grupo}</span>
                <small>{s.rotulo}</small>
              </div>
            ))}
          </div>
          {!take && <Waveform />}
        </Section>
      </div>

      <details className="t-accordion">
        <summary>
          MSAF Foote{" "}
          <span>
            Kernel {gaussianKernel} · Mediana {medianFilter}
          </span>
        </summary>
        <div className="accordion-body parameter-grid">
          <F label="Kernel gaussiano">
            <input
              type="number"
              min={2}
              max={64}
              value={gaussianKernel}
              onChange={(e) => setGaussianKernel(Number(e.target.value) || 24)}
            />
          </F>
          <F label="Filtro mediana">
            <input
              type="number"
              min={1}
              max={15}
              value={medianFilter}
              onChange={(e) => setMedianFilter(Number(e.target.value) || 3)}
            />
          </F>
          <F label="Distância de picos">
            <input
              type="number"
              min={2}
              max={64}
              value={peakDistance}
              onChange={(e) => setPeakDistance(Number(e.target.value) || 20)}
            />
          </F>
        </div>
      </details>
    </div>
  )
}

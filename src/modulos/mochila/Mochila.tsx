import { useState } from "react"
import ContaEquipe from "../../compartilhado/ContaEquipe/ContaEquipe"
import { useSessaoSite } from "../../compartilhado/useSessaoSite"

import { type Aba, Abas, Icon, useFocoDoModulo } from "../../compartilhado/ui"
import ForestArt from "./ForestArt"
import AnotacaoTab from "./abas/AnotacaoTab"
import ExerciciosTab from "./abas/ExerciciosTab"
import type { PresetTreinoMochila } from "./abas/MetronomoMochila"
import PlanoEstudoTab from "./abas/PlanoEstudoTab"
import TeoriaTab from "./abas/TeoriaTab"
import TreinoTab from "./abas/TreinoTab"
import type { ExercicioMochila } from "./dados/exercicios"
import ContaEstudo from "./integracao/ContaEstudo"
import "./mochila.css"
import { PLANO_ESTUDO_INICIAL, esquemaPlanoEstudoMochila } from "./persistencia/esquemas"
import { usePersistenciaMochila } from "./persistencia/usePersistenciaMochila"

const ABAS_MOCHILA: readonly Aba[] = [
  { nome: "Conta", icon: "file", meta: "Perfil pessoal" },
  { nome: "Prática diária", icon: "list", meta: "Calendário e checklist" },
  { nome: "Histórico", icon: "list", meta: "Execuções anteriores" },
  { nome: "Treino", icon: "tuner", meta: "Afinador e metrônomo" },
  { nome: "Anotação", icon: "file", meta: "Rascunho de sessão" },
  { nome: "Livro de teoria", icon: "notes", meta: "Escalas, acordes e intervalos" },
  { nome: "Exercícios", icon: "lab", meta: "Fichas e PDF" },
  { nome: "Plano de estudo", icon: "list", meta: "Checklist de treino" },
]

export default function Mochila({ onClose }: { onClose: () => void }) {
  const estadoConta = useSessaoSite()
  const focoRef = useFocoDoModulo()
  const [abaAtiva, setAbaAtiva] = useState<string>(() => window.location.pathname.startsWith("/maestro/exercicios") ? "Exercícios" : "Treino")
  const [treinoPreset, setTreinoPreset] = useState<PresetTreinoMochila | null>(null)
  const [avisoAcao, setAvisoAcao] = useState("")

  const {
    valor: plano,
    atualizar: atualizarPlano,
    statusTexto: statusPlano,
  } = usePersistenciaMochila("mochila/plano", esquemaPlanoEstudoMochila, PLANO_ESTUDO_INICIAL)

  function handleEnviarParaTreino(ex: ExercicioMochila) {
    setTreinoPreset({
      bpm: ex.bpmSugerido,
      compasso: ex.compassoSugerido,
      origem: ex.title,
      seq: Date.now(),
    })
    setAvisoAcao(`Metrônomo ajustado para ${ex.bpmSugerido} BPM (${ex.title}).`)
    setAbaAtiva("Treino")
  }

  function handleAdicionarAoPlano(ex: ExercicioMochila) {
    const label = `${ex.title} · ${ex.time} (${ex.bpmSugerido} BPM)`
    atualizarPlano((old) => ({
      itens: [...old.itens, { id: Date.now(), name: label, done: false }],
    }))
    setAvisoAcao(`"${ex.title}" adicionado ao Plano de estudo.`)
  }

  return (
    <main
      ref={focoRef}
      className="mochila-shell"
      aria-label="Mochila"
      tabIndex={-1}
    >
      <header className="mochila-header">
        <div className="mochila-header-inner">
          <div className="mochila-brand">
            <div
              className="mochila-brand-icon"
              aria-hidden
            >
              <Icon
                name="folder"
                size={22}
              />
            </div>
            <div>
              <strong>Mochila</strong>
              <span>Estudo musical</span>
            </div>
          </div>
          <div className="mochila-header-actions">
            <button
              type="button"
              className="mochila-btn"
              aria-label="Voltar à clareira"
              onClick={onClose}
            >
              ← Voltar à clareira
            </button>
            <ContaEquipe estado={estadoConta} />
          </div>
        </div>
      </header>

      <div className="mochila-container">
        <section className="mochila-hero">
          <div className="mochila-hero-copy">
            <span className="mochila-hero-kicker">◆ &nbsp; Clareira de estudo</span>
            <h1>Mochila</h1>
            <p>Monte seu plano de estudo e organize seus material de estudo.</p>
          </div>
          <div className="mochila-hero-art">
            <ForestArt />
          </div>
        </section>

        <Abas
          id="mochila-abas"
          nome="Ferramentas da Mochila"
          classe="mochila-abas"
          ativa={abaAtiva}
          mudar={(aba) => {
            setAvisoAcao("")
            setAbaAtiva(aba)
          }}
          itens={ABAS_MOCHILA}
        />

        {avisoAcao && (
          <p
            role="status"
            className="mochila-aviso-banner"
          >
            {avisoAcao}
          </p>
        )}

        <section
          role="tabpanel"
          aria-label={abaAtiva}
        >
          {abaAtiva === "Conta" && <ContaEstudo />}
          {abaAtiva === "Prática diária" && <ContaEstudo modo="pratica" />}
          {abaAtiva === "Histórico" && <ContaEstudo modo="historico" />}
          {abaAtiva === "Treino" && <TreinoTab preset={treinoPreset} />}
          {abaAtiva === "Anotação" && <AnotacaoTab />}
          {abaAtiva === "Livro de teoria" && <TeoriaTab />}
          {abaAtiva === "Exercícios" && (
            <ExerciciosTab
              onEnviarParaTreino={handleEnviarParaTreino}
              onEnviarBpm={(bpm, titulo) => {
                setTreinoPreset({ bpm, origem: titulo, seq: Date.now() })
                setAvisoAcao(`Metrônomo ajustado para ${bpm} BPM (${titulo}).`)
                setAbaAtiva("Treino")
              }}
              onAdicionarAoPlano={handleAdicionarAoPlano}
            />
          )}
          {abaAtiva === "Plano de estudo" && (
            <PlanoEstudoTab
              plano={plano}
              atualizarPlano={atualizarPlano}
              statusTexto={statusPlano}
            />
          )}
        </section>
      </div>
    </main>
  )
}

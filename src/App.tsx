import {
  Component,
  type ReactNode,
  Suspense,
  lazy,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { Moon, Sun } from "lucide-react"

import BotoesFlutuantes, { type BotaoFlutuanteItem } from "./compartilhado/BotoesFlutuantes"
import CamadaFerramentasGlobais from "./compartilhado/CamadaFerramentasGlobais"
import RedimensionamentoGlobal from "./compartilhado/RedimensionamentoGlobal"
import { Tema } from "./compartilhado/tema"
import { useFerramentasGlobais } from "./compartilhado/useFerramentasGlobais"
import Home from "./paginas/Home/Home"

type Modulo = "home" | "tutor" | "mochila" | "partitura"
type TemaType = "urbano" | "bambu"
const Tutor = lazy(() => import("./modulos/tutor/Tutor"))
const Mochila = lazy(() => import("./modulos/mochila/Mochila"))
const PartituraPage = lazy(() => import("./modulos/Partitura/PartituraPage"))

class LimiteDeModulo extends Component<
  { voltar: () => void; children: ReactNode },
  { falhou: boolean }
> {
  state = { falhou: false }
  static getDerivedStateFromError() {
    return { falhou: true }
  }
  render() {
    if (this.state.falhou)
      return (
        <main>
          <p role="alert">Falha ao carregar o módulo.</p>
          <button
            type="button"
            onClick={this.props.voltar}
          >
            Voltar à Home
          </button>
        </main>
      )
    return this.props.children
  }
}

export default function App() {
  const [cliente] = useState(() => new QueryClient())
  useEffect(() => () => cliente.clear(), [cliente])
  const [modulo, setModulo] = useState<Modulo>(() =>
    window.location.pathname.startsWith("/maestro/exercicios") ? "mochila" : "home",
  )
  const [tema, setTema] = useState<TemaType>(() => "urbano")

  const anterior = useRef<Modulo>("home")
  const voltar = () => setModulo("home")
  useLayoutEffect(() => {
    if (modulo === "home" && anterior.current !== "home")
      document.getElementById(`abrir-${anterior.current}`)?.focus()
    anterior.current = modulo
  }, [modulo])
  const metronomoAberto = useFerramentasGlobais((s) => s.metronomo.aberto)
  const afinadorAberto = useFerramentasGlobais((s) => s.afinador.aberto)
  const partituraAberto = useFerramentasGlobais((s) => s.partitura.aberto)
  const alternarMetronomo = useFerramentasGlobais((s) => s.alternarMetronomo)
  const alternarAfinador = useFerramentasGlobais((s) => s.alternarAfinador)
  const alternarPartitura = useFerramentasGlobais((s) => s.alternarPartitura)

  const botoesFlutuantes: BotaoFlutuanteItem[] = [
    {
      id: "tema",
      rotulo: tema === "bambu" ? "Bambu" : "Urbano",
      icone: tema === "bambu" ? <Sun size={15} /> : <Moon size={15} />,
      titulo: `Ativar tema ${tema === "bambu" ? "urbano" : "bambu"}`,
      onClick: () => setTema(tema === "bambu" ? "urbano" : "bambu"),
    },
    {
      id: "partitura",
      rotulo: "Partitura",
      icone: "notes",
      ativo: partituraAberto,
      indicador: partituraAberto,
      titulo: "Abrir ou fechar modal de partitura",
      onClick: alternarPartitura,
    },
    {
      id: "metronomo",
      rotulo: "Metrônomo",
      icone: "rhythm",
      ativo: metronomoAberto,
      indicador: metronomoAberto,
      titulo: "Abrir ou fechar modal de metrônomo",
      onClick: () => alternarMetronomo(),
    },
    {
      id: "afinador",
      rotulo: "Afinador",
      icone: "tuner",
      ativo: afinadorAberto,
      indicador: afinadorAberto,
      titulo: "Abrir ou fechar modal de afinador",
      onClick: () => alternarAfinador(),
    },
  ]

  return (
    <QueryClientProvider client={cliente}>
      <Tema nome={tema}>
        <BotoesFlutuantes
          botoes={botoesFlutuantes}
          chavePersistencia="panda:botoes-flutuantes"
        />
        <CamadaFerramentasGlobais />
        <RedimensionamentoGlobal />
        {/* <ConfiguracaoApi /> */}
        {modulo === "home" ? (
          <Home openModule={setModulo} />
        ) : (
          <LimiteDeModulo
            key={modulo}
            voltar={voltar}
          >
            <Suspense
              fallback={
                <main>
                  <p role="status">Carregando módulo…</p>
                  <button
                    type="button"
                    onClick={voltar}
                  >
                    Voltar à Home
                  </button>
                </main>
              }
            >
              {modulo === "tutor" ? (
                <Tutor onClose={voltar} />
              ) : modulo === "mochila" ? (
                <Mochila onClose={voltar} />
              ) : (
                <PartituraPage onClose={voltar} />
              )}
            </Suspense>
          </LimiteDeModulo>
        )}
      </Tema>
    </QueryClientProvider>
  )
}

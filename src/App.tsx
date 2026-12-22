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

import RedimensionamentoGlobal from "./compartilhado/RedimensionamentoGlobal"
import { Tema } from "./compartilhado/tema"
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
  return (
    <QueryClientProvider client={cliente}>
      <Tema nome={tema}>
        <button
          type="button"
          className="alternar-tema"
          aria-label={`Ativar tema ${tema === "bambu" ? "urbano" : "bambu"}`}
          onClick={() => setTema(tema === "bambu" ? "urbano" : "bambu")}
        >
          Tema: {tema === "bambu" ? "Bambu" : "Urbano"}
        </button>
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

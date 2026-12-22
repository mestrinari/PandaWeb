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

import ConfiguracaoApi from "./compartilhado/ConfiguracaoApi"
import RedimensionamentoGlobal from "./compartilhado/RedimensionamentoGlobal"
import { Tema } from "./compartilhado/tema"
import Home from "./paginas/inicio/Home"

type Modulo = "home" | "pet" | "tutor" | "kubb" | "mochila" | "partitura"
const Pet = lazy(() => import("./modulos/pet/Pet"))
const Tutor = lazy(() => import("./modulos/tutor/Tutor"))
const KubbLab = lazy(() => import("./modulos/kubb/KubbLab"))
const Mochila = lazy(() => import("./modulos/mochila/Mochila"))
const PartituraPage = lazy(() => import("./modulos/OSMD/PartituraPage"))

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
  const anterior = useRef<Modulo>("home")
  const voltar = () => setModulo("home")
  useLayoutEffect(() => {
    if (modulo === "home" && anterior.current !== "home")
      document.getElementById(`abrir-${anterior.current}`)?.focus()
    anterior.current = modulo
  }, [modulo])
  return (
    <QueryClientProvider client={cliente}>
      <Tema nome={modulo === "pet" ? "urbano" : "bambu"}>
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
              {modulo === "pet" ? (
                <Pet onClose={voltar} />
              ) : modulo === "tutor" ? (
                <Tutor onClose={voltar} />
              ) : modulo === "kubb" ? (
                <KubbLab onClose={voltar} />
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

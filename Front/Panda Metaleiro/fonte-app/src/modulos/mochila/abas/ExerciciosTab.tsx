import PainelMochila from "../PainelMochila"
import { firebaseConfigurado } from "../anotacoes/firebase"
import ExerciciosConta from "../exercicios/ExerciciosConta"
import ExerciciosLocaisLegados, {
  type ExerciciosTabProps as PropsLegadas,
} from "./ExerciciosLocaisLegados"

export interface ExerciciosTabProps extends PropsLegadas {
  onEnviarBpm?: (bpm: number, titulo: string) => void
}
export default function ExerciciosTab(props: ExerciciosTabProps) {
  if (!firebaseConfigurado) return <ExerciciosLocaisLegados {...props} />
  return (
    <PainelMochila
      title="Exercícios"
      detail="Fichas oficiais e pessoais da sua conta."
      icon="lab"
    >
      <ExerciciosConta onEnviarBpm={props.onEnviarBpm} />
    </PainelMochila>
  )
}

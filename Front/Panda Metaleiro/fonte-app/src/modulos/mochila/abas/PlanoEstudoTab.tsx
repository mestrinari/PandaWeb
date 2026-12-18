import PainelMochila from "../PainelMochila"
import { firebaseConfigurado } from "../anotacoes/firebase"
import PlanosConta from "../planos/PlanosConta"
import PlanoLocalLegado, { type PlanoEstudoTabProps } from "./PlanoLocalLegado"

export type { PlanoEstudoTabProps } from "./PlanoLocalLegado"
export default function PlanoEstudoTab(props: PlanoEstudoTabProps) {
  if (!firebaseConfigurado) return <PlanoLocalLegado {...props} />
  return (
    <PainelMochila
      title="Plano de estudo"
      detail="Defina atividades e regras semanais dos seus planos."
      icon="list"
    >
      <PlanosConta />
    </PainelMochila>
  )
}

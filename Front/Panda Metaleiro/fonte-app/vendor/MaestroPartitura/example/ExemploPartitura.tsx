"use client"

import { Partitura } from "maestro-partitura"

interface Props {
  musicXml: string | null
}

/** Exemplo: remova este wrapper se não precisar de configurações adicionais. */
export default function ExemploPartitura({ musicXml }: Props) {
  return (
    <Partitura
      source={musicXml}
      zoom={1}
      showTitle
      backend="svg"
      onError={(error) => console.error("Falha na partitura:", error)}
    />
  )
}

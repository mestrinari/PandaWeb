import { useMemo, useState } from "react"

import { BotaoTutor as B, CampoTutor as F, Icon as G } from "../../../compartilhado/ui"
import { Section, Waveform } from "../Paineis"

export default function XmlTab() {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<score-partwise version="4.0">\n  <work><work-title>Riff da Clareira</work-title></work>\n  <part-list>\n    <score-part id="P1"><part-name>Violão</part-name></score-part>\n  </part-list>\n  <part id="P1">\n    <measure number="1">\n      <attributes><divisions>4</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>\n      <note><pitch><step>G</step><octave>3</octave></pitch><duration>2</duration><type>eighth</type></note>\n    </measure>\n  </part>\n</score-partwise>`
  return (
    <div className="tab-stack">
      <div className="rhythm-toolbar">
        <B primary>Gerar da tabela</B>
        <B>Validar XML</B>
        <B icon="save">Exportar XML editado</B>
        <span />
        <div className="validation-pill">XML válido · MusicXML 4.0</div>
      </div>
      <Section
        title="Editor MusicXML"
        note="Pode mexer. O Panda guardou uma cópia."
      >
        <div className="code-shell">
          <div className="line-numbers">
            {Array.from({ length: 15 }).map((_, i) => (
              <span key={i}>{i + 1}</span>
            ))}
          </div>
          <textarea
            defaultValue={xml}
            spellCheck={false}
          />
        </div>
      </Section>
    </div>
  )
}

# Planejamento — Motor de Execução de Áudio para o OSMD

## 1. Premissa arquitetural

No pacote `maestro-partitura` (`vendor/MaestroPartitura/src/Partitura.tsx`), o `OpenSheetMusicDisplay` é inicializado com `disableCursor: true` e fica encapsulado sem expor a instância interna do motor. Por isso, o motor de execução de áudio é construído de forma **independente e orientada diretamente ao MusicXML/MXL**:

- Funciona com qualquer fonte aceita pelo `ScoreView` (XML bruto, URL, `File`/`Blob`, `Document` ou XML gerado pelo Maestro).
- Não exige alterar ou recompilar `maestro-partitura-1.0.0.tgz`.
- **Decisões adotadas**:
  - **Síntese**: **WebAudio puro** (zero peso extra no bundle, latência mínima e controle total de envelope/clock).
  - **Sincronização visual**: **Nível 1** (barra de compassos interativa + destaque das notas/compassos no `<svg>` dentro de `[data-partitura-renderer]`, sem alterar o `.tgz`).

---

## 2. Arquitetura em 4 camadas (`src/modulos/OSMD/audio/`)

```text
FontePartitura (XML / URL / File / Document)
        ↓
[1] parserMusicXml.ts        → TimelinePartitura (compassos, partes, eventos em batidas, MIDI, velocity)
        ↓
[2] afinacao.ts              → MIDI + referenciaHz (420–460 Hz) → Hz exato (compatível com Maestro)
        ↓
[3] MotorAudioPartitura.ts   → Scheduler lookahead (WebAudio) + 3 timbres + Metrônomo + Loop A→B + Seek
        ↓
[4] useAudioPartitura.ts     → Estado React (play/pause/stop, BPM, volume, compasso atual, mute por parte)
    + ControlesAudioPartitura.tsx
    + sincronizadorSvg.ts    → Destaque visual no SVG do OSMD
```

---

## 3. Etapas de Implementação

| Etapa                                            | Escopo                                                                                                                                                                                         | Entregáveis                                                                           | Verificação                                                     |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| **Etapa 1 — Parser MusicXML**                    | Leitura de XML/URL/Blob/Document → `TimelinePartitura` (`divisions`, `chord`, `rest`, `backup`/`forward`, `tie`, `transpose`, `dynamics`, `tempo`, `repeat`)                                   | `audio/tipos.ts`, `audio/parserMusicXml.ts`, `audio/afinacao.ts`                      | `testes/osmd-audio-parser.test.ts` + `tsc`                      |
| **Etapa 2 — Motor WebAudio**                     | Scheduler lookahead (`120 ms` janela / `25 ms` tick), 3 timbres (`piano`, `violao`, `senoide`), `play`/`pause`/`stop`/`seek`, BPM/velocidade, volume, mute por parte, metrônomo e pré-contagem | `audio/MotorAudioPartitura.ts`, `audio/useAudioPartitura.ts`                          | `testes/osmd-audio-motor.test.ts` + `tsc`                       |
| **Etapa 3 — Barra de Transporte na `ScoreView`** | Integrar controles de áudio em `ScoreView.tsx` e `PartituraPage.tsx`, barra de compassos clicável e indicadores em tempo real                                                                  | `audio/ControlesAudioPartitura.tsx`, `ScoreView.tsx`, `PartituraPage.tsx`, `osmd.css` | `testes/osmd-maestro-partitura.test.tsx` + `tsc` + `vite build` |
| **Etapa 4 — Sincronização Visual & `.mxl`**      | Highlight no SVG do OSMD acompanhando compasso/nota ativa + suporte a arquivos `.mxl` comprimidos                                                                                              | `audio/sincronizadorSvg.ts`, suporte `.mxl` no parser                                 | Teste de integração + validação visual                          |

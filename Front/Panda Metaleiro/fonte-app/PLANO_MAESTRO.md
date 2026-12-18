# Planejamento de Integração — Maestro API (65 operações)

Contrato de referência: [`Integracao_Frontend_Maestro.md`](../Integracao_Frontend_Maestro.md)  
Especificação OpenAPI atualizada: [`v1.json`](./v1.json) (**67 rotas**: 65 Maestro `/api/v1/*` + 2 legadas `/api/harmonia/v1/*`)  
Artefatos Kubb gerados: `src/api/kubb/` (**68 clients**, **132 schemas Zod**, **68 hooks React Query**), além de Ky, Valibot, Faker, MSW e MCP.

---

## Regras críticas do contrato Maestro

1. **ID `0` é válido**: nunca validar seleção com `if (!notaId)` — sempre comparar com `null`/`undefined`.
2. **`id` (escrita) ≠ `midi` (altura)**: `C4` e `B#3` têm MIDI `60`, mas `id`, `cifra` e `oitava` escrita diferentes (inclusive `id > 127`). Preservar sempre o `id` selecionado e nunca converter `E#` em `F` ou substituir o servidor por `Math.round(midiReal)`.
3. **Strings exatas e encoding**:
   - `cifra` (`N03 /notas/por-cifra`): `"C#"`, `"Db"`, `"B##"`.
   - `nome` (`N04 /notas/por-nome`): `"DO"`, `"DO#"` (maiúsculo, sem acento).
   - `acidente` (`N01`): aceita apenas `natural`, `sustenido`, `bemol`, `duplo-sustenido`, `duplo-bemol`; string vazia retorna `400` (omitir a chave quando sem filtro).
   - Usar `URLSearchParams` / `encodeURIComponent` (`#` → `%23`), sem dupla codificação.
4. **Afinação (`referenciaHz`)**: padrão `440`, intervalo inclusivo `420–460`. Deve compor as chaves de cache (`queryKey`) e atualizar painéis de Hz mantendo o `id` selecionado. Guardar `hz` com precisão total e arredondar apenas na exibição. (`E13`/`E14` usam `440` fixo.)
5. **HTTP `200` não garante sucesso musical pleno**:
   - `I10`/`I14`: podem retornar `estado: "naoCatalogado"` ou `"grafiaNaoSuportada"` com `intervalo: null`.
   - `E13`/`E14`: `pertenceNaEscrita` pode ser `null` (limitação de grafia ≠ `false`).
   - `N19`/`I15` (lotes até 128 itens): tratam falhas individuais por item dentro de HTTP `200`.
6. **HTTP `422` (`RESULTADO_NAO_REPRESENTAVEL`)**: exibido em `I11`, `E11`, `E12` (faixa excedida ou acidente triplo), sem escala parcial — mostrar `mensagem` e `detalhes.ordem`.
7. **Escalas descendentes (`E11`/`E12`)**: a tônica selecionada é a primeira nota; executar o array na ordem recebida (`ordem` ≠ `ordemEstrutura`, que é `null` no fechamento).
8. **Rede e áudio**: validar números com `Number.isFinite`, usar `AbortController` descartando `AbortError`, fechar `AudioContext` anterior ao iniciar novo som e oferecer controles de iniciar/parar/duração/volume.

---

## Etapas de Execução

### Etapa 1 — Fundação do Cliente Maestro, Bootstrap (`T03`) e Chunking

- **Arquivos:**
  - `src/api/maestro/erros.ts`: `MaestroError` (`status`, `codigo`, `detalhes`, `correlacaoId`) e diferenciação de `400`, `404`, `422`, `500`, `AbortError` e erro de rede/proxy sem JSON.
  - `src/api/maestro/cliente.ts`: wrapper sobre `createFetch` do Kubb com `baseURL` configurável (padrão `https://localhost:7174`, persistida em `localStorage`), sanitização de query (`URLSearchParams`, preservando `0`/`false`, omitindo `null`/`undefined` e bloqueando `acidente=""`), checagem `Number.isFinite` e `AbortController` por chave.
  - `src/api/maestro/audio.ts`: reprodutor WebAudio usando exclusivamente `nota.hz` do servidor, fechando o `AudioContext` anterior e com controles de iniciar/parar/duração/volume.
  - `src/api/maestro/useMaestroSessao.ts`: carrega `T03 /api/v1/teoria-musical/inicializacao` uma vez por sessão via React Query, gerencia `referenciaHz` global (`420–460`) na `queryKey` e oferece teste de conexão via `T01 /api/v1/teoria-musical/resumo`.
  - `vite.config.ts`: ajustar `maxSize: 400_000` em `kubb-gerados-base` / `kubb-gerados-extras` e isolar o motor OSMD para manter o build sem avisos `> 500 kB`.
- **Verificação:** `testes/maestro-etapa1.test.ts`, `tsc --noEmit` e `vite build`.

### Etapa 2 — Mochila: Livro de Teoria conectado ao Maestro (`N03`/`N04`, `T04`, `E01–E12`)

- **Arquivos:** evoluir `src/modulos/mochila/abas/TeoriaTab.tsx` (mantendo fallback simulado/offline).
- **Entregas:**
  - Corrigir `N04` → `N03 /notas/por-cifra` (para `"C#"`, `"Db"`) e formato `"DO#"` em `N04`.
  - Barra de configuração Maestro (URL + teste de conexão + `referenciaHz` `420–460`).
  - Teclado interativo (`T04 /teoria-musical/teclado`) com faixa MIDI `0–127`, toggle `incluirEnarmonias` e seleção por `id` de grafia (`C4` vs `B#3`).
  - Gerador de Escalas (`E01`/`E03`/`E08`/`E11`/`E12`) separado por `escalaId` e `formaId`, direção ascendente/descendente, `incluirFechamento`, `ordem` vs `ordemEstrutura`, fórmula (`E08`), tratamento de `422` e reprodução via `nota.hz`.
- **Verificação:** `testes/maestro-etapa2.test.tsx`, `tsc --noEmit` e `vite build`.

### Etapa 3 — Mochila: Intervalos (`I01–I15`) + Pertencimento e Comparação (`E13–E16`)

- **Arquivos:** subpainéis em `src/modulos/mochila/abas/maestro/`.
- **Entregas:**
  - Aplicar (`I11`) e Comparar (`I10`) intervalos preservando grafia, tratando `2d` e os 3 estados (`catalogado`, `naoCatalogado`, `grafiaNaoSuportada`).
  - Transformações (`I12` Inversão, `I13` Redução, `I14` Expansão) e Lote (`I15`, até 128 pares) com status individual.
  - Pertencimento e Posição (`E13`/`E14`, referência fixa `440 Hz`) diferenciando `pertenceNaEscrita === null` de `false`.
  - Comparação de Escalas (`E16`) nos modos `estrutural` e `classesSonoras`.
- **Verificação:** `testes/maestro-etapa3.test.tsx`, `tsc --noEmit` e `vite build`.

### Etapa 4 — Partitura dinâmica com OSMD (`src/modulos/OSMD/`)

- **Arquivos:** `src/modulos/OSMD/maestroParaMusicXml.ts` + integração com `MaestroPartitura` (ver estudo dedicado para escolha entre pacote `.tgz` em `vendor/` vs fontes mínimos).
- **Entregas:**
  - Conversor puro de `NotaDto`, `EscalaMaterializadaDto` (`E11`/`E12`) e `IntervaloAplicacaoDto`/`IntervaloComparacaoDto` (`I10`/`I11`) para MusicXML 4.0 válido preservando `<step>`, `<alter>` (`-2..+2`), `<accidental>` e `<octave>` exatos.
  - Wrapper `ScoreView` com controles de zoom, backend (`svg`/`canvas`), `compact`, `pageFormat`, upload/download `.musicxml`/`.mxl` e painel recolhível na Mochila.
- **Verificação:** `testes/osmd-maestro.test.ts`, `tsc --noEmit` e `vite build`.

### Etapa 5 — Afinador conectado ao Maestro (`N15`, `N10`, `N12`)

- **Arquivos:** `src/componentes/afinador/Afinador.tsx` e `src/modulos/mochila/abas/AfinadorMochila.tsx`.
- **Entregas:**
  - Toggle entre modo offline (autocorrelação local) e modo precisão Maestro (`N15 /notas/por-frequencia`) com `hz` positivo/finito, `referenciaHz` (`420–460`), throttle (~250 ms) e `AbortController`.
  - Exibição de `midiReal`, `notaPrincipal`, `enarmonias`, `desvioHz`, `desvioCents`, vizinhas (`N12`) e outras grafias (`N10`).
- **Verificação:** `testes/afinador-maestro.test.tsx` e `tsc --noEmit`.

### Etapa 6 — Kubb Lab e Playground Final com todas as 67 rotas

- **Arquivos:** `src/modulos/kubb/catalogo-kubb.ts`, `src/modulos/kubb/inventario-kubb.ts`, `src/modulos/kubb/PlaygroundFinal.tsx`.
- **Entregas:**
  - Atualizar catálogo e inventário das 21 rotas antigas para as **67 rotas** atuais (Catálogos, Escalas, Intervalos, Notas, Teoria Musical e Harmonia), com payloads prontos para os 3 POSTs do Maestro (`N19`, `I15`, `E16`) e filtro por domínio no Playground Final.
- **Verificação:** `testes/kubb-*.test.tsx`, `tsc --noEmit` e `vite build` sem avisos `> 500 kB`.

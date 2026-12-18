# Planejamento em Etapas — Kubb (`v1.json`)

Plano de adoção, configuração e validação das **12 bibliotecas Kubb** instaladas em `fonte-app`, utilizando o contrato OpenAPI `3.1.1` em `fonte-app/v1.json` (**21 paths** e **27 schemas**).

> **Status geral:** **Todas as 4 etapas (12/12 bibliotecas Kubb)** estão configuradas, aplicadas e validadas (**463 arquivos gerados** nos 5 alvos: `src/api/kubb/`, `src/api/kubb-ky/`, `src/api/kubb-validonce/`, `public/redoc-api.html` e `src/api/kubb-mcp/`).

---

## Inventário do Contrato (`v1.json`)

- **Especificação:** OpenAPI `3.1.1`
- **Paths reconhecidos (21):**
  - Harmonia (2): `/api/harmonia/v1/status`, `/api/harmonia/v1/analises`
  - Notas musicais (19): `/api/v1/notas`, `/api/v1/notas/{id}`, `/api/v1/notas/por-cifra`, `/api/v1/notas/por-nome`, `/api/v1/notas/midi/{midi}`, `/api/v1/notas/midi/{midi}/principal`, `/api/v1/notas/oitava/{oitava}`, `/api/v1/notas/principais`, `/api/v1/notas/enarmonicas`, `/api/v1/notas/{id}/enarmonias`, `/api/v1/notas/{id}/outras-oitavas`, `/api/v1/notas/{id}/vizinhas`, `/api/v1/notas/{id}/frequencia`, `/api/v1/notas/{id}/deslocamento`, `/api/v1/notas/por-frequencia`, `/api/v1/notas/classes-sonoras`, `/api/v1/notas/oitavas`, `/api/v1/notas/comparar`, `/api/v1/notas/lote`
- **Schemas reconhecidos (27):** `ApiErroDto`, `ClasseSonoraDto`, `DeslocamentoCromaticoDto`, `ErroMotor`, `FrequenciaDto`, `IFormFile`, `ItemLoteNotaDto`, `JsonElement`, `NotaComparacaoDto`, `NotaDto`, `NotaPorFrequenciaDto`, `NotasPorMidiDto`, `NotasVizinhasDto`, `NotaTranscrita`, `ProblemDetails`, `ProntidaoMotor`, `RequisicaoLoteNotasDto`, `RespostaListaNotasDto`, `RespostaLoteNotasDto`, `RespostaNotaDto`, `ResultadoAnalise`, `ResultadoMotor`, `ResultadoTranscricao`, `ResumoReferenciaHarmonica`, `SegmentoAcorde`, `StatusHarmonia`, `VizinhaAlturaDto`.

### Achado técnico: ASP.NET Core OpenAPI `3.1.1` + Faker

O backend `.NET` emite propriedades inteiras/numéricas como `type: ["integer", "string"]` com `pattern: "^-?(?:0|[1-9]\\d*)$"`. Por isso, o `@kubb/plugin-faker` gera `faker.helpers.fromRegExp(/^-?(?:0|[1-9][0-9]*)$/)`, que pode produzir strings inválidas para o Zod v4 em algumas chamadas aleatórias. Ao fornecer overrides numéricos explícitos (ex.: `{ versao: 1 }`, `{ midi: 60 }`), os mocks passam de forma determinística na validação Zod.

---

## Matriz das 12 Bibliotecas e Peer Dependencies

| Etapa | Pacote                     | Versão instalada | Peer dependency principal                                 | Status       |
| :---- | :------------------------- | :--------------- | :-------------------------------------------------------- | :----------- |
| 1     | `kubb`                     | `5.41.7`         | Core CLI / orquestrador                                   | **Aplicada** |
| 1     | `@kubb/plugin-ts`          | `6.0.14`         | —                                                         | **Aplicada** |
| 1     | `@kubb/plugin-zod`         | `5.14.2`         | `zod` (`4.6.7` instalado)                                 | **Aplicada** |
| 1     | `@kubb/plugin-faker`       | `5.6.15`         | `@faker-js/faker` (`10.6.0` instalado)                    | **Aplicada** |
| 1     | `@kubb/plugin-fetch`       | `6.10.0`         | —                                                         | **Aplicada** |
| 2     | `@kubb/plugin-react-query` | `5.14.12`        | `@tanstack/react-query@^5.82.0` (`5.108.7` ok)            | **Aplicada** |
| 2     | `@kubb/plugin-msw`         | `6.4.6`          | `msw@^3.0.0` (`3.0.11` instalado)                         | **Aplicada** |
| 3     | `@kubb/plugin-ky`          | `0.9.0`          | `ky@^2.0.0` (`2.3.0` instalado)                           | **Aplicada** |
| 3     | `@kubb/plugin-valibot`     | `0.4.15`         | `valibot@^1.2.0` (`1.6.0` instalado)                      | **Aplicada** |
| 3     | `kubb-plugin-validonce`    | `0.7.1`          | `validonce@0.7.0`, `zod@4.6.7` (ok)                       | **Aplicada** |
| 4     | `@kubb/plugin-redoc`       | `5.2.21`         | —                                                         | **Aplicada** |
| 4     | `@kubb/plugin-mcp`         | `5.9.13`         | `@modelcontextprotocol/server@^2.0.0` (`2.6.0` instalado) | **Aplicada** |

---

## Etapa 1 — Essenciais + Zod + Faker + Fetch _(Aplicada)_

- **Objetivo:** Gerar tipagem TypeScript, schemas Zod v4 com inferência, fábricas Faker determinísticas (`seed: [42]`) e clients `fetch` validados em `src/api/kubb/`.
- **Artefatos gerados (161 arquivos):**
  - `src/api/kubb/types/` (28 arquivos)
  - `src/api/kubb/zod/` (49 arquivos)
  - `src/api/kubb/mocks/` (49 arquivos)
  - `src/api/kubb/clients/` (22 arquivos)
  - `src/api/kubb/.kubb/` (12 arquivos) e `src/api/kubb/index.ts` (1 barrel)
- **Critérios de aceite:**
  - [x] `npm run kubb:generate` executa sem erros a partir de `v1.json`.
  - [x] `tsc --noEmit` sem erros incluindo `kubb.config.ts` e `src/api/kubb/`.
  - [x] Tela **Laboratório Kubb** (`#abrir-kubb` na `Home`) permite inspecionar tipos, gerar mocks Faker, validar com Zod v4 e simular/executar chamadas `createFetch`.
  - [x] Testes unitários e build Vite passando.

---

## Etapa 2 — React Query + MSW _(Aplicada)_

- **Objetivo:** Gerar hooks `useQuery` / `useMutation` com `@kubb/plugin-react-query` e handlers HTTP simulados com `@kubb/plugin-msw` para testar fluxos completos sem depender do backend local ligado.
- **Artefatos gerados e configurados:**
  - `msw@^3.0.0` (`3.0.11`) instalado em `devDependencies` e `public/mockServiceWorker.js` inicializado.
  - `src/api/kubb/hooks/` (22 arquivos de hooks, `queryOptions` e `queryKeys`).
  - `src/api/kubb/msw/` (23 arquivos com 21 handlers HTTP, `createHandlers` e `handlers`).
  - `src/modulos/kubb/msw-browser.ts` para ativação opcional do Service Worker no navegador.
- **Critérios de aceite:**
  - [x] Hooks gerados funcionam com o `QueryClientProvider` já existente em `App.tsx`.
  - [x] Worker/server MSW intercepta `/api/harmonia/v1/status` e `/api/v1/notas` usando os mocks do Faker da Etapa 1.
  - [x] Playground da Etapa 2 adicionado ao Laboratório Kubb.

---

## Etapa 3 — Ky + Valibot + Validonce _(Aplicada)_

- **Objetivo:** Comparar transporte HTTP alternativo (`@kubb/plugin-ky`), validação ultraleve (`@kubb/plugin-valibot`) e regras cross-field `x-validonce` (`kubb-plugin-validonce`).
- **Arquitetura multi-target em `kubb.config.ts`:**
  - **Alvo 1 (`v1.json` → `src/api/kubb/`):** 208 arquivos (Etapas 1–2).
  - **Alvo 2 (`v1.json` → `src/api/kubb-ky/`):** 112 arquivos com `pluginTs`, `pluginValibot` e `pluginKy` (`validator: "valibot"`), evitando colisão com `.kubb/client.ts` do `plugin-fetch`.
  - **Alvo 3 (`v1.validonce-demo.json` → `src/api/kubb-validonce/`):** 5 arquivos com `pluginZod` e `pluginValidonce` (`validonce.gen.ts`). _Achado:_ `v1.json` do backend ainda não declara extensões `x-validonce`, o que faz o `pluginValidonce` falhar se apontado para `v1.json`; por isso o alvo 3 usa `v1.validonce-demo.json` com a regra `inicio <= fim` em `NotaTranscrita`.
- **Critérios de aceite:**
  - [x] `ky@2.3.0`, `valibot@1.6.0` e `validonce@0.7.0` instalados.
  - [x] Comparativo `Ky + Valibot` vs `Fetch + Zod` e validação `Valibot vs Zod` no Playground Etapa 3.
  - [x] Validação cross-field (`validonce.gen.ts`) aprovando `inicio <= fim` e rejeitando `inicio > fim`.
  - [x] `tsc --noEmit`, testes Vitest e build Vite passando.

---

## Etapa 4 — Redoc + MCP _(Aplicada)_

- **Objetivo:** Gerar documentação HTML estática da API com `@kubb/plugin-redoc` e expor ferramentas MCP a partir do `v1.json` com `@kubb/plugin-mcp`.
- **Artefatos gerados:**
  - **Alvo 4 (`public/redoc-api.html`):** página Redoc standalone servida em `/redoc-api.html` (gerada com `clean: false` para preservar `public/mockServiceWorker.js`).
  - **Alvo 5 (`src/api/kubb-mcp/`):** 137 arquivos com `pluginTs`, `pluginZod`, `pluginFetch` e `pluginMcp` (21 handlers MCP, `server.ts`, `start.ts` e `.mcp.json`).
- **Critérios de aceite:**
  - [x] `@modelcontextprotocol/server@2.6.0` instalado em `devDependencies`.
  - [x] Documentação Redoc gerada em `public/redoc-api.html` (e copiada para `dist/redoc-api.html` no build) e integrada ao Playground Etapa 4.
  - [x] Handler MCP testado e validado com contrato `CallToolResult` no Playground Etapa 4 e em `testes/kubb-etapa4.test.tsx`.

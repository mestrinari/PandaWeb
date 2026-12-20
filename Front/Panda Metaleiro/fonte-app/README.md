# Panda Metaleiro · Guia do projeto

Contexto consolidado para continuidade: [CONTEXTO_PROJETO.md](CONTEXTO_PROJETO.md),
[memória técnica](documentacao/MEMORIA_TECNICA.md) e
[limpeza dos temporários da assistência](documentacao/CACHE_DA_ASSISTENCIA.md).
Esses documentos distinguem o estado recente dos registros históricos abaixo.

Inicialização local: use **Panda Local** na Área de Trabalho ou **http://localhost:8787/**.
Gateway musical e PandaApi restrita iniciam ao entrar no Windows. Consulte
[inicialização automática, limites e login Google](INICIAR_PANDA.md).

Aplicação React autônoma em português. O lançador abre Pet AI e Tutor de Violão sob demanda. Captura, onda, afinação e transporte de estudo funcionam localmente. A transcrição real está disponível na variante que roda com o serviço local.

A aba Anotações integra a PandaApi com login Google, autosave, rascunhos offline e PDF. Consulte [configuração, validação e limites](ANOTACOES.md). A etapa 3 está concluída; a suíte geral mantém falhas anteriores documentadas no guia.

A aba Exercícios também integra a PandaApi: fichas oficiais/pessoais, materiais seguros, cópia, edição e PDF. Consulte [o guia da etapa 4](EXERCICIOS.md).

A aba Plano de estudo integra definições de planos, atividades e regras semanais, com prévia de calendário sem criar sessões. Consulte [o guia da etapa 5](PLANOS.md). A etapa 6 acrescenta execuções, checklist, medições e histórico: [guia de uso e validação](SESSOES.md). Dez critérios da etapa 6 aprovados. A etapa 7 entrega fila durável, rascunhos, cache segregado e retomada offline: [guia de sincronização](SINCRONIZACAO.md). Oito critérios aprovados; etapa 8 não iniciada. A suíte geral atual mantém três falhas preexistentes na Mochila; detalhes no guia de sincronização.

## Reprodução

Ambiente verificado com Node 22.24.0 e pnpm 10.34.3.

```sh
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
pnpm run build
pnpm run preview
```

Para editar com atualização automática, execute `pnpm dev`. Para replicar a base da publicação do Sites, execute `pnpm run build --base /app/` e sirva `dist` sob `/app/`.

## Arquitetura

| Área                                 | Responsabilidade                                                                                      |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| `src/App.tsx` e `src/paginas/inicio` | Seleção de módulo, carregamento sob demanda, catálogo e foco de retorno                               |
| `src/modulos/pet`                    | Abas, workspace, Campo Vivo, diagnóstico, captura simulada e diálogos                                 |
| `src/modulos/tutor`                  | Navegação do Tutor, nove abas, renderização da onda ilustrativa e diálogos                            |
| `src/compartilhado`                  | Temas urbano e bambu do Styled Components, UI comum, ícones Lucide e diálogo nativo com Framer Motion |

Os estilos de layout ficam próximos do módulo. Os tokens, estilos globais e elementos visuais genéricos ficam no tema e na UI compartilhada. As oito abas opcionais do Tutor são carregadas quando solicitadas. O Campo Vivo conserva edição em memória ao alternar abas no Pet. A persistência versionada faz parte do plano da Etapa 2.

## Matriz e instrumentação

Os scripts de QA são opcionais e usam drivers independentes do bundle. Instale `playwright-core` e `selenium-webdriver` em uma pasta de ferramentas e passe seu `node_modules` em `NODE_PATH`. Use os caminhos absolutos de Chrome ou Chrome Headless Shell, Edge e Firefox em `PANDA_CHROME`, `PANDA_EDGE` e `PANDA_FIREFOX`, respectivamente.

- Sirva o build com `pnpm preview --host 127.0.0.1 --port 45361` e execute `geckodriver --port 45401`. Rode `node qa/matriz.cjs` ou passe nomes de navegadores, por exemplo `node qa/matriz.cjs Chrome Firefox`. Os JSON e capturas vão para `evidencias/`.
- Para medir commits React, use uma cópia descartável da fonte. Em `src/main.tsx` da cópia, troque a origem de `createRoot` por `react-dom/profiling`. Envolva `<App />` em um `Profiler` importado de React e acumule objetos `{ duracaoMs: actualDuration, fase: phase, instanteMs: commitTime }` em `window.amostrasReact` no callback. Gere o build instrumentado e sirva-o na porta 45362. Com o build normal ainda na porta 45361 e `geckodriver --port 45402`, rode `node qa/perfil.cjs`. A coleta de PSS usa `/proc` no Linux. Configurações de URL podem ser substituídas com `PANDA_PREVIEW_URL`, `PANDA_PROFILE_URL` e `PANDA_GECKO_URL`.
- Para HMR, use uma cópia descartável com `pnpm dev --host 127.0.0.1 --port 45360` e GeckoDriver na porta 45402. Rode `node qa/perfil.cjs --hmr` nessa cópia. O script modifica temporariamente o TSX e o CSS e os restaura no final.

No ambiente da entrega, Chrome Headless Shell e Firefox passaram em 6 cenários. O Edge Linux abortou na inicialização com bloqueio de socket. O cenário 4K foi emulado com 2560 × 1440 CSS px e DPR 1,5. Consulte o relatório para métricas, as limitações da comparação e a evidência bruta.

## Etapa 2 · Formulários e persistência

O Campo Vivo usa um formulário React Hook Form por modo. A função de consolidação preserva as quebras internas e deriva tanto a prévia quanto a confirmação simulada. Campos vazios podem ser gravados como rascunho. A confirmação exige os campos obrigatórios de Tarefa. Chamado tem estrutura fixa e Texto aceita linhas adicionais. O limite é de 12 campos por rascunho e 4.000 caracteres por campo.

As configurações do Pet guardam parâmetros editáveis. A chave da API Fish fica fora do esquema e do armazenamento. A sessão do Tutor guarda o nome e o painel de Ritmo permite salvar, renomear, importar e exportar ajustes. O formato de intercâmbio do ajuste é JSON com `versao: 1` e `ajuste`, limitado a 16 KiB na importação. Os controles de Ritmo validam duração da amostra de 102 s, início antes do fim, BPM de 30 a 300 e velocidade de 25 a 150%. Histórico registra salvamentos, renomeações e remoções de ajustes, além de renomeações da sessão do Tutor. O usuário pode limpar esse histórico.

### Registro local

| Chave em `registros`                                  | Conteúdo                                       |
| ----------------------------------------------------- | ---------------------------------------------- |
| `campo/{Chamado,Tarefa,Texto}/{principal,copia-UUID}` | Rascunho de cada modo                          |
| `pet/config`, `pet/config/copia-UUID`                 | Preferências e parâmetros do Pet e suas cópias |
| `tutor/sessao`                                        | Nome da sessão corrente                        |
| `tutor/preset/{id}`                                   | Ajuste de estudo                               |

O banco IndexedDB `panda-metaleiro` usa esquema v2. Cada registro contém chave, versão, revisão, carimbo de tempo, indicador de remoção e payload validado. Uma remoção grava somente a marca revisada e um payload nulo para impedir que uma aba desatualizada recrie o registro. O versionamento do banco migra envelopes v1 na transação de atualização. Se um envelope conhecido falhar na validação, a atualização é abortada e a base anterior permanece acessível.

Rascunhos usam debounce de 450 ms e podem ser gravados explicitamente. A navegação interna aguarda a gravação pendente. Interromper o processo antes da transação pode perder a última janela de edição. O Campo Vivo permite recarregar um registro em conflito ou criar uma cópia. Com IndexedDB indisponível, a sessão retém as edições do Campo Vivo em memória e indica o erro. Configurações e ajustes preservam os valores no formulário enquanto o usuário resolve uma falha. Dados ficam restritos à origem e ao perfil do navegador.

### Reprodução e reversão

A suíte usa jsdom, Testing Library, repositório em memória e fake-indexeddb. Para rodar a matriz completa com caso de recarga e duas abas, configure os drivers da seção Matriz, defina `PANDA_ETAPA=2` e rode `node qa/matriz.cjs`. O relatório de entrega registra os cenários executados.

Para voltar temporariamente à Etapa 1, implante o build dessa versão. Ele ignora o IndexedDB criado pela Etapa 2. Preserve o banco para reinstalar a Etapa 2 depois. Para restaurar uma aplicação que exija um banco anterior a v2, preserve o banco atual e use uma origem ou banco separado para a versão legada. A abertura de um banco existente pelo IndexedDB não admite downgrade de número de versão.

## Etapa 3 · Áudio local

Na aba Transcrever do Pet, use **Abrir áudio** ou **Gravar áudio**. O take preparado exibe formato, canais, taxa e duração. Clique na onda ou ajuste **Posição do áudio** para buscar, use **Reproduzir/Pausar** e **Descartar take** para liberar o buffer. Ao mudar de aba no Pet, a sessão pausa e mantém o último take concluído. Uma importação ou gravação em andamento é cancelada nessa troca. Fechar o módulo descarta o take e fecha o contexto.

No Tutor, os controles do cabeçalho importam ou gravam o take local e exibem o mesmo transporte. O **Afinador ao vivo** usa uma corda por vez, tem seleção automática ou manual das seis cordas padrão e referência A4 de 415 a 466 Hz. Sair da aba do afinador encerra a análise. Se o gravador estiver usando a mesma entrada, ele mantém sua própria concessão até concluir ou cancelar. A entrada de microfone não é encaminhada à saída.

### Formatos e limites

- 64 MiB de mídia, 360 s (6 minutos), até 2 canais e orçamento máximo estimado de 192 MiB para PCM em produção. No modo local/dev/gateway: 4 GiB, 14.400 s (4 horas) e 8 GiB para PCM. O gateway musical anuncia até 4 GiB e 172.800 s (48 horas); prevalece sempre o menor limite entre cliente, servidor e formato. Esses tetos não representam uma garantia de memória disponível no navegador. WAV PCM inteiro de 8, 16, 24 ou 32 bits, faixa de 8 a 192 kHz sujeita a orçamento e decodificação. MP3, OGG e WebM dependem de contêiner, duração finita consultável, codec e decodificador do navegador.
- O motor inspeciona bytes de assinatura sem depender de extensão. Valida duração, canais e memória nas informações disponíveis antes do decode e confere o PCM resultante. Um arquivo comprimido importado sem duração consultável precisa ser remuxado com metadados ou convertido em WAV. Uma gravação própria usa o prazo da sessão e confere a duração decodificada.
- A gravação negocia WebM ou OGG via MediaRecorder. O contêiner e codec efetivos dependem do navegador. Um erro mantém o take anterior, quando existente. Uma gravação longa é encerrada pelo prazo e a margem curta de padding do encoder é aparada.
- Somente ativos estáticos da aplicação são carregados da rede nesse fluxo. Os takes e sua forma de onda ficam em memória. A transcrição, o TTS, o RAG e as análises de ferramentas externas continuam demonstrativos.

### Verificação

Execute instalação congelada, typecheck, testes e build. Os testes de áudio cobrem assinatura, mídia corrompida, limites, relógio, seek, operações atrasadas, pitch e silêncio, tratamento de permissão e ciclo de vida por adaptadores falsos.

Para os testes em navegador, gere as amostras sintéticas com Python e FFmpeg:

```sh
python qa/gerar-fixtures-audio.py /tmp/panda-fixtures
PANDA_FIXTURES_AUDIO=/tmp/panda-fixtures node qa/audio.cjs
PANDA_ETAPA=2 node qa/matriz.cjs
node qa/perfil.cjs
node qa/pitch.mjs
```

Use as variáveis dos drivers da seção Matriz e sirva o build conforme a URL configurada. O teste de Chrome usa um WAV local de Mi grave como entrada sintética. O Firefox pode fornecer a própria fonte sintética. Para testar a saída e a compatibilidade do afinador em um host Linux sem dispositivos físicos, configure dois sinks nulos isolados no PulseAudio, envie o WAV de Mi grave a um deles e use seu monitor como fonte. Mantenha a saída padrão no outro sink e defina `PANDA_FIREFOX_MONITOR=1` para exercitar esse dispositivo em vez da fonte embutida. A negação de permissão nos testes de navegador é injetada para reproduzir o erro de forma determinística. A evidência registra quais codecs, navegadores, resoluções e dispositivos de fato foram testados.

Para reverter, publique o build da Etapa 2. Os registros IndexedDB v2 permanecem compatíveis. Os takes da Etapa 3 não têm uma cópia persistida no banco.

## Etapa 4 · Transporte de estudo

No Tutor, importe um take e abra **Ritmo** ou **Estrutura**. O painel mantém a seleção entre as duas abas. Arraste ou redimensione a região na forma de onda, edite os frames pelos campos numéricos ou marque os limites na posição corrente. Use **Aplicar ajuste ao take** para confirmar. O intervalo é inclusivo no início e exclusivo no fim, medido no PCM decodificado. Zoom e arraste provisório ficam no painel. A posição em execução vem do relógio Web Audio.

O metrônomo usa um oscilador Tone.js agendado no mesmo contexto do take. Em 6/8, o BPM representa dois pulsos por compasso, com acento no primeiro. Em 3/4 e 4/4, os pulsos correspondem à semínima. O BPM efetivo acompanha a velocidade. A contagem precede a primeira execução e um seek retoma a grade a partir da origem da região. Ao mudar o ajuste durante a reprodução, o take anterior segue durante a preparação e a troca é agendada no mesmo relógio. Nas emendas, o modo padrão mantém o limite de frames sem crossfade. Materiais com transientes podem produzir cliques no corte.

O modo de taxa variável usa a faixa de 25 a 150%. Pitch lock usa 75 a 125%. Para velocidade diferente de 100%, WSOLA roda em Worker com alinhamento comum aos canais, região de 80 ms a 30 s e orçamento estimado de 64 MiB. Há uma preparação em cache por sessão. Mudar take, parar ou fechar termina a preparação vigente. Caso o Worker falhe, o modo de taxa variável fica disponível.

Ajustes da Etapa 2 e 3 em segundos continuam legíveis. Salvar em Ritmo grava a região confirmada com os parâmetros e a referência ao take. Exportação v2 inclui esses dados e mantém importação v1. A assinatura baseada nos picos auxilia a conferência e a aplicação é explícita, inclusive ao escolher outro take. O histórico, a concorrência e as revisões continuam no mesmo IndexedDB. Para reverter, publique o build da Etapa 3 e exporte ajustes v2 antes de editá-los na versão anterior para preservar seus campos adicionais.

### Testes e medições

Rode instalação congelada, typecheck, Vitest e build. Para os testes de navegador, gere os fixtures de áudio da Etapa 3. Os scripts `qa/estudo-offline.cjs` e `qa/estudo-interface.cjs` usam os drivers e variáveis descritos acima. O primeiro usa `PANDA_ESTUDO_QA_URL` apontando para `/qa/estudo-offline.html` no Vite local. O segundo usa `PANDA_PREVIEW_URL` na raiz da aplicação. O Firefox precisa de saída de áudio para as verificações em tempo real. Um sink virtual local serve para os ensaios automatizados.

A renderização offline registra as fronteiras em 100 voltas, eventos de clique em frames, alteração de altura pela taxa, preservação de altura em três velocidades e alinhamento estéreo. As medições não incluem latência física do dispositivo. O relatório publicado contém a matriz executada, a validação de ciclo de vida, o perfil de memória e os limites que ficaram pendentes.

## Etapa 5 · Transcrição local com faster-whisper

### Executar

O executável Python usa um modelo multilíngue CTranslate2 no disco e CPU com quantização INT8. O servidor local entrega o build React e a API na mesma origem em `127.0.0.1`. O ZIP inclui o build local e a amostra sintética. Para editar ou reconstruir, em `fonte-app` use Node ≥22.12 e pnpm 10.34.3.

```sh
pnpm install --frozen-lockfile
pnpm build:transcricao
python -m venv .venv
```

Ative o ambiente virtual com `source .venv/bin/activate` no Linux, macOS ou WSL, ou `.venv\Scripts\Activate.ps1` no PowerShell. Instale as dependências em Python 3.12. Depois baixe, a partir de uma conexão autorizada, o modelo de cerca de 75 MiB. Para uso offline, faça o download na preparação e copie a pasta para a máquina alvo.

```sh
python -m pip install -r servico-transcricao/requirements.txt
hf download Systran/faster-whisper-tiny config.json model.bin tokenizer.json vocabulary.txt --revision d90ca5fe260221311c53c58e660288d3deb8d356 --local-dir modelos/tiny
python servico-transcricao/servidor.py --modelo modelos/tiny --dist dist --porta 8787 --threads 4
```

Abra o endereço local impresso. Na edição com o build pré-compilado, indique a pasta `build-local` do ZIP no argumento `--dist`. Entre em **Pet AI → Transcrever**, importe ou grave, clique em **Verificar conexão**, **Preparar envio** e **Confirmar e enviar áudio**. Os metadados mostrados representam o pacote normalizado, e a tela preserva o texto em edição até você aplicar e, se houver texto, confirmar a substituição. O modelo está configurado para português.

`pnpm build` mantém o app estático sem integração de transcrição ativa. Use essa variante para o Site até haver uma API remota autorizada e testada. Para desfazer a integração local, encerre o servidor e publique o build estático. Os presets e rascunhos já persistidos em IndexedDB continuam na origem em que foram gravados. O endereço local e o Site têm armazenamentos distintos.

### Contrato v1 e privacidade

| Operação                                    | Contrato                                                                                                                                                                                                                   |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/transcricao/v1/capacidade`        | Nome do serviço, MIME, teto de bytes e segundos, cancelamento e intervalo de consulta. Emite cookie de sessão HttpOnly e SameSite Strict.                                                                                  |
| `POST /api/transcricao/v1/jobs`             | Corpo WAV PCM mono, 16 kHz, 16 bits, chave UUID v4 no cabeçalho `Idempotency-Key`. Aceita até 180 s e 5.760.044 bytes. O cliente aplica o menor limite local ou anunciado. Retorna HTTP 202 e o job.                       |
| `GET /api/transcricao/v1/tentativas/{uuid}` | Recupera o job relacionado à chave de idempotência na mesma sessão. O reenvio da mesma chave e PCM devolve o job existente. Mídia diferente na mesma chave retorna 409.                                                    |
| `GET /api/transcricao/v1/jobs/{uuid}`       | Estado, revisão monotônica, carimbo UTC e resultado com segmentos, quando disponível. Tempos de fila e processamento são devolvidos separadamente. Progresso numérico é opcional e o motor local informa o estado textual. |
| `DELETE /api/transcricao/v1/jobs/{uuid}`    | Cancela imediatamente na fila. Em execução solicita a parada cooperativa no próximo ponto em que o motor devolver controle. Se o resultado já foi concluído, o estado terminal prevalece.                                  |

O WAV é gerado a partir do take apenas após confirmação. O cliente envia o PCM sem nome do arquivo nem identificador local do take. O servidor usa memória transitória para áudio e resultados, aceita até três tarefas pendentes ou em execução, processa uma por vez, e remove metadados e resultado 15 minutos após o estado terminal. Um job tem janela de 300 s até expirar. O motor pode demorar a liberar a CPU quando está dentro de uma chamada nativa. O contrato não promete interrupção instantânea. Reiniciar o processo descarta toda a fila e resultados. O serviço tem bind loopback e valida Host, Origin e sessão. O destino mostrado é a própria máquina.

O cliente usa Zod na fronteira HTTP e TanStack Query para o status em memória, com backoff limitado e `Retry-After`. A troca de take ou aba interrompe a consulta local. Para pedidos cujo retorno não chegou, consulte a chave da tentativa em vez de reenviar o áudio automaticamente. Os controles distinguem interromper a requisição no navegador, pausar a consulta e cancelar no servidor. Ao fechar o Pet, o cache e o rascunho em memória são descartados. A confirmação original nunca autoriza o envio de um take posterior.

A saída de diagnóstico não registra PCM, texto, IDs de jobs nem credenciais. A interface aceita respostas sem intervalos para motores que devolvem lista vazia. A prova de integração usa WAV sintético em português. O contrato TypeScript/Zod é a fonte do cliente atual. A geração via Kubb fica condicionada à disponibilização de OpenAPI pela API externa autorizada.

### Testes e QA

```sh
pnpm typecheck
pnpm test
python -m unittest discover -s servico-transcricao -v
python qa/transcricao-real.py CAMINHO_DA_AMOSTRA.wav --porta 8787 --saida smoke-real.json
```

Para a matriz real, forneça os drivers descritos em “Matriz e instrumentação”, `PANDA_FIXTURE_TRANSCRICAO` com o WAV sintético e `PANDA_PREVIEW_URL` com o endereço do servidor local. Execute `node qa/transcricao-interface.cjs`. O script confirma que nenhum POST parte antes do consentimento, verifica o resultado real, controla as dimensões e reporta a rede sem guardar conteúdo transcrito. As suítes de regressão de áudio e navegação continuam nas seções anteriores.

Integração de estudo (etapa 9): consulte [contratos, telas, PDF e validação](INTEGRACAO_ESTUDO.md). A etapa 10 permanece pendente.

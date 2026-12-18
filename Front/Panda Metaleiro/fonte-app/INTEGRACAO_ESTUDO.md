# Integração do front — etapa 9

Entrega local em 18/12/2026, escopo da seção 12 da especificação. A etapa 10 permanece pendente.

## Telas e navegação

A Mochila reúne Conta (perfil), Anotação, Exercícios, Plano de estudo, Prática diária e Histórico, além do Treino com áudio local e Livro de teoria. Conta e as novas telas de execução reutilizam o login Google e o contexto Firebase já configurado. As telas legadas locais continuam disponíveis quando o ambiente não tem Firebase configurado.

Prática diária consulta calendário/histórico; somente o botão explícito de abrir checklist materializa uma ocorrência. Navegar, renderizar novamente ou consultar previsões não cria sessão. Histórico lê snapshots de execução, com conclusão/reabertura e medição autorizadas já existentes; não transforma edição de plano em edição de uma prática anterior.

Edição do nome usa U01, U02 e U03 atual: Idempotency-Key + If-Match, confirmação com recursoPublicId null e GET autoritativo. Usa o hook Kubb de leitura e mutation React Query com retry automático desativado. A fila durável preserva o comando congelado; uma confirmação perdida não gera outra intenção. Logout limpa consultas em memória e suspende operações; rascunhos e fila continuam segregados por projeto/ambiente/UID.

## Contrato e geração

`estudo.openapi.json` contém as 59 operações UE extraídas do OpenAPI exportado e validado pela API, conservando schemas e referências publicados. `origem-openapi.json` registra o SHA-256 da fonte e do recorte. Não foram alterados os clientes teóricos nem os alvos do laboratório Kubb.

No front aprovado:

```powershell
node qa/preparar-contrato-estudo.cjs "D:/Laboratorio/02-Desenvolvimento/Backend/PandaApi/Validacao/Entrega/openapi.json"
npm run kubb:estudo
node node_modules/kubb/bin/kubb.js generate --config kubb.estudo.config.ts --check --no-lockfile
```

A configuração gera TypeScript, Fetch, React Query, Zod e MSW em `src/api/estudo-gerado`. Não editar arquivos gerados. `rotasGeradas.ts` é gerado junto do recorte e conecta os adaptadores existentes aos clients Fetch. Nenhum host, token ou credencial de serviço real está embutido no alvo.

`httpGerado.ts` resolve método/rota/path/query pelo inventário e passa pelo client gerado. Conserva a resposta HTTP original para os adaptadores e não acrescenta retry. Nessa ponte dinâmica, `validate:false` evita mudar a interpretação dos contratos existentes: os adaptadores mantêm seus validadores de domínio, enquanto perfil usa o client/hook com Zod gerado. Os schemas gerados também são verificados nos testes de contrato e rotina. Não se declara que todo corpo dinâmico é validado no cliente; a validação autoritativa continua na API.

Os avisos Kubb sobre formatos numéricos ASP.NET sem mapeamento específico (por exemplo int16/uint8) indicam fallback para o tipo base. Tipos/schemas refletem os números ou strings numéricas admitidos pelo OpenAPI; fixtures críticas usam valores numéricos explícitos da carga. Não houve atualização de dependências.

## Dados de servidor e estado local

Query keys usam `[estudo,projeto,ambiente,uid,dominio,rotaComFiltros]`; o hook de perfil acrescenta um sufixo para distinguir seu valor tipado da cópia HTTP serializada. Consultas de catálogo têm staleTime de uma hora e invalidação explícita disponível; dados privados têm staleTime zero. Logout/troca de conta cancelam e removem consultas. Verificações após token/rede impedem incorporar respostas da conta anterior.

Mutações invalidam o domínio afetado e seus derivados: planos/calendário/histórico, ou sessões/calendário/planos, conforme o caso; exercícios invalidam suas listas/detalhes e seleções de planos. Anotações invalidam seu próprio domínio. A base teórica não é invalidada por concluir uma atividade. O GET autoritativo continua obrigatório após confirmação.

IndexedDB guarda fila, recibos, cache offline e rascunhos; React Query cuida do cache de servidor em memória. Preferências e metrônomo mantêm o estado local existente. Nenhum stream de áudio ou pulso é gravado na API. Enviar BPM pela ficha aplica o valor no metrônomo local; as medidas são persistidas na sessão mediante intenção explícita.

## PDF

Anotação e exercício preservam os exportadores existentes, usando leitura autorizada e texto seguro. O PDF de exercício identifica MusicXML incluído como texto, preservando a instrução e o original quando a apresentação não é renderizada no documento.

Plano ganha Exportar plano PDF com definição recuperada de P02, atividades, duração conhecida e quantidade sem duração. Execução ganha Exportar execução PDF com S05, progresso, metas do snapshot e medidas realizadas. Exportação de checklist provisório não confirmado é desabilitada. Textos são elementos React, sem HTML arbitrário. O navegador abre a impressão/salvar PDF; não há endpoint de upload, registro SQL, publicação ou compartilhamento automático.

## Validação e reprodução

`node qa/validar-integracao.cjs` verifica tipos, geração sem diferenças, 13 testes novos, regressões direcionadas/build, Chrome integrado e suíte geral com comparação nominal do baseline. O baseline de três falhas anteriores da Mochila é explicitamente aceito para comparação; qualquer falha nova reprova a entrega. A suíte geral não é declarada totalmente verde.

MSW usa IDs/códigos musicais explícitos e versões opacas. A fixture integrada e sua autenticação são exclusivas de QA, pelo config `qa/vite-integracao.config.ts`; não integram as entradas de produção. Os testes cobrem 401/403/404/409/412, perfil, isolamento/invalidação, PDFs e rotina completa. Regressões anteriores cobrem atraso, resposta perdida após efeito, offline e troca de conta. O navegador executa a rotina pelos adaptadores reais, com backend MSW; não se apresenta essa execução como SQL real nem como popup Google humano.

A prova separada de Firebase/SQL real percorre a mesma rotina em cópia descartável, sob MaestroRuntime, com conta Firebase temporária removida ao final. Veja o relatório `PandaApi/Validacao/UsuarioEstudo/Resultado-Etapa-9.md` e o contrato `PandaApi/Documentacao/UsuarioEstudo/Integracao-Etapa-8.md`.

# Continuidade do Panda Metaleiro — front

Memória consolidada em **20/12/2026**, antes da limpeza dos temporários de assistência.
Registra o estado conhecido e suas provas; não contém tokens, senhas ou chaves.

## Estado e localização

- Aplicação: `D:\Laboratorio\02-Desenvolvimento\Web\Panda\Front\Panda Metaleiro\fonte-app`.
- Raiz Git: `D:\Laboratorio\02-Desenvolvimento\Web\Panda`.
- HEAD observado: `d61dc5f4f06cd03bafee5d171ec8f4417e0cc6e0` (`user`, 20/12/2026 05:55 -03).
- Back: `D:\Laboratorio\02-Desenvolvimento\Backend\PandaApi`.
- Site/gateway canônico: **http://localhost:8787/**.
- API .NET: **http://127.0.0.1:5080**.
- Backend publicado: `20261220-053807-af92d837`; DLL SHA-256
  `17eb7520db239f83bf239e8f613eadd4ced5fd214a33b82174b524a15fdb29ea`.

O atalho **Panda Local** e a tarefa `Panda-GatewayLocal` iniciam os serviços ao
logon do operador. Não se trata de um serviço SYSTEM anterior ao login. O gateway
roda como operador; a API .NET roda como MaestroRuntime, com SQL restrito e WSL próprio.
O supervisor recupera processos, sem encerrar um processo desconhecido que ocupe a porta.

## Onde continuar

| Assunto | Documento |
|---|---|
| Arquitetura, contratos e diagnóstico | [Memória técnica](documentacao/MEMORIA_TECNICA.md) |
| Temporários apagados e dados preservados | [Cache da assistência](documentacao/CACHE_DA_ASSISTENCIA.md) |
| Guia do projeto | [README](README.md) |
| Logon, limites e Google | [Inicialização do Panda](INICIAR_PANDA.md) |
| Conta e estudos | [Integração de estudo](INTEGRACAO_ESTUDO.md) |
| Anotações/offline/PDF | [Anotações](ANOTACOES.md) |
| Exercícios | [Exercícios](EXERCICIOS.md) |
| Planos e sessões | [Planos](PLANOS.md), [sessões](SESSOES.md) |
| Fila durável e isolamento | [Sincronização](SINCRONIZACAO.md) |
| Contexto do servidor | [Continuidade do back](D:/Laboratorio/02-Desenvolvimento/Backend/PandaApi/CONTEXTO_PROJETO.md) |

Alguns textos históricos do README/guias param em etapas anteriores. Não usar
esses títulos para afirmar que a entrega mais recente do backend não existe.
Os testes recentes de backend estão no relatório de harmonia, descrito abaixo.

## Fluxos que não podem ser confundidos

| Controle/área | Destino |
|---|---|
| Conta, anotações e estudos pessoais | `/api/v1/*`, na API .NET, com Firebase/Bearer |
| Analisar harmonia | `/api/musica/v1/takes` e `/jobs`, no gateway local |
| Enviar para API, na harmonia | `/api/harmonia/v1/analises`, na API .NET |
| Testar conexão de harmonia | Status correspondente à API de harmonia configurada |
| Nova integração Maestro IA | Sete operações `/api/maestro/*`, na API .NET |

As sete operações novas já estão implementadas, mas o lote 6 não criou uma tela
nova para elas nem substituiu os dois fluxos de harmonia existentes. A documentação
do contrato novo fica em
`PandaApi/Documentacao/Modulos/MaestroIA/Integracao-Frontend.md`, no back.

Uma URL da API salva explicitamente pelo usuário tem precedência sobre os padrões
de build correspondentes. O fallback de alguns clientes de desenvolvimento ainda
usa `https://localhost:7174`; no Panda local, conferir a configuração para 5080.
As rotas da API .NET não são automaticamente um proxy do gateway 8787.

## Última correção entregue

1. **Erro 503 em Enviar para API:** a harmonia antiga apontava para a distribuição
   Ubuntu do operador. O backend agora configura `PandaMaestroRuntime`, usuário
   Linux `maestro` e caminhos explícitos. A API continua na conta restrita.
2. **Serviço musical local indisponível:** a pasta temporária de uploads do gateway
   tinha desaparecido com o processo aberto. O supervisor passou a usar
   `%LOCALAPPDATA%\Panda\Execucao\TemporariosGateway`; o gateway também recria a
   pasta de uploads antes de um novo envio.

Arquivos alterados no front para essa correção: `servico-local/Iniciar-Panda.ps1`,
`servidor.py` e `test_servidor_local.py`. Não houve mudança em telas, rotas,
contratos, limites musicais ou modelos. Após reiniciar o gateway, recarregar a
página e enviar novamente evita tokens de upload da instância anterior.

Os arquivos originais de áudio não foram alterados. Os dados ativos de uploads,
stems e jobs não são cache descartável da assistência.

## Limites atuais

| Camada | Tamanho/duração |
|---|---|
| Navegador, build gateway | 4 GiB / 14.400 s (4 horas) |
| Gateway musical | 4 GiB / 172.800 s (48 horas) |
| Navegador, modo comum | 64 MiB / 360 s |
| Harmonia antiga da API | WAV de até 128 MiB |
| Nova API Maestro IA | WAV até 1 GiB / 600 s, dois canais, 192 kHz |

O menor limite aplicável continua prevalecendo. Os seis stems usam `htdemucs_6s`.
Não aumentar um limite assumindo que todos os outros contratos mudam junto.

## Firebase, filas e pendência real

Projeto público: **Panda / panda-5854e**. Provedor: **Google**. O estudo pessoal
usa o ID token Firebase, Bearer nas chamadas e partição por projeto/ambiente/UID.
Logout e troca de usuário devem suspender a fila e isolar os rascunhos. Não apagar
IndexedDB, localStorage ou caches do navegador como limpeza da assistência.

O campo Bearer manual existe nos clientes genéricos; não deve ser usado para
simular a identidade da partição pessoal de estudos. O login Google normal não
exige copiar tokens para esse campo.

**Permanece pendente:** observar login Google real na Mochila, leitura do perfil
online, recarregamento e restauração da sessão. Os testes automáticos com Firebase
real e os testes unitários de Bearer passaram, mas não substituem essa observação.
Uma falha da ferramenta de navegador ao criar assets temporários impediu a última
tentativa de inspeção; isso não foi classificado como erro do aplicativo.

## Validações mais recentes

- Gateway: **15/15**, incluindo recuperação após remover sua pasta temporária.
- Front de harmonia/autenticação: **10/10**, em `harmonia-api.test.tsx` e
  `autenticacao-api.test.tsx`.
- Fluxo real Analisar harmonia: upload e job concluídos, tonalidade C maior,
  sequência e comparativo para WAV sintético de três segundos.
- Enviar para API: **HTTP 200**, Chordino/BTC/Basic Pitch concluídos e três notas
  no WAV de teste. Não representa análise da música completa do usuário.
- Download do vídeo `nkR0YHIu-n4` e seis stems de trecho de três segundos revalidados.
  Uma tentativa recebeu 403 na origem; a resolução seguinte concluiu.
- Backend: 13 projetos, 188 testes HTTP, Firebase real 134, teoria 4.819,
  CLI/fronteira Python 10 + 8. Contratos anteriores preservados.

Provas: `PandaApi/Validacao/UsuarioEstudo/Evidencias/Reestruturacao-Lote6/Harmonia503/Etapa11`.
Relatório: `PandaApi/Documentacao/Operacao/Correcao-Harmonia-503.md`.
Isso não é uma nova aprovação da suíte geral inteira do front; há registros
históricos de falhas anteriores nos guias, que precisam de rodada própria para
afirmar o estado atual.

## Reprodução básica

```powershell
npm run typecheck
npm run build:local
node node_modules/vitest/vitest.mjs run testes/harmonia-api.test.tsx testes/autenticacao-api.test.tsx
python -m unittest discover -s servico-local -p test_servidor_local.py
```

O build local serve `dist` pelo gateway. Não iniciar outro Vite/gateway em uma
porta ocupada; verificar antes o ambiente já aberto. Preservar as configurações
locais, dependências, venvs, modelos, credenciais e o índice Git do operador.

Para retomar em outro chat, indicar este arquivo e o contexto do back. Apagar
arquivos temporários não apaga o histórico interno de uma conversa.

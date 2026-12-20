# Memória técnica do front e dos serviços locais

Consolidação de 20/12/2026. O estado resumido e os links estão em
[CONTEXTO_PROJETO.md](../CONTEXTO_PROJETO.md).

## Estrutura relevante

| Caminho | Responsabilidade |
|---|---|
| `src/main.tsx`, `src/App.tsx` | Entrada React e composição |
| `src/paginas/inicio` | Página de seleção de módulos |
| `src/modulos/pet` | Voz, texto, transcrição e ferramentas do Pet |
| `src/modulos/tutor` | Áudio, abas de análise, harmonia, stems e integrações |
| `src/modulos/tutor/abas/HarmonyTab.tsx` | Os dois botões de harmonia e configuração da API |
| `src/api/harmonia` | Contrato e cliente da API antiga de harmonia |
| `src/api/musica` | Cliente e schemas do gateway musical |
| `src/api/maestro` | Cliente da API de teoria e configuração da origem |
| `src/api/autenticacao.ts` | Token dos clientes genéricos |
| `src/api/firebaseAuth.ts` | Configuração pública Firebase via ambiente |
| `src/audio` | Sessão, importação, exportação, processamento e persistência de áudio |
| `src/compartilhado` | UI, temas e componentes comuns |
| `testes`, `qa`, `evidencias` | Testes, automação e provas; não confundir com produção |
| `servico-local` | Gateway, supervisor, configuração de motores e testes Python |
| `servico-transcricao` | Serviço de transcrição |
| `anotacoes-offline`, `estudos-offline` | Entradas e suporte offline |
| `vendor` | Dependências locais; não é cache da assistência |
| `dist` | Build servido pelo gateway; não remover com o aplicativo em uso |

React 19/TypeScript/Vite, Tailwind v4 e componentes/tema compartilhados coexistem
na base. Aplicar os padrões dos arquivos existentes; esta memória não propõe uma
nova migração visual ou de componentes.

## Configuração do Panda local

`servico-local/inicializacao.local.json` contém PythonExe, BackendRoot, ApiAssembly
e ApiManifest. ApiAssembly vazio usa o manifesto estável da API. O caminho antigo
de uma DLL dentro de evidências não deve voltar como padrão de inicialização.

O supervisor em `Iniciar-Panda.ps1` usa mutex, verifica gateway e API e tenta
recuperá-los. `Instalar-Inicializacao.ps1` mantém tarefa ao logon e atalho. O processo
do gateway é do operador; o launcher do back cria a API como MaestroRuntime.
Não gravar a senha dessa conta na tarefa ou em arquivos do front.

Logs e estado operacional: `%LOCALAPPDATA%\Panda\Execucao`. O JSON
`gateway-8787.json` registra PID e pasta de temporários. O diretório
`TemporariosGateway` fica fora do TEMP geral, mas seus arquivos continuam sendo
dados transitórios do serviço; o processo em execução e os uploads atuais devem
ser preservados por uma limpeza de caches de desenvolvimento.

A origem canônica do site é localhost para compatibilidade com Firebase. A API
.NET fica em 127.0.0.1:5080 e permite CORS de localhost:8787. Configurações salvas
pelo usuário podem sobrepor padrões de build; confirmar a origem antes de atribuir
uma falha ao motor ou alterar o backend.

## Dois botões de harmonia

**Analisar harmonia** usa o gateway: obtém capacidade/cookie de sessão local,
envia WAV para `/api/musica/v1/takes`, cria job com `operacao=chords` e acompanha
até concluir. A tela envia `btc_vocabulary=auto` e `merge_consecutive_chords=true`
com as escolhas atuais do usuário. O resultado consolidado contém tonalidade,
sequência e comparativo. A autenticação desse gateway local não é o Bearer Firebase.

**Enviar para API** exporta WAV e chama `/api/harmonia/v1/analises` na origem
configurada. O backend chama o CLI MusicAudio e retorna os três motores. A opção
Testar conexão consulta a prontidão correspondente. A API .NET usa agora o WSL da
conta restrita, não o Ubuntu do operador.

Não redirecionar esses controles automaticamente para `/api/maestro/*` apenas
porque a API nova foi acrescentada. Isso mudaria o contrato e o comportamento da
tela. A nova integração tem jobs, autenticação e limites próprios.

## Maestro IA 2.0

O pacote administrado fica fora de fonte-app, em
`..\Tools\Maestro\Maestro_IA`, relativo à pasta `fonte-app`.
O caminho absoluto é
`D:\Laboratorio\02-Desenvolvimento\Web\Panda\Front\Panda Metaleiro\Tools\Maestro\Maestro_IA`.
O backend usa CLI/configuração 2.0 e resultado 1.0. Os caminhos Linux e pesos são
administrativos; não devem virar campos livres em formulários HTTP.

São sete operações na origem 5080: health, catalog, validate, criar análise,
consultar job, obter resultado e cancelar. Todas exigem ID token Firebase e usuário
ativo. Multipart possui `audio` e `options` opcional; deixar o navegador gerar
Content-Type/boundary. Polling de 1–2 s, tratar PartialSuccess e não reenviar um
upload indefinidamente após perder o 202. Consultar o guia detalhado do back.

No resultado, tempos são segundos e latência é milissegundo. Confianças de motores
diferentes não são diretamente comparáveis. `median_hz` pode ser null. Limites de
frames/notas usam null para todos e zero para lista vazia, com total/truncated.
Os resultados privados não devem entrar no cache global do service worker.

## Mochila, Google e persistência

O projeto Firebase é panda-5854e, provedor Google. Configuração pública do SDK é
diferente do JSON administrativo usado pelo backend. Não colocar credenciais de
serviço no front. Não imprimir tokens para comprovar o Bearer.

Os clientes pessoais precisam continuar vinculados ao UID Firebase e à partição
projeto/ambiente/UID. O token manual dos clientes genéricos não substitui essa
identidade. Um 401 permite renovação controlada; troca de usuário/logout deve
parar a fila e impedir replay na conta errada.

Rascunhos, fila offline, configurações, áudio e IndexedDB/localStorage pertencem
ao usuário. A limpeza documentada neste trabalho não os remove. Histórico de
guia menciona IndexedDB `panda-metaleiro` e migrações; conferir a implementação
atual antes de criar outra migração ou renomear chaves.

## Kubb e contratos gerados

Há configurações Kubb gerais e específicas de estudo. A comparação da entrega
gerou tipos, Zod e Fetch em diretórios temporários, sem sobrescrever o front: 503
arquivos anteriores idênticos, quatro índices de exportação atualizados e 48
arquivos novos. Normalizou-se somente a porta dos servers para comparar.

Essas saídas temporárias podem ter sido removidas. Isso não significa que o cliente
gerado publicado no repositório foi limpo. Para regerar, usar diretório de saída
novo e comparar antes de substituir arquivos; preservar o transporte autenticado
existente e os contratos v1. Não executar geração com clean em uma pasta de dados.

## Diagnóstico rápido

| Sintoma | Verificação principal |
|---|---|
| 503 em Enviar para API | `/api/harmonia/v1/status`, launcher do back, WSL da conta MaestroRuntime |
| 500 em upload do gateway | Pasta de uploads, permissões e temporários do processo atual |
| Take/job 404 após reiniciar | Referência temporária antiga; reenviar o áudio na instância atual |
| API correta mas UI ainda usa outra porta | URL salva, variáveis de build e origem em uso |
| Falha de login Google | Origem localhost autorizada, projeto Firebase e fluxo real, sem expor tokens |
| YouTube 403 | Resposta da origem/CDN; registrar e distinguir de falha do motor/local |
| VHDX ocupado | Verificar anexação externa; não formatar, excluir ou substituir a distribuição |

O VHDX do Ubuntu do operador já esteve anexado como disco virtual do Windows.
Sua desanexação foi autorizada pelo usuário e permitiu iniciar o WSL. Esse fato
não autoriza desanexar discos futuros em uso ou executar um shutdown global do WSL.

## Limites das provas

Os testes de harmonia reais usaram áudio sintético curto. O download do vídeo
informado foi completo, mas a revalidação recente de seis stems usou um trecho de
três segundos. Não apresentar isso como separação integral da música completa.
O teste visual Google continua pendente. Não houve reboot físico. Falhas antigas
da suíte geral do front não foram reclassificadas sem executar essa suíte inteira.

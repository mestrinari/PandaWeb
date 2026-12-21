# Validacao da publicacao — 20/12/2026

## Complemento: escolha de login na Home e retorno apos sair

O logout passa a usar o endpoint Access com returnTo fixo na raiz HTTPS do www.
Nao usa o path atual, querystring ou um destino externo; nao chama /auth/entrar
automaticamente. Preservados o encerramento Firebase/Access e os rascunhos locais.
A Home publica continua oferecendo Mochila/Partitura e a opcao Entrar na conta;
apenas a confirmacao da equipe libera os demais cards.

Validacao desta revisao: 289/289 testes de interface em 50 arquivos, 48/48 Worker,
TypeScript e build Cloudflare aprovados. Dois novos testes conferem a navegacao
real da funcao de logout com window simulado e a recusa de destinos da URL atual.
O teste de navegacao lazy real teve seu limite de espera ajustado localmente para
compilacao fria do grafo; sua primeira execucao excedeu a espera padrao de 1 s.
A suite completa passou com as verificacoes funcionais preservadas. Permanece o
aviso conhecido de chunk grande da partitura, sem erro de build.

Consulta HTTP externa sem cookies: Home e /auth/sessao ainda retornaram 302 para
o dominio da equipe Access. A protecao integral no painel ainda precisa ser
substituida pelos caminhos api, api/* e auth/entrar na mesma aplicacao. Retirar
as entradas sem path do www e do apex; manter a origem totalmente protegida.
Sem isso, retornar a Home apos logout continuara exigindo login antes do Worker.
PUBLICACAO.md contem os valores e o roteiro de aceite anonimo/conta/saida.

Nenhuma publicacao, mudanca no painel, commit, reinicio de servico ou acesso a
cookies/credenciais reais pela assistencia. O logout real da sessao do usuario
nao foi disparado; a homologacao desse percurso permanece manual no site publicado.

## Estado atual em 21/12/2026: navegacao opcional e Bearer

Esta secao substitui os requisitos de site inteiramente privado dos registros
historicos abaixo, conforme a orientacao mais recente do responsavel.

- Visitante abre Home, Mochila e Partitura sem conta. A Home consulta somente
  GET /auth/sessao e nao inicia Firebase nem chama o bootstrap antecipadamente.
- O Worker valida o JWT Access no servidor (header ou cookie), incluindo audiencia
  e lista exata da equipe. O endpoint publico retorna apenas autenticado/expiraEm.
  A presenca de Firebase persistido no navegador nao libera os modulos adicionais.
- Membro confirmado ve Pet, Tutor, Laboratorio Kubb e catalogo. As rotas de IA
  continuam bloqueadas no proxy e Pet informa IA DESATIVADA no perfil publicado.
- A primeira funcao protegida confirma Access e troca o custom token com Firebase.
  POST /api/v1/autenticacao/access nao envia Bearer anterior; a chamada de dados
  posterior envia Authorization: Bearer com o ID token Firebase, nunca o custom token.
  A credencial Service Auth permanece exclusiva da comunicacao Worker -> origem.
- Anonimo, falha de Firebase/configuracao ou troca de conta durante getIdToken nao
  resultam em envio silencioso de dados sem Bearer ou com credencial da conta antiga.
- Expiracao, retorno a aba, falha/reconexao e logout durante consulta sao cobertos;
  API e paginas continuam utilizaveis conforme suas permissoes e nao ha retry de escrita.

Validacao local automatizada concluida:

| Verificacao | Resultado |
|---|---|
| Interface e navegacao, incluindo 16 novos cenarios | 287/287 em 49 arquivos |
| Worker/Access/proxy e configuracao de build | 48/48 |
| Classificador do validador externo | 8/8 |
| TypeScript da aplicacao e do Worker | Aprovado |
| Build Cloudflare da pasta oficial, incluindo Worker e filtro de arquivos | Aprovado |

Permanece o aviso conhecido de chunk grande do componente de partitura. Os testes
de navegacao usam React/jsdom com SDK/rede simulados; nao constituem observacao de
login real em producao. A API de aplicacao e o banco nao precisaram de alteracoes.

O responsavel informou teste real da origem: sem credenciais 403 e com o novo par
200, aprovado=true (CREDENCIAL_ACEITA_ORIGEM_OK). Nao foram recebidos/reutilizados
secrets ou cookies para esse teste pela assistencia. Ainda confirmar esse mesmo par
nos secrets Production do Pages e homologar a Mochila pelo dominio publicado.

Pendente de acao manual: publicar o front/Worker revisado e restringir a aplicacao
Access do site aos paths api, api/* e auth/entrar, mantendo os dois e-mails. Deixar
/auth/sessao e a navegacao publicos; Cookie Path Attribute desativado e HttpOnly
habilitado. O PUBLICACAO.md detalha ordem e valores. Isso torna os assets publicos;
nao protege JavaScript por esconder cards. Manter a origem totalmente Service Auth.

Nenhum commit, push, deploy, alteracao do painel ou reinicio de servico pela
assistencia. Durante esta execucao o commit externo d8dc794 absorveu parte dos
fontes e testes em andamento e foi preservado; revisar tambem as alteracoes seguintes.
Nao se declara o novo comportamento implantado nem a homologacao externa concluida.
Consulta HTTP externa sem cookies ao fim desta validacao: www/, /auth/sessao e
/api/v1/notas retornaram 302 para restless-mud-d54b.cloudflareaccess.com.
Isso confirma que o Access ainda exige login antes de entregar a Home e a consulta
de sessao; ajustar os paths manualmente apos a publicacao revisada.

## Entrega local de 21/12/2026: botao Sair

Adicionado Sair no cabecalho da Home e da Mochila no ambiente de equipe. O botao
funciona sem depender de uma conta Firebase conectada ou da disponibilidade da API.
A saida suspende a sincronizacao, tenta encerrar Firebase e encaminha ao logout
do Access, inclusive em falha local no SDK. Rascunhos locais nao sao removidos.
O modo local preserva o logout Firebase existente e nao exibe o controle Access.

Doze novos testes cobrem os botoes nos dois cabecalhos, clique repetido, fallback,
Firebase nao configurado, falha de inicializacao/signOut e comportamento local.
Resultado: 271/271 testes de interface, 37/37 Worker, TypeScript e build aprovados.
Permanece apenas o aviso conhecido de chunk grande. Nenhum teste de logout real
foi executado na sessao de producao do usuario e nenhum servico foi reiniciado.
Isso nao conclui as pendencias de integracao externa registradas abaixo.

Nenhum commit, push ou deploy pela assistencia. Durante o trabalho, o commit
externo fb62c9c absorveu os fontes e testes de logout; foi preservado. Revisar o
deployment efetivo separadamente antes de considerar o botao ativo em producao.

## Revalidacao de 21/12/2026: nova origem e Mochila

Origem tecnica agora https://sai-fora-mane.pandametaleiro.com.br. API local aceita
o novo Host apos reinicio, conector esta conectado ao tunel escolhido e recebeu
a rota. Site exige Access e pages.dev retorna 404. A origem anonima retorna 403;
isso nao comprova Service Auth ou o fluxo positivo completo.

A configuracao efetiva recebida pelo conector ainda tem Team name vazio e AUD
ausente na rota e no nivel global. Protect with Access do conector nao confirmado.
O usuario informou erro/indisponibilidade na Mochila; status/codigo do POST de
bootstrap solicitado. Navegador automatizado indisponivel nesta sessao.

Corrigida a renovacao de token da sessao de anotacoes: apos reconexao Access com
o mesmo UID, usar auth.currentUser em vez do objeto User anterior. Quatro novos
testes cobrem renovacao, troca de conta e logout. Nao se atribui a indisponibilidade
atual a essa falha sem o resultado da chamada real.

Validacao atual: 259/259 testes de interface, 37/37 Worker, 18/18 backend SSO e
sete controles HTTP locais. TypeScript e build aprovados. Tres testes que esperavam
rotulos antigos da Home/Partitura foram alinhados ao produto atual, preservando
as verificacoes funcionais. A integracao externa permanece pendente de homologacao.

Nenhum commit ou deploy pela assistencia. O commit externo 55008aa absorveu parte
das alteracoes durante a execucao e foi preservado. Confirmar o deployment efetivo
antes de considerar a correcao ativa em producao.

## Atualizacao final: Access e sessao unica

Esta secao substitui o estado operacional e as contagens historicas abaixo.
O usuario confirmou login e navegacao no site apos publicar. A consulta HTTP sem
sessao confirmou 302 para o Access em ambos os dominios, na rota de exercicios e
na rota da API; pages.dev retornou 404. A assistencia nao possui sessao autenticada
do navegador e nao atesta o percurso positivo completo por observacao propria.

Foi implementado o bootstrap Access -> API local -> Firebase custom token. A
Mochila deixa de pedir outro popup Google no perfil de equipe; aguarda o servico
de estudos. O UID Firebase existente e preservado e chamadas com identidades
divergentes sao recusadas antes dos controllers. Sair encerra tambem o Access.
O novo front depende da API e da origem protegida operacionais.

| Verificacao atual | Resultado |
|---|---|
| TypeScript da aplicacao e do Worker | Aprovado |
| Testes da interface, incluindo sessao e entrada da conta | 255/255 |
| Testes Cloudflare, proxy e pre-condicoes do build | 37/37 |
| Build da aplicacao oficial e Worker protegido | Aprovado; aviso conhecido de chunk grande |
| Testes novos SSO da API, sem SQL ou Firebase real | 18/18 |
| Regressao da API de publicacao, banco exclusivo de teste | 20/20 |
| Build Release da API | 0 erros, 0 avisos |
| Artefato local da API | 73 arquivos aprovados; ZIP/SHA-256 locais |
| Banco original: dados, teoria e estrutura | Hashes iguais ao baseline conferido |
| Servico PandaApiEquipe / listener 5082 | Ainda ausentes |
| Origem tecnica externa | Indisponivel |
| SSO completo pelo site ate dados locais | Pendente da ativacao da origem e homologacao real |

O AUD informado foi aplicado somente a configuracao privada do instalador, fora
do Git. Preparar servico/banco isolado, Service Auth, os dois secrets da origem no
Pages e rota protegida do tunel. Depois homologar com ambos os integrantes,
autoria de dados antigos, troca de conta, expiracao, negativa de terceiro e reinicio.
A etapa 1 continua em homologacao e a etapa 2 nao foi iniciada.

O HEAD do front avancou externamente para 41c2455 durante o trabalho e absorveu
parte das alteracoes de SSO; foi preservado. A assistencia nao fez commit, push ou
deploy, nem instalou servicos ou alterou DNS/Access. Revisar tambem alteracoes ja
absorvidas por commits externos. Consultar [PUBLICACAO.md](PUBLICACAO.md).

## Registro historico anterior a esta atualizacao

## Resultado do repositorio

Os bloqueios de fontes ausentes, dependencias sem lockfile, entrada de build antiga
e configuracoes pessoais versionadas foram corrigidos. Nenhum commit, push, deploy,
instalacao de servico ou mudanca de DNS/Access foi executado pela assistencia.

- Clientes Kubb necessarios incluidos nos fontes elegiveis ao commit; removidas exclusoes indevidas.
- npm e os dois package-lock.json alinhados; instalacao limpa comprovada.
- Build da raiz e da pasta oficial produzem o mesmo artefato protegido.
- .env.cloudflare contem somente configuracao publica; build rejeita falta de Firebase e desativacao da protecao.
- Configuracoes pessoais, documentacao operacional, prototipo 2, resultados, caches e build-local retirados do indice; copias locais preservadas.
- Fontes de IA e ferramentas locais preservados; nao ha reativacao de suas rotas web.

## Evidencias locais

| Verificacao | Resultado |
|---|---|
| Snapshot de fontes elegiveis, sem node_modules ou ambiente privado | 2.447 arquivos; instalado do zero |
| npm ci + build da raiz | Aprovado |
| TypeScript da aplicacao e do Cloudflare | Aprovado na copia isolada |
| Testes da interface | 242/242 aprovados |
| Testes Cloudflare e pre-condicoes do build | 33/33 aprovados |
| Worker compilado, sem sessao/hosts alternativos | 5/5 respostas esperadas; nenhum asset privado servido |
| Build sem Firebase | Recusado conforme esperado |
| Artefatos raiz e pasta oficial | Identicos, 104 arquivos |
| npm audit do lockfile | 0 vulnerabilidades reportadas |
| Build do back | 0 erros, 0 avisos |
| Testes especificos da API de publicacao | 20/20 aprovados, banco exclusivo de teste |
| Pacote Release do back | 71 arquivos aprovados pela politica; ZIP e SHA-256 gerados localmente |
| Banco Maestro original | Hashes de dados, teoria e estrutura iguais ao baseline conferido |
| Varredura de candidatos a segredo nos fontes elegiveis e artefato | Nenhuma credencial real identificada; um JSON ficticio de teste negativo |

A copia de validacao nao usou arquivos gerados ignorados do computador. Os quatro
parametros publicos Firebase foram fornecidos somente ao processo do build; nao
foi copiado ambiente privado. Nao houve login real no Google nessa execucao.
A varredura nao cobre todo o historico Git nem garante ausencia de qualquer segredo.
Permanece o aviso de tamanho do chunk da biblioteca de partituras; build aprovado.

## Pendencias externas que impedem liberar a integracao

A revisao do repositorio nao equivale a aprovar a implantacao atual. O teste HTTP
sem sessao ainda encontrou interface publica e /api retornando status 200 no site.
A origem tecnica continua indisponivel. O dominio raiz passou a redirecionar para
www na ultima consulta. O servico PandaApiEquipe ainda nao existe, nao ha escuta
5082, e o conector local consultado mantem fallback 503 sem rota protegida.

Aplicar e homologar Access do site, Service Auth da origem, secrets Pages, Firebase,
servico local/banco isolado, backup/restauracao e rota do tunel. Depois executar:

```sh
npm run validate:external
```

Executar tambem o validador de ambiente do back e a matriz externa de login real,
isolamento entre integrantes, persistencia, indisponibilidade, reinicio e reversao.
Consultar [PUBLICACAO.md](PUBLICACAO.md). A etapa 1 continua em homologacao;
a etapa 2 nao foi iniciada.

## Estado do Git

O HEAD do front avancou externamente para dd6ba8c durante o trabalho; esse avanco
foi preservado. A assistencia nao executou comandos de commit ou push. Revisar o
diff atual, novos arquivos e remocoes antes do commit manual. Alteracoes ja absorvidas
por atividade externa podem nao aparecer como pendentes.

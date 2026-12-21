# Publicacao Cloudflare — etapa 1

O destino tem navegacao publica opcional e API restrita a equipe, com banco isolado
local e IA web desativada. Esta separacao foi solicitada em 21/12/2026: Mochila e
Partitura abrem sem conta; os demais modulos aparecem apos confirmar a equipe.
Este arquivo nao contem identidades pessoais, secrets ou credenciais. A etapa 2
nao faz parte desta entrega.

## Fonte e build

- Entrada oficial: `Front/Panda Metaleiro/fonte-app`.
- Gerenciador: npm 11, Node 24. Executar `npm ci`, sem atualizar dependencias no deploy.
- Versionar os dois `package-lock.json` e todos os arquivos importados em `src/api/kubb`.
- Raiz do repositorio: `npm run build` prepara a aplicacao e escreve `dist/` na raiz.
- Raiz na pasta oficial: `npm ci` e `npm run build`, saida `dist/` dessa pasta.
- Os dois `wrangler.jsonc` declaram a mesma aplicacao e as mesmas origens publicas.
- `dist/_worker.js` e `dist/_routes.json` devem existir; todas as rotas passam pelo Worker.
- Nunca publicar `build-local`, fontes, documentacao, resultados de teste ou a raiz inteira.
- Selecionar no Pages a branch que o responsavel revisar e commitar. Nao existe deploy automatico feito por estas instrucoes.

## Valores publicos

| Campo | Valor |
|---|---|
| Dominio oficial | `www.pandametaleiro.com.br` |
| Origem tecnica | `https://sai-fora-mane.pandametaleiro.com.br` |
| Destino do tunel | `http://127.0.0.1:5082` |
| Projeto Pages confirmado | `pandametaleiro`, endereco tecnico `pandametaleiro.pages.dev` |
| Firebase Project ID | `panda-5854e` |
| Banco local | `PandaEquipe`, instancia `.\MAESTRO` |
| API Windows | `PandaApiEquipe` |

O `.env.cloudflare` versionado fixa `VITE_PUBLICACAO_EQUIPE=true`, `VITE_API_URL=/api`
e os quatro campos publicos do app Web Firebase usado pelo Panda: Project ID,
Auth Domain, App ID e a API key de identificacao do cliente Firebase. Assim o build
Preview/Production nao depende de `.env.local` nem de cadastrar VITE_FIREBASE_* no
painel. O Node 24 e declarado em `.node-version`; NODE_VERSION=24 tambem pode ser
configurado no painel.

A API key do app Web e publica por desenho e ja integra o JavaScript entregue ao
navegador. Ela nao concede privilegios administrativos nem substitui login, regras
e autorizacao. Nao reutilizar essa chave para Gemini ou APIs privadas. Referencia:
[documentacao Firebase](https://firebase.google.com/docs/projects/api-keys).

O build continua falhando se faltar configuracao valida, se a protecao for desativada
ou se a API apontar para outro dominio. Variaveis explicitas do painel tem prioridade
sobre o arquivo; remover sobrescritas antigas/vazias de VITE_FIREBASE_* em Preview
e Production ou alinhar seus valores ao app Web deste projeto. Os secrets Access
abaixo continuam obrigatorios no painel e nao devem entrar em `.env.cloudflare`.
Campos VITE_* aparecem no JavaScript: nunca incluir neles chave administrativa,
senha, connection string ou token Cloudflare.

## Access e secrets

Manter a aplicacao Self-hosted do site, Google como provedor e sessao de 8 h.
Para a navegacao opcional, limitar seus hostnames/caminhos aos seguintes destinos:

| Hostname | Path |
|---|---|
| `www.pandametaleiro.com.br` | `api` |
| `www.pandametaleiro.com.br` | `api/*` |
| `www.pandametaleiro.com.br` | `auth/entrar` |

`api/*` nao cobre o caminho `/api` sem barra; cadastrar ambos. Remover as entradas
sem path que protegem todo o www ou todo o apex somente depois do novo Worker estar
publicado. Preservar a aplicacao e seu AUD, deixando apenas os tres destinos acima.
O apex deve redirecionar para www sem exigir login.
Nao proteger `/`, `/assets/*` ou `/auth/sessao` nessa aplicacao. Nao criar Bypass
amplo nem alterar a aplicacao separada da origem tecnica.

Preservar a mesma aplicacao/AUD e a politica Allow com apenas os e-mails
individuais autorizados, sem Everyone, Bypass ou dominio de e-mail inteiro. Habilitar
MFA nas contas; registrar a verificacao do provedor antes do aceite.
Em Advanced settings > Cookie settings, habilitar HttpOnly e manter Cookie Path
Attribute desativado: a sessao do dominio precisa acompanhar tambem `/auth/sessao`.
O cliente nao le o cookie; somente o Worker o recebe e valida com a biblioteca jose.
Consultar [paths do Access](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/)
e [cookies](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/).

Esta alteracao torna HTML, JavaScript e demais assets compilados acessiveis sem
login. Ocultar um modulo na Home e uma escolha de navegacao, nao protecao de seu
JavaScript. Dados pessoais e rotas da API continuam exigindo autorizacao no servidor.

Criar service token exclusivo para o Pages e outra aplicacao Self-hosted para
`sai-fora-mane.pandametaleiro.com.br`, politica **Service Auth** limitada a esse token.
No Pages Production → Variables and Secrets, cadastrar com Encrypt:

| Secret | Conteudo |
|---|---|
| ACCESS_TEAM_DOMAIN | https://<equipe>.cloudflareaccess.com |
| ACCESS_APP_AUD | AUD da aplicacao do **site** |
| ACCESS_TEAM_EMAILS | Array JSON dos e-mails individuais autorizados |
| ORIGIN_ACCESS_CLIENT_ID | Client ID do service token |
| ORIGIN_ACCESS_CLIENT_SECRET | Client Secret do service token |

O AUD da aplicacao da **origem** e diferente. Configurar no tunel **Protect with Access**,
com o nome real da equipe e o AUD da origem. O token do conector fica no armazenamento
protegido do Windows e nao deve ir para o Pages. Nunca encaminhar o tunel para 5080,
8787, SQL, Swagger, WSL ou um servidor Vite.

Access autentica a entrada opcional na conta. Firebase autentica a pessoa na API. O proxy
preserva `Authorization: Bearer <Firebase ID token>` e injeta a credencial de servico
somente na chamada entre servidores. A sessao Firebase passa a ser iniciada
automaticamente ao usar uma funcao protegida, a partir da identidade Access
validada, sem outro popup Google. Navegar na Home nao cria uma sessao Firebase.

## Estado da conta e navegacao

A Home e o cabecalho da Mochila consultam GET `/auth/sessao`, com credenciais de
mesma origem, no-store e sem seguir redirects. O Worker confere assinatura,
emissor, AUD e e-mail autorizado do JWT recebido no header Access ou no cookie
CF_Authorization. Devolve somente `{autenticado:false}` ou
`{autenticado:true,expiraEm:<epoch>}`; nao devolve JWT, UID, e-mail ou secrets.
Sem conta, Mochila e Partitura continuam acessiveis e ha um link Entrar na conta.
A confirmacao libera todos os cards da Home e o catalogo, mesmo antes do Firebase.
Pet exibe IA DESATIVADA; mostrar o modulo nao reativa rotas de IA nem audio no Worker.

O link abre `/auth/entrar`, protegido pelo Access. Apos conferir o membro, o Worker
retorna para a Home por URL fixa, sem aceitar destinos externos no querystring.
A consulta e compartilhada entre componentes, revalidada no foco/retorno a aba e
expira automaticamente. Sessao Firebase persistida nao libera modulos por si so.
Falha nessa consulta permite continuar navegando e oferece nova tentativa.

## Login unico da Mochila

O cliente envia POST vazio para `/api/v1/autenticacao/access`. O Worker confere
Access e a lista da equipe, e encaminha a assercao original assinada em
`X-Panda-Access-Assertion` junto com o Service Auth da origem. A API valida o JWT
novamente usando o AUD do **site**, localiza a conta Firebase pelo email verificado
e emite um custom token com o UID existente. Uma conta ainda inexistente e criada
na primeira entrada. Contas desativadas ou nao verificadas sao recusadas.

Essa unica rota dispensa Bearer Firebase anterior; as rotas de dados continuam
exigindo `Authorization: Bearer <Firebase ID token>`. Todas recebem a assercao
Access assinada, definida pelo Worker, e a API recusa identidades divergentes.
Nenhuma chave administrativa e colocada no Worker ou no navegador. A resposta do
bootstrap usa no-store e o token nao deve ser copiado para logs ou tickets.

O front so libera a conta persistida apos confirmar o UID com o servidor. Se o
integrante mudar, reconecta a identidade sem repetir automaticamente a escrita
recusada. Rascunhos continuam separados por UID, projeto e ambiente. A validade
maxima permanece 8 h, inclusive apos refresh Firebase. Sair em producao encerra
Firebase e Access. O login Google local permanece disponivel fora do perfil de equipe.

O botao Sair fica no cabecalho da Home e da Mochila quando a equipe foi confirmada,
inclusive quando a API esta indisponivel ou a sessao Firebase ainda nao foi iniciada.
Ele suspende a sincronizacao, encerra Firebase quando disponivel e navega para
`/cdn-cgi/access/logout?returnTo=https%3A%2F%2Fwww.pandametaleiro.com.br%2F`.
O destino e fixo na Home publica; nao e obtido do querystring da pagina atual.
Falhas locais no Firebase nao impedem a saida do Access.
Rascunhos e envios locais nao sao apagados. O controle informa Saindo e bloqueia
cliques repetidos enquanto a saida esta em andamento.
O logout nao navega para `/auth/entrar` e nao deve provocar novo login. A Home
publica oferece a escolha de entrar novamente ou continuar sem conta. Para isso,
o Access precisa estar limitado aos caminhos protegidos descritos acima: se a
raiz do site continuar protegida, ate o retorno correto a Home exigira login.
O fluxo usa o parametro returnTo documentado em
[logout Access](https://developers.cloudflare.com/cloudflare-one/access-controls/access-settings/session-management/#log-out-as-a-user).

Aceite manual apos publicar e ajustar o painel: janela anonima abre tanto apex
quanto www na Home, sem tela Access; Mochila e Partitura abrem sem bootstrap
Firebase; Entrar na conta inicia Access somente por escolha do visitante; membro
ve os demais modulos; Sair retorna a raiz do www, exibe Entrar na conta e conserva
os recursos reduzidos sem reabrir /auth/entrar. Chamadas protegidas continuam
recusadas para anonimos e terceiros e usam Firebase Bearer para o membro.

O instalador do back requer `AccessTeamDomain` e `AccessAppAud` no arquivo privado;
devem coincidir com ACCESS_TEAM_DOMAIN e ACCESS_APP_AUD do Pages. Esses campos
identificam a aplicacao do site, enquanto Protect with Access usa o AUD da origem.
Preparar a API e a origem antes de publicar o front com SSO. Sem a API conectada,
a Mochila mostra indisponibilidade e preservacao de rascunhos, sem pedir outro login.

Homologar depois da ativacao: abrir a Home, Mochila e Partitura em janela anonima
sem login e sem POST de bootstrap; entrar uma vez no Access, confirmar todos os
modulos na Home, abrir uma funcao protegida da Mochila sem outro popup,
confirmar autoria dos dados anteriores e inspecionar a presenca de Bearer nas
chamadas de dados, sem compartilhar seu valor. Repetir com o outro integrante,
troca de conta, expiracao e terceiro nao autorizado.

Referencias: [Firebase custom auth](https://firebase.google.com/docs/auth/web/custom-auth)
e [validacao Access](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/).

## API e dados locais

No repositorio PandaApi, seguir PUBLICACAO.md e preparar o servico pelo instalador
`scripts/windows/Instalar-Equipe.ps1`, com configuracao privada fora do Git. O servico
exige a identidade virtual propria, banco PandaEquipe, sem DDL e sem acesso ao Maestro
original. Publicar/compilar codigo nao instala nem inicia esse servico.

Antes de conectar a origem publica, executar o validador de ambiente:
`scripts/windows/Validar-Equipe.ps1`. Ele verifica servico, loopback, respostas HTTP,
IA/Swagger desativados, backup e configuracao local do tunel, sem modificar dados.
A API deve iniciar sem Python/WSL para esta etapa. Validar backup e restauracao isolada.

## DNS, dominios alternativos e Firebase

- Associar **www** pelo fluxo Pages → Custom domains, alem de conferir o DNS.
- O dominio raiz deve redirecionar para www, preservando caminho/query. Remover a regra inversa para evitar loop.
- Desativar a publicacao antiga no GitHub Pages no painel GitHub; retirar um CNAME do Git nao elimina um deploy antigo.
- Desativar previews inicialmente e revisar implantes antigos. A protecao de previews nao cobre automaticamente o dominio de producao pages.dev.
- O Worker novo bloqueia pages.dev e outros hosts antes de entregar assets ou acionar o proxy.
- Em Firebase Authentication, confirmar Google habilitado e autorizar `www.pandametaleiro.com.br` nos dominios permitidos.
- Preservar os demais dominios Firebase e registros DNS de e-mail existentes.

## Validacao e liberacao

Na pasta oficial: `npm run validate:publication`. O comando verifica TypeScript,
testes de interface, testes Cloudflare e o build protegido. A raiz tambem oferece
`npm run validate:publication`, depois de instalar as dependencias da aplicacao.

Executar ainda `npm run validate:external` na raiz para os testes HTTP sem sessao.
Esse comando nao faz login nem altera o ambiente; exige Home e rota de exercicios
publicas, consulta de sessao anonima e API/login protegidos. Falha se a API cair no
HTML da SPA, se o Access ainda exigir login para navegar ou se o apex nao redirecionar.
Um 401/403 comprova recusa, mas nao comprova login positivo ou integracao completa.

Antes da liberacao, registrar: login real dos integrantes; negativa de uma conta
externa; autoria e isolamento entre usuarios; criacao/edicao/leitura; rejeicao de
corpos/XML inseguros; IA sem criar jobs; no-store/429; entradas alternativas;
indisponibilidade externa sem perder rascunhos; reinicio do PC; backup/restauracao
e retorno a uma release homologada. Nao declarar os 13 criterios aprovados somente
porque o build ou os testes locais passaram.

Os ajustes do repositorio nao mudam DNS, Access, GitHub Pages, secrets ou a publicacao
em execucao. A liberacao depende da aplicacao dessas configuracoes e da homologacao
externa. Para reverter codigo, usar uma release anterior homologada; nao alterar NS.

Ordem para a transicao manual: revisar/commitar e publicar o novo front/Worker ainda
com o Access protegendo o site inteiro; em seguida ajustar os paths acima na mesma
aplicacao, preservar os dois e-mails e testar janela anonima + membro + terceiro.
Manter ORIGIN_ACCESS_CLIENT_ID/SECRET com o par que passou no teste local da origem.
A assistencia nao publica nem modifica o painel como parte desta entrega.

Referencias: [Pages advanced mode](https://developers.cloudflare.com/pages/functions/advanced-mode/),
[secrets](https://developers.cloudflare.com/pages/functions/bindings/#secrets),
[origem protegida](https://developers.cloudflare.com/tunnel/reference/origin-parameters/#access).

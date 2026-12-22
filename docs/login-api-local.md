# Login e integração com PandaMetaleiroApi

O front usa `POST /api/v1/autenticacao/login` do novo backend `Backend/Panda/PandaMetaleiroApi`. O formulário recebe o e-mail e a senha de uma conta já cadastrada no Firebase e envia as credenciais à API por HTTPS. A configuração administrativa do Firebase permanece no backend.

## Executar localmente

1. Inicie o backend com o perfil HTTPS:

   ```powershell
   dotnet run --project src/PandaMetaleiro.Api.csproj --launch-profile https
   ```

2. Neste front, a URL padrão da API é `https://localhost:7037`. Para alterá-la, copie `.env.example` para `.env.local`, ajuste `VITE_MAESTRO_API_URL` e reinicie o Vite. As variáveis desse exemplo são públicas; não coloque credenciais administrativas em variáveis `VITE_*`.
3. Execute `npm run dev`. A Home abre sem exigir login. Use **Entrar na conta** no cabeçalho ou o formulário das áreas pessoais da Mochila.
4. Após o login, o ID token é usado automaticamente como `Authorization: Bearer <idToken>` no perfil, nas anotações e nos demais adaptadores privados existentes. O cliente Kubb usa o resolvedor de autenticação apenas para operações protegidas pelo contrato. Consultas públicas de teoria continuam sem login.
5. **Sair da conta** remove a sessão e mantém a página atual, sem redirecionamento para Access/Google. Home, navegação da Mochila e ferramentas públicas continuam disponíveis.

A URL da nova API é salva separadamente, na chave `panda-metaleiro:panda-api-base-url`. A antiga `panda-metaleiro:maestro-base-url` é preservada e não é reutilizada automaticamente; isso evita enviar as credenciais para a porta 7174 do backend anterior.

O perfil local usa `VITE_PUBLICACAO_EQUIPE=false`, sem precisar de Web API Key ou configuração Firebase SDK no front para esse login. O identificador público do projeto é usado para separar os rascunhos por projeto, ambiente e UID. O código legado do perfil Access permanece separado pela opção de publicação; nenhuma configuração publicada foi alterada.

## Sessão e dados pessoais

- A sessão é persistida no `localStorage`, na chave `panda-metaleiro:sessao:v1:` seguida do projeto e da URL da API. Guarda UID, e-mail, identificador da sessão, ID token, refresh token e expiração. A senha nunca é armazenada. As credenciais persistidas são acessíveis ao JavaScript da mesma origem, como qualquer dado de localStorage.
- Recarregar, voltar à Home, trocar de módulo, voltar no navegador e abrir outra aba preservam a sessão. Com storage bloqueado pelo navegador, o uso continua em memória, mas a restauração após recarregar não estará disponível.
- A renovação usa `POST /api/v1/autenticacao/renovar`, com corpo `{ "refreshToken": "..." }`, sem reenviar e-mail/senha nem chamar o endpoint de login. A resposta tem o mesmo contrato do login; o refresh token rotacionado substitui o anterior.
- Há renovação antecipada, conferência ao voltar à aba e renovação antes de uma chamada que precise de token novo. Um 401 nos adaptadores pessoais força uma renovação e uma repetição da chamada existente. Requisições concorrentes compartilham a renovação; Web Locks coordenam as abas quando disponíveis.
- Falhas de rede, 429 ou 503 preservam a identidade e a persistência. A nova tentativa respeita `Retry-After`, com espera mínima de trinta segundos. Uma revogação/recusa definitiva do refresh token encerra a sessão. Uma troca de URL da API também invalida a sessão anterior para não encaminhar tokens a outro ambiente.
- Renovar preserva a identidade do objeto de conta e não remonta os editores. Logout remove a persistência e é observado nas demais abas, sem redirecionamento.
- Fechar o formulário cancela o login pendente. Respostas tardias e sessões de outra conta não podem substituir a conta atual.
- Rascunhos locais existentes continuam separados por projeto, URL da API e UID. Login/logout não apagam os rascunhos. O cache de consultas em memória é separado e limpo na troca de conta.
- A API continua responsável por usuário ativo, permissões, propriedade dos dados e provisionamento. Os componentes existentes solicitam `usuarios/me/provisionar` quando necessário; autenticar não concede administração.

## Validação

- `npm run build`: compilação TypeScript e bundle local.
- `node --test tests/login-api.test.mjs`: 24 testes de sessão, persistência, restauração, renovação, concorrência dentro da página e entre abas, falhas temporárias, revogação, isolamento, cancelamento e respostas tardias. Usa o suporte nativo a TypeScript do Node instalado, sem dependências adicionais de teste.
- ESLint dos arquivos envolvidos na integração.
- Conferência em Chromium: somente um login por senha durante todo o fluxo, 401 seguido de renovação e repetição com novo Bearer, troca de módulo e volta à Home, F5, navegação e botão Voltar, nova aba, renovação concorrente compartilhada e logout propagado entre abas.
- A conferência móvel anterior de 390 px cobriu o formulário, cancelamento e preservação da configuração antiga sem reutilizar a porta 7174. A expiração agora renova a sessão em vez de voltar ao modo anônimo.
- Testes negativos chamaram a API HTTPS local real com credenciais/refresh fictícios e receberam 401. Os fluxos positivos no navegador utilizaram respostas simuladas; não houve login positivo com senha real nem escrita de teste no SQL.

Os clientes gerados Kubb e o snapshot OpenAPI do usuário foram preservados. Nenhum pacote adicional foi instalado. Não houve commit ou publicação.

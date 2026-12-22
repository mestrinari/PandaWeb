# Panda Metaleiro — front oficial

Aplicacao React/TypeScript/Vite. As capacidades ficam em `src/modulos`, paginas em
`src/paginas`, transporte em `src/api` e componentes comuns em `src/compartilhado`.
`cloudflare` contem a autenticacao Access, o proxy da API e os testes de publicacao.

## Instalar e validar

Requer Node 24 e npm 11. Execute nesta pasta:

```sh
npm ci
npm run typecheck
npm run typecheck:cloudflare
npm test
npm run test:cloudflare
npm run build
```

O `package-lock.json` e os clientes Kubb gerados sao versionados. O deploy nao depende
de arquivos gerados que existam somente na maquina do desenvolvedor.

## Ambientes

`npm run build` gera a publicacao Cloudflare restrita a equipe, com IA web desligada,
API no proprio dominio e Worker antes de todos os assets. O arquivo `.env.cloudflare`
contem os parametros desse modo e a configuracao publica do app Web Firebase.
O build funciona sem .env.local e sem cadastrar VITE_FIREBASE_* no painel. Ainda
recusa outra origem da API, outro projeto Firebase e credenciais administrativas.

`npm run dev` e `npm run build:local` preservam o uso local anterior. O build gateway
continua separado da publicacao Cloudflare. Nao usar o gateway local como origem
da API de producao.

Configuracoes pessoais `*.local.json`, `.env.local`, secrets e evidencias ficam fora
do Git. Os arquivos historicos de operacao e memoria continuam no computador, sem
integrar o repositorio oficial. Nunca incluir JSON administrativo em VITE_*.

A configuracao do painel e os limites da homologacao estao em
[PUBLICACAO.md](../../../PUBLICACAO.md). Testes de login real e reinicio precisam
ser concluidos antes da liberacao externa.

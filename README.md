# Panda Metaleiro

O front oficial fica em `Front/Panda Metaleiro/fonte-app`. A raiz oferece comandos
que publicam essa mesma aplicacao e o Worker Cloudflare. Os prototipos antigos
nao sao entradas de build da publicacao.

Use Node 24 e npm 11. O gerenciador da publicacao e npm; os dois package-lock.json
(raiz e aplicacao) fazem parte dos fontes. Nao gerar novamente os clientes Kubb
no deploy: os fontes gerados importados pela aplicacao devem acompanhar o commit.

```sh
npm ci
npm run build
```

O build da raiz instala a aplicacao com `npm ci`, compila seu front protegido e
copia somente o artefato conferido para `dist/`. O Pages tambem pode usar diretamente
a pasta da aplicacao com `npm ci` e `npm run build`, saida `dist`.

Leia [PUBLICACAO.md](PUBLICACAO.md) antes de publicar. Configurar DNS, Cloudflare
Access, secrets, Firebase e o servico local continua obrigatorio. O build local
nao declara a infraestrutura externa aprovada.

# Panda Metaleiro · Etapa 0

Validação da exportação `code (2).zip` em 16/12/2026. A cópia de trabalho acrescenta configuração e testes de desenvolvimento. Os arquivos de produção da interface, assets, folhas de estilo e configuração do Vite foram preservados.

## Ambiente e reprodução

| Item | Versão |
|---|---|
| Sistema | Linux x86-64 |
| Node.js | 22.24.0 |
| pnpm | 10.34.3 |
| React / React DOM | 19.2.4 |
| Vite | 8.1.7 |
| TypeScript | 5.9.3 |
| Vitest / jsdom | 5.1.2 / 31.3.0 |

Na raiz da cópia de trabalho, com as versões acima:

```sh
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
pnpm run build
```

Na extração original, o comando equivalente de typecheck é `pnpm exec tsc --noEmit --pretty false`. Os testes usam Vitest, Testing Library, user-event e jsdom com configuração própria. O build de produção continua usando o `vite.config.ts` do ZIP.

SHA-256 do ZIP de origem: `d2770aada4dacb42ba6e6cb0095b2b06ed571eff93537a39c3b646aa87ce1ac3`.

## Resultados observados

| Verificação | Resultado |
|---|---|
| ZIP original | Integridade confirmada. Instalação com lockfile original e `--frozen-lockfile` passou. |
| Build de produção original | Passou. Vite transformou 19 módulos e emitiu a pasta `dist`. |
| Typecheck original | Passou com código de saída 0 e zero diagnósticos do TypeScript. |
| Instalação limpa da cópia | Passou com lockfile congelado e cache previamente populado. Nenhuma resolução adicional durante a verificação offline. |
| Build e typecheck da cópia | Ambos passaram. O typecheck inclui os testes e a configuração do Vitest. |
| Suíte mínima | 6 testes passaram em 2 arquivos. |
| Build em modo development | Passou, com source map inline conforme a configuração original do Vite. Exercita localmente o modo usado pelo script de preview do Make. |
| Preview HTTP | A página, o JavaScript, o CSS e as duas imagens receberam HTTP 200 com conteúdo idêntico ao build. |

A linha de base de produção, medida no relatório do Vite, foi de **282,00 kB de JS (81,75 kB gzip)** e **79,58 kB de CSS (19,37 kB gzip)**. Os dois PNG somaram **2.948,22 kB** emitidos. O ZIP original e a cópia geraram os mesmos nomes com hash e tamanhos para JavaScript, CSS e imagens.

Os logs estão em `evidencias/`. As mensagens experimentais do proxy Node acompanham a execução no ambiente de validação. O build local em modo development não testa a publicação no Figma Make.

## Cobertura da suíte

| Área | Cenário |
|---|---|
| Navegação | Home → Pet AI → Voz & Pet → configurações → salvar → Home |
| Navegação | Home → Tutor → Afinador → Ritmo → Home |
| Campo Vivo | Editar Objetivo, atualizar a prévia e conservar a edição ao sair da aba e voltar |
| Campo Vivo | Incluir e remover campo opcional, com contador e prévia coerentes |
| Campo Vivo | Alternar Chamado e Texto e verificar disponibilidade da ação de acrescentar campo |
| Campo Vivo | Conferir a edição nas anotações do diálogo, cancelar e confirmar |

## Limites da caracterização

- O status de criação de tarefa é um retorno visual do protótipo. A suíte valida o diálogo, as anotações e o status exibido.
- A edição dura dentro da sessão montada do Pet. O texto “rascunho salvo” é um rótulo da interface. O ZIP não contém persistência desse rascunho e a suíte cobre apenas a troca de abas.
- O texto de um campo multilinha permanece uma pendência conhecida. A prévia usa posição de linha para classificar títulos e parágrafos. A suíte cobre consolidação de texto em linha única.
- Os testes de componentes usam DOM simulado. A matriz Chrome, Edge e Firefox, as medições de perfil de renderização e a instrumentação de áudio ficam fora desta execução.

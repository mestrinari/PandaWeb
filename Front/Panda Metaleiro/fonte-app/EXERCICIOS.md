# Exercícios da conta — etapa 4

A aba Exercícios da Mochila usa a PandaApi quando a configuração Firebase da etapa de anotações está presente. Usa a mesma sessão Google, Project ID e URL da API no `.env.local` ignorado pelo Git. Sem configuração Firebase, conserva o catálogo local legado. Nenhum exemplo estático foi cadastrado no banco real.

No backend: `dotnet build PandaApi.csproj` e `./Infraestrutura/Execucao/Iniciar-Api.ps1 -Porta 7174`. No front: `pnpm dev`, ou `pnpm build`/`pnpm preview`. Configuração detalhada de Google/CORS em [ANOTACOES.md](ANOTACOES.md).

## Fluxo entregue

Consultar oficiais disponíveis e fichas pessoais, criar/editar ficha pessoal, selecionar instrumentos/estilos, adicionar/editar/reordenar/excluir materiais, copiar uma ficha para novo exercício pessoal, ativar/desativar e excluir logicamente. Administração oficial exige claim verificada pela API; não há toggle administrativo no navegador nem atribuição de privilégios a contas existentes.

O título é obrigatório; duração/BPM podem ficar vazios. Salvar metadados antes de trocar de ficha ou executar outras ações. BPM ausente não recebe valor automático; o botão de transferência respeita a faixa do metrônomo atual, 35–220 BPM. A ficha não inventa compasso.

Texto e Markdown nunca executam HTML recebido. O subconjunto Markdown inicial apresenta parágrafos, cabeçalho simples, marcadores, negrito, código inline e links http/https. XML é texto; MusicXML score-partwise 3.1/4.0 é validado no backend por XSD local e pode ser exibido pelo renderer existente. Recursos incompatíveis mostram erro sem remover o texto armazenado. DTD e recursos externos são recusados. Limites: 100 blocos ativos, 256 KiB UTF-8 por bloco, 2 MiB por escrita JSON.

Cada alteração usa Idempotency-Key e If-Match da raiz. Em resposta perdida, usar **Reenviar mesma operação**; chave/corpo/versão ficam estáveis enquanto a tela permanece aberta. Em 412, o formulário permanece e **Reabrir versão do servidor** é uma escolha explícita. Não há fila offline persistente de exercícios nesta etapa.

**Exportar ficha PDF** relê os dados autorizados e abre o diálogo de impressão; escolher Salvar como PDF. Não cria registro de arquivo/negócio. XML é apresentado como texto no PDF.

Não há integração nova com planejamento/sessões: a etapa 5 permanece pendente. O editor de anotações conserva seu modo offline anterior.

## Validação

```powershell
node qa/validar-exercicios.cjs
node node_modules/vitest/vitest.mjs run --maxWorkers=1 --reporter=json --outputFile=evidencias/exercicios-etapa4/suite-completa.json
```

O primeiro comando valida tipos/build, sete testes novos + sete de anotações, dez verificações Chrome de exercícios e 12 de regressão offline/PDF de anotações. O navegador usa serviços HTTP locais de fixture em build temporário; a homologação Firebase/SQL real é separada no backend. Chrome instalado é necessário, com caminho opcional em PANDA_CHROME. Entradas QA não são incluídas no build de produção.

A suíte geral terminou com 160/166: as mesmas seis falhas anteriores de Kubb, navegação e teoria da etapa 3. Não se declara a suíte geral inteiramente aprovada. Evidências sintéticas em `evidencias/exercicios-etapa4/`.

No backend, passaram 21 testes de exercícios, 60 de regressão da API e 4.819 verificações teóricas. A homologação real confirmou a política administrativa, removeu a identidade temporária e preservou o banco original.

Contrato completo: `D:\Laboratorio\02-Desenvolvimento\Backend\PandaApi\Documentacao\UsuarioEstudo\Integracao-Etapa-4.md`. Relatório: `Validacao\UsuarioEstudo\Resultado-Etapa-4.md` nesse backend.

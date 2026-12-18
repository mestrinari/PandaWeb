# Planejamentos da conta — etapa 5

A aba Plano de estudo usa a mesma sessão Google, configuração Firebase e URL de API das etapas anteriores. Entrega definições de planos pontuais, fixos e recorrentes, atividades livres/vinculadas e regras semanais. Este editor altera definições. O painel separado **Execuções e histórico**, entregue na [etapa 6](SESSOES.md), materializa checklists e registra a prática por ação explícita.

No backend: `dotnet build PandaApi.csproj` e `./Infraestrutura/Execucao/Iniciar-Api.ps1 -Porta 5187`. No front: `pnpm dev`, ou build/preview. Google/CORS em [ANOTACOES.md](ANOTACOES.md).

## Uso

Criar plano, escolher modalidade, vigência e fuso. Recorrente exige IANA válido, como America/Sao_Paulo. Datas são locais e inclusivas; não converter slots para UTC. Salvar metadados antes de trocar de plano. Classificações de instrumento/estilo são opcionais e podem se repetir entre planos.

Atividade livre exige título. Vinculada pode usar sugestões da ficha: na criação, deixar título vazio usa o título do exercício e “Usar sugestões” omite descrição/duração/BPM para copiá-los. Desmarcar e deixar campos opcionais vazios envia null, sem meta. Mesmo exercício pode aparecer várias vezes com metas distintas. Em edição, campos mantidos não recapturam sugestões; alterar o vínculo é uma ação explícita. Ficha indisponível mantém o contexto já definido, sem disponibilizar seus materiais.

Reordenar conserva as identidades. Remover atividade/regra é exclusão lógica; histórico permanece. Modalidade de plano com sessão é protegida no backend; criar outro plano quando precisar mudar. Regras ativas não são permitidas em fixo/pontual.

Slots usam segunda=1 a domingo=7. Horário vazio é livre, diferente de meia-noite. Regra inativa ainda ocupa seu par dia/horário: editar/reativar a antiga ou excluí-la antes de cadastrar outra. Horário tem precisão de segundos.

A prévia expande as regras do plano selecionado por até 92 dias, respeitando vigência e estado. Não envia escrita, não cria sessões futuras e não ajusta horários de verão silenciosamente. Não é calendário global de execuções/histórico.

No 412, o formulário permanece; a releitura do servidor é explícita. Em resposta perdida, usar **Reenviar mesma operação** para preservar chave/corpo/versão. A etapa 7 agora persiste esse envio e os rascunhos; consulte [SINCRONIZACAO.md](SINCRONIZACAO.md) para a retomada offline e os limites atuais. Rascunhos de anotações mantêm a garantia offline existente. Sem Firebase configurado, o checklist local legado permanece, sem importação automática.

## Verificar

```powershell
node qa/validar-planos.cjs
node node_modules/vitest/vitest.mjs run --maxWorkers=1 --reporter=json --outputFile=evidencias/planos-etapa5/suite-completa.json
```

O primeiro comando valida tipos/build, nove testes de planos + 14 de regressão específica, nove verificações Chrome de planos, dez de exercícios e 12 de anotações. Chrome usa HTTP de fixture isolado; a prova Firebase/SQL real é separada no backend. Entradas QA não entram no build de produção. PANDA_CHROME permite outro executável instalado.

Suíte geral: 169/175, com as mesmas seis falhas anteriores de Kubb/navegação/teoria. Não está totalmente verde. Backend: 23 testes novos, 81 de regressão, 4.819 verificações teóricas e Firebase real aprovados. Banco original preservado.

Contrato completo e critérios: `D:\Laboratorio\02-Desenvolvimento\Backend\PandaApi\Documentacao\UsuarioEstudo\Integracao-Etapa-5.md` e `Validacao\UsuarioEstudo\Resultado-Etapa-5.md` no mesmo backend.


## Atualização da etapa 7

A fila persistente, os rascunhos e o modo de reinício offline foram entregues na etapa 7. As descrições anteriores de envio somente em memória representam o marco desta etapa. Consulte [SINCRONIZACAO.md](SINCRONIZACAO.md) para uso, retenção, conflitos e limites atuais. Etapa 8 não iniciada.

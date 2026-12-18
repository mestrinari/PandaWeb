# Execuções e histórico — etapa 6

A aba Plano de estudo usa a mesma conta Google e API das etapas anteriores. A etapa 6 entrega sessões, checklist independente por execução, medições reais e histórico. Dez critérios da etapa 6 aprovados. A etapa 7 já foi entregue em [SINCRONIZACAO.md](SINCRONIZACAO.md); etapa 8 não iniciada.

## Usar

1. Entrar com Google e selecionar um plano na aba Planos. Abrir **Execuções e histórico**. Sem plano selecionado, o painel mostra a conta inteira.
2. Consultar calendário/histórico por período; isso apenas lê dados. Para criar/recuperar checklist, usar **Materializar ou recuperar checklist** ou o botão de uma previsão.
3. Pontual recupera sempre a mesma sessão. Fixo cria nova execução com cada intenção voluntária. Agenda/data recorrente identifica uma ocorrência canônica, mesmo em dispositivos distintos. Aceitar sempre o ID retornado pela API.
4. Iniciar explicitamente ou concluir a primeira atividade. A última conclusão finaliza; reabrir tarefa limpa finalização e preserva início/medidas.
5. **Registrar medidas desta atividade** permite duração real, BPM realizado e observação. Salvar medidas não conclui. Vazio envia null; metas continuam distintas dos valores reais.

O calendário aceita até 92 datas locais, combinando previsões atuais e sessões já existentes. Sessões históricas preservam horário/fuso capturados; arquivar ou excluir logicamente o plano não apaga prática. Datas/horários locais não são instantes UTC. Timestamp de início/conclusão é operacional do servidor; duração de relógio pode incluir pausas.

Títulos/instruções/ordem/metas das atividades são snapshots e não mudam quando a definição muda. O título exibido do plano é atual. Materiais originais de exercícios não são versionados pelo snapshot. Nenhum BPM ou duração real é preenchido automaticamente a partir da meta. Ausência não significa zero medido.

## Conflitos e limites

Escritas usam Idempotency-Key UUID; prática usa If-Match da sessão, materialização usa versão do plano. Os IDs de atividades enviados na prática pertencem ao snapshot, não à definição. A confirmação identifica a sessão, que é relida após sucesso. Não há exclusão de sessão ou edição livre de metas do snapshot.

Em perda de resposta, **Reenviar mesma operação de execução** mantém chave/corpo/versão. Em 412, os campos ficam preservados: reler a execução e decidir a alteração novamente. O painel não sobrescreve automaticamente uma versão concorrente. Logout desmonta o painel e cancela pedidos.

A etapa 7 passou a persistir intenções e rascunhos e oferece preparação para reinício offline; consulte [SINCRONIZACAO.md](SINCRONIZACAO.md) para reconciliação, retenção e limites. A garantia offline das anotações continua no próprio módulo. Integração local, sem publicação.

## Validar

```powershell
node qa/validar-sessoes.cjs
node node_modules/vitest/vitest.mjs run --maxWorkers=1 --reporter=json --outputFile=evidencias/sessoes-etapa6/suite-completa.json
```

O primeiro comando valida tipos/build, 31 testes direcionados e Chrome: sessões 11, planos 9, exercícios 10, anotações 12. Chrome usa HTTP sintético e componentes reais em build temporário, sem credenciais reais ou fixtures no build de produção. As provas com Firebase e SQL reais estão no backend.

No marco da etapa 6, a suíte geral tinha 183 testes, 177 aprovados, seis falhas anteriores idênticas ao baseline final da etapa 5 (inventário Kubb, navegação da Mochila e teoria/consulta). Não se declara a suíte geral totalmente verde. Auditoria de produção sem vulnerabilidades reportadas; aviso anterior de chunk grande permanece.

Backend: `Documentacao/UsuarioEstudo/Integracao-Etapa-6.md` contém contratos e limites completos; `Validacao/UsuarioEstudo/Resultado-Etapa-6.md` contém matriz dos dez critérios, testes e preservação do banco. Evidências locais: `evidencias/sessoes-etapa6`.


## Atualização da etapa 7

A fila persistente, os rascunhos e o modo de reinício offline foram entregues na etapa 7. As descrições anteriores de envio somente em memória representam o marco desta etapa. Consulte [SINCRONIZACAO.md](SINCRONIZACAO.md) para uso, retenção, conflitos e limites atuais. Etapa 8 não iniciada.

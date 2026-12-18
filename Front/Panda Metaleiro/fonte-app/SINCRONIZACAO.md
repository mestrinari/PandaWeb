# Sincronização e modo offline — etapa 7

Oito critérios aprovados; etapa 8 não iniciada. Planos, exercícios e sessões agora persistem intenções e rascunhos no IndexedDB, separados por projeto Firebase, URL da API e UID. Anotações mantêm seu editor/banco anterior, com tentativas e Retry-After persistidos.

## Usar

- Abrir **Abrir estudos no modo offline** enquanto conectado, entrar com Google e consultar os planos/fichas desejados. `/estudos-offline/` prepara a interface para reiniciar o navegador sem rede. O service worker guarda interface estática, sem API, dados privados ou credenciais.
- **Restaurar rascunho local deste formulário** recupera texto digitado, sem aplicar automaticamente sobre o formulário. Reconsulta do servidor não apaga o rascunho; outra aba recebe aviso ao tentar sobrescrever uma revisão local diferente.
- No painel de execuções, abrir explicitamente checklist/previsão. Offline, ele vira uma intenção local durável. **Restaurar checklist local pendente** recupera-o após reinício. Conclusão/medição aguardam a materialização e resolvem IDs canônicos de sessão/atividade antes do envio.
- Ao reconectar, a fila retoma em ordem por agregado. Uma confirmação retira a entrada somente após consultar estado autoritativo; resposta perdida mantém a mesma chave/corpo/versão. Depois, reler a execução preservando medidas para conferir o resultado canônico.
- Para materiais completos, usar **Guardar materiais desta ficha para offline**; abrir metadados não baixa automaticamente todo o catálogo de materiais.

Primeiro provisionamento e preparação do shell exigem conexão. Uma raiz nova ainda não confirmada precisa ser reconciliada antes de seus editores abrirem filhos. Cópias locais indicam data e podem estar desatualizadas; uma página incompleta não prova exclusão. Não há réplica incremental completa entre dispositivos.

## Conflitos, conta e retenção

409/412 bloqueia o agregado para **Comparar intenção e servidor**. O formulário e o rascunho permanecem. Após comparar, retirar a intenção conflitante da fila, reler preservando o formulário e enviar uma nova intenção. Nenhuma versão enviada é trocada silenciosamente e não há merge automático de texto.

401 renova token uma vez pelo SDK e suspende se persistente; 403 suspende sem loop. Falha transitória/429/5xx usa backoff com jitter, até cinco tentativas automáticas, respeitando Retry-After. Retomada manual mantém o comando congelado. O backend continua validando usuário ativo e autorização antes do replay.

Logout/troca de conta suspende processamento, cancela requisições e remove os dados privados da tela. As pendências ficam neste perfil para o retorno à mesma conta. Não há token/credencial na fila; o SDK administra a própria autenticação. IndexedDB não é cofre. Em computador compartilhado, usar perfil apropriado e limpar os dados do navegador quando necessário.

**Limpar cópias de consulta da conta** preserva fila, rascunhos e confirmações necessárias a dependências. Retirar intenção exige confirmação; isso não desfaz eventual commit no servidor. Dados locais permanecem até limpeza explícita. A retenção de confirmações SQL é independente e, inicialmente, sem expiração/purga automática.

## Validar

```powershell
node qa/validar-sincronizacao.cjs
node qa/validar-suite-sincronizacao.cjs
```

Tipos/build aprovados, 53 testes direcionados e 60 verificações Chrome: sincronização 18, sessões 11, planos 9, exercícios 10 e anotações 12. Chrome usa SDK/componentes reais com serviços HTTP de fixture; Firebase/SQL reais são homologados separadamente no backend. Nenhuma fixture integra o build de produção.

Suíte geral atual: 209 testes, 206 aprovados e três falhas preexistentes na Mochila. O Kubb recebeu alterações paralelas preservadas, que resolveram suas três falhas do baseline e adicionaram testes. A etapa 7 não recebe crédito por essas correções. Auditoria de produção sem vulnerabilidades reportadas; aviso anterior de chunk grande permanece.

No backend, consultar `Documentacao/UsuarioEstudo/Integracao-Etapa-7.md` e `Validacao/UsuarioEstudo/Resultado-Etapa-7.md`. Evidências locais em `evidencias/sincronizacao-etapa7`. Integração local, sem publicação.

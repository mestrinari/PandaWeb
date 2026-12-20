# Panda local — inicialização e login Google

Estado recente e pendências de homologação: [contexto do projeto](CONTEXTO_PROJETO.md).
O supervisor usa o manifesto estável da API e mantém temporários do gateway em
`%LOCALAPPDATA%\Panda\Execucao\TemporariosGateway`, fora do TEMP geral. Esses
uploads/resultados ativos não fazem parte da limpeza de cache da assistência.

Abra **Panda Local** na Área de Trabalho ou acesse **http://localhost:8787/**.
O atalho garante o supervisor antes de abrir a interface. A tarefa agendada
`Panda-GatewayLocal` inicia o supervisor automaticamente ao entrar nesta conta
do Windows, sem abrir janelas ou exigir uma senha na tarefa.

## Serviços

- Gateway musical em loopback:8787, sob a conta do operador, com acesso aos venvs e modelos WSL já instalados.
- PandaApi em loopback:5080, iniciada pelo launcher existente sob `MaestroRuntime`, com as permissões SQL restritas. Credenciais continuam no cofre DPAPI/User Secrets e no armazenamento Firebase protegido; não são gravadas na tarefa.
- O supervisor verifica os processos periodicamente e solicita nova inicialização se eles terminarem. Não encerra processos desconhecidos que ocupem essas portas.
- O SQL Server Maestro está configurado como serviço automático. Os modelos e ambientes WSL existentes não são reinstalados durante o logon.

O gatilho é **entrada do usuário no Windows**, apropriado para a distribuição WSL
desta conta; não é um serviço SYSTEM que roda antes do login. Não é necessário
deixar um terminal aberto.

## Limites preservados

O build `gateway` usa 4 GiB / 4 horas no navegador, e o gateway anuncia
4 GiB / 48 horas. O menor limite aplicável continua prevalecendo. O modo
de produção comum mantém 64 MiB / 6 minutos. Os seis stems continuam usando
`htdemucs_6s` e os modelos locais já instalados.

## Mochila e Bearer

Use `localhost`, autorizado no Firebase Panda. As páginas principais abertas
por `127.0.0.1:8787` redirecionam para a origem canônica; os endpoints da API
musical continuam disponíveis em loopback sem esse redirecionamento.

No build gateway, a URI padrão da PandaApi é `http://127.0.0.1:5080`, definida
em `.env.gateway`. Uma URI explicitamente salva pelo usuário continua sendo
respeitada; o formulário de configuração permite alterá-la.

Na Mochila, use **Entrar com Google**. Não é necessário copiar um token para
o campo Bearer manual. Os estudos pessoais usam o ID token do usuário Firebase
conectado e enviam `Authorization: Bearer <ID token>` automaticamente. O UID
é conferido antes e depois de obter o token; a conta manual não substitui o
UID da partição de estudos. Um 401 renova o token uma vez; logout/troca de
conta suspende a fila e separa os caches. Tokens não são gravados nos logs de
validação nem nos registros de negócio.

O CORS local permite explicitamente `http://localhost:8787`; não foi acrescentado
um domínio externo ao Firebase. Sem Bearer, o perfil retorna 401.

## Reinstalar após mover o projeto

Primeiro, gere `npm run build:local` e confira que Python, WSL, modelos,
`motores.local.json` e a configuração restrita da PandaApi estão disponíveis.
Depois execute na raiz do front:

```powershell
powershell.exe -NoProfile -File servico-local/Instalar-Inicializacao.ps1
```

O instalador atualiza a tarefa e o atalho. `inicializacao.local.json` contém
somente caminhos da instalação; está fora do versionamento. Logs do supervisor
e do gateway ficam em `%LOCALAPPDATA%\Panda\Execucao`.

## Evidências

As provas desta configuração ficam em `evidencias/inicializacao-google/`:
arranque em porta isolada, recuperação automática do processo principal,
identidade restrita da API, CORS, rejeição sem token, testes de autenticação
e nova execução real dos stems. Um reinício completo do Windows não é
executado automaticamente durante a validação. O login Google com a conta
do operador precisa ser concluído na interface para confirmar a prova real
de perfil autenticado; testes com dependências controladas não substituem esse passo.

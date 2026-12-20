# Cache da assistência — front e ambiente compartilhado

Registro de continuidade e limpeza em 20/12/2026. O contexto completo do front
está em [CONTEXTO_PROJETO.md](../CONTEXTO_PROJETO.md) e na
[memória técnica](MEMORIA_TECNICA.md). O inventário principal também fica no back,
em `Documentacao/Operacao/Cache-da-Assistencia.md`.

## Escopo

São removidas as pastas dedicadas a testes/builds/Kubb/sondas da assistência em
`C:\Users\eriko\.codex\cache\PandaApi` e os diretórios identificados de
`D:\Laboratorio\.codex-temp`. Perfis de navegador dentro dessas pastas são
exclusivos dos testes; o perfil real do usuário não é apagado.

Diretórios `__pycache__` dos serviços Python também são recompiláveis. O ambiente
WSL, venvs, modelos e caches de pesos não são removidos. O arquivo de instalação
temporário `motores.tar.gz` pode ser recriado a partir do ambiente original caso
seja necessário reprovisionar o WSL; não é necessário para o runtime instalado.
O procedimento de reconstrução está documentado no back.

## Dados que não entram nesta limpeza

- `src`, testes, scripts, configurações locais, arquivos de ambiente e credenciais.
- `node_modules`, `vendor`, `dist` e dependências compartilhadas com ferramentas.
- `evidencias`, relatórios, ZIPs de entrega e backups.
- IndexedDB, localStorage, rascunhos, fila de estudos, sessões e áudios do usuário.
- `%LOCALAPPDATA%\Panda\Execucao\TemporariosGateway`: contém uploads e resultados
  da instância de serviço atual, mesmo sendo transitórios.
- `D:\Laboratorio\MaestroJobs\api-v1-private` e dados privados da API.
- VHDX do Ubuntu/PandaMaestroRuntime, venvs, Sonic Annotator, Vamp e pesos em D:.
- Banco SQL original, cópias de teste, User Secrets, DPAPI e JSON de serviço Firebase.

A falha de upload anterior foi justamente causada pelo desaparecimento da pasta
temporária de um gateway aberto. A limpeza da assistência não deve repetir isso.
O supervisor agora usa um diretório próprio do Panda e o gateway tolera recriar
sua pasta antes de receber novo upload.

## Evidências após a limpeza

Os caminhos temporários citados em testes passados podem não existir mais. Isso
não invalida a execução histórica, cujos resultados/hashes foram preservados;
uma reprodução precisa gerar saídas novas. Os 15 testes de gateway e os dez
testes de harmonia/autenticação referem-se à rodada anterior documentada, não a
uma execução completa nova causada apenas por adicionar Markdown.

Foram conferidos os fingerprints dos fontes e o acesso a localhost:8787/API:5080
depois de remover os caches. Os detalhes ficam em
`PandaApi/artefatos/manutencao/LimpezaCache-20261220` e no inventário abaixo.

O Git não é resetado nem preparado automaticamente. Documentos novos aparecem
para revisão. A memória/histórico interno do chat não pode ser apagada por uma
operação no projeto; para uma conversa nova, fornecer o contexto do front e do back.

## Inventário desta execução

O inventário anterior à remoção e o resultado efetivo estão registrados abaixo.

| Pasta temporária | Arquivos | GiB lógicos |
|---|---:|---:|
| `C:\Users\eriko\.codex\cache\PandaApi` | 36744 | 6.151 |
| `D:\Laboratorio\.codex-temp\Maestro-Etapa7` | 23540 | 3.082 |
| `D:\Laboratorio\.codex-temp\Panda-Lote2-Capacidades` | 69 | 0.082 |
| `D:\Laboratorio\.codex-temp\Panda-Lote2-Temp` | 4598 | 0.991 |
| `D:\Laboratorio\.codex-temp\Panda-Lote2-TodosProjetos` | 4711 | 1.155 |
| `D:\Laboratorio\.codex-temp\Panda-Lote3-Capacidades` | 536 | 0.182 |
| `D:\Laboratorio\.codex-temp\Panda-Lote3-Temp` | 4608 | 0.991 |
| `D:\Laboratorio\.codex-temp\Panda-Lote3-TodosProjetos` | 4723 | 1.156 |
| `D:\Laboratorio\.codex-temp\Panda-Lote4-AuditoriaEF` | 172 | 0.166 |
| `D:\Laboratorio\.codex-temp\Panda-Lote4-Capacidades` | 538 | 0.182 |
| `D:\Laboratorio\.codex-temp\Panda-Lote4-Temp` | 4628 | 0.993 |
| `D:\Laboratorio\.codex-temp\Panda-Lote4-TodosProjetos` | 4735 | 1.156 |
| `D:\Laboratorio\.codex-temp\Panda-Lote5-AuditoriaEF` | 174 | 0.166 |
| `D:\Laboratorio\.codex-temp\Panda-Lote5-Temp` | 4732 | 1.075 |
| `D:\Laboratorio\.codex-temp\Panda-Lote5-TodosProjetos` | 4747 | 1.156 |
| `D:\Laboratorio\.codex-temp\Panda-Lote6` | 15901 | 4.382 |
| `D:\Laboratorio\.codex-temp\Panda-Lote6-Build` | 73 | 0.083 |
| `D:\Laboratorio\.codex-temp\Panda-Lotes01-Compilacao` | 68 | 0.082 |
| `D:\Laboratorio\.codex-temp\Panda-Lotes01-Temp` | 4560 | 0.990 |
| `D:\Laboratorio\.codex-temp\Panda-Lotes01-TodosProjetos` | 4711 | 1.155 |
| **Total inventariado** | **124568** | **25.376** |

Tamanhos são lógicos; não equivalem necessariamente ao ganho físico em disco.
A contagem final pode incluir caches Python adicionais identificados separadamente.

## Resultado concluído

- **28 destinos removidos:** 20 pastas dedicadas, sete diretórios Python `__pycache__` e um arquivo de cache PowerShell.
- **124.596 arquivos inventariados**; **25,377 GiB lógicos** removidos.
- Nenhum destino bloqueado ou remanescente na verificação final.
- **2556 fontes conferidos byte a byte**, sem alteração de código.
- Índices Git do back e do front preservados; nenhum stage/commit/reset executado.
- Manifesto/DLL ativa, pacote de entrega e hashes das evidências preservados.
- Harmonia da API com Chordino, BTC e Basic Pitch prontos; gateway acessível e limites 4 GiB/172.800 s preservados.
- Nenhum dado de usuário, banco, credencial, modelo, backup ou temporário ativo do gateway removido.
- As exclusões do ModuleAnalysisCache e dos arquivos .pyc que estavam versionados ficam visíveis no diretório de trabalho para revisão Git.

### Caches adicionais removidos

| Caminho | Tipo | Arquivos |
|---|---|---:|
| `D:\Laboratorio\02-Desenvolvimento\Backend\PandaApi\Infraestrutura\Integracoes\MaestroIA\__pycache__` | pycache | 1 |
| `D:\Laboratorio\02-Desenvolvimento\Backend\PandaApi\scripts\validacao\TeoriaMusical\__pycache__` | pycache | 2 |
| `D:\Laboratorio\02-Desenvolvimento\Backend\PandaApi\scripts\validacao\UsuarioEstudo\__pycache__` | pycache | 12 |
| `D:\Laboratorio\02-Desenvolvimento\Web\Panda\Front\Panda Metaleiro\fonte-app\servico-local\__pycache__` | pycache | 4 |
| `D:\Laboratorio\02-Desenvolvimento\Web\Panda\Front\Panda Metaleiro\fonte-app\servico-local\harmonia\__pycache__` | pycache | 2 |
| `D:\Laboratorio\02-Desenvolvimento\Web\Panda\Front\Panda Metaleiro\Tools\Maestro\Maestro_IA\__pycache__` | pycache | 4 |
| `D:\Laboratorio\02-Desenvolvimento\Web\Panda\Front\Panda Metaleiro\Tools\MusicAudio\__pycache__` | pycache | 2 |
| `D:\Laboratorio\02-Desenvolvimento\Backend\PandaApi\Microsoft\Windows\PowerShell\ModuleAnalysisCache` | cache-autoload-powershell | 1 |

Auditoria: `inventario-antes.json`, `adicionais.json`, `preservacao-antes.json`,
`resultado-limpeza.json`, `verificacao-depois.json` e o script executado, em
`PandaApi/artefatos/manutencao/LimpezaCache-20261220`.
A verificação descreve o instante da conclusão; ferramentas podem recriar caches
recompiláveis em execuções futuras. O histórico interno do chat permanece.

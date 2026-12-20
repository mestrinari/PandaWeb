# Anotações pessoais — etapa 3

> Execução local atual: use o atalho **Panda Local** ou **http://localhost:8787/**.
> Gateway e PandaApi restrita iniciam ao entrar no Windows. A URI padrão da API
> no build gateway é `http://127.0.0.1:5080`. O token da conta Google é enviado
> automaticamente como Bearer; não preencher token manual para os estudos.
> Consulte [inicialização e login](INICIAR_PANDA.md). Os marcos abaixo são históricos.

A aba Anotações da Mochila está integrada à PandaApi, com login Google, múltiplas notas, autosave de 700 ms, conflitos explícitos, arquivamento, exclusão lógica e PDF. A etapa de exercícios não foi iniciada.

## Executar

Usar Node 22 e pnpm 10.34.3 conforme README. O `.env.local` ignorado contém as quatro configurações públicas Firebase (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`) e `VITE_ANOTACOES_API_URL=https://localhost:7174`. A chave privada da conta de serviço permanece somente no backend; não entra em VITE ou em arquivos públicos.

No backend, executar `dotnet build` e `./Infraestrutura/Execucao/Iniciar-Api.ps1 -Porta 7174`. No front, `pnpm dev`. A configuração já instalada usa Google habilitado e localhost autorizado. Reiniciar Vite após mudar `.env.local`.

Para testar reinício sem rede: `pnpm build`, `pnpm preview`, abrir `http://localhost:4173/anotacoes-offline/`, fazer login online e aguardar **Modo offline preparado neste navegador**. Usar sempre a mesma origem/perfil. Depois é possível fechar o navegador e reabrir essa URL sem rede. O app inteiro não é offline.

Cada rascunho é separado por projeto, URL da API e UID. Logout limpa a interface; rascunhos permanecem disponíveis ao retornar à mesma conta. Limpar os dados do site remove os rascunhos. O Firebase SDK gerencia sua persistência separadamente; tokens não entram no store de notas ou no service worker.

Sem configuração Firebase, o editor anônimo anterior permanece disponível. Seu rascunho não é automaticamente enviado a uma conta. Em produção, usar HTTPS e configurar domínio autorizado no Firebase e origem CORS na API.

## Conflitos e exportação

Ao receber conflito de versão, a interface mantém o texto local e apresenta o atual do servidor. Escolher explicitamente usar o servidor, manter o próprio texto ou criar uma cópia. Nunca há sobrescrita automática com uma versão nova.

Exportar PDF abre o diálogo Imprimir do navegador; escolher **Salvar como PDF**. A exportação não grava um registro no banco. Também é possível exportar um rascunho local.

## Verificar

```powershell
node qa/validar-anotacoes.cjs
node node_modules/vitest/vitest.mjs run --maxWorkers=1 --reporter=json --outputFile=evidencias/anotacoes-etapa3/suite-completa.json
python qa/comparar-baseline-anotacoes.py
```

O primeiro comando verifica tipos/build, sete testes específicos e 12 verificações em Chrome instalado (caminho opcional em PANDA_CHROME). Chrome e SDK são reais; os serviços remotos desse teste usam fixtures HTTP em build temporário, sem chamar o Firebase real. Preparação QA não entra no build de produção. Evidências sintéticas em `evidencias/anotacoes-etapa3/`.

A suíte geral terminou com seis falhas anteriores em Kubb e teoria, reproduzidas no baseline. O baseline também apresenta uma falha intermitente de redimensionamento. Não está totalmente verde. A validação backend separada aprovou 13 testes específicos, 28 de identidade, 19 de catálogos, 4.819 verificações teóricas e token Firebase real; nenhum dado original foi modificado.

Contrato detalhado e relatório: `D:\Laboratorio\02-Desenvolvimento\Backend\PandaApi\Documentacao\UsuarioEstudo\Integracao-Etapa-3.md` e `Validacao\UsuarioEstudo\Resultado-Etapa-3.md` no mesmo backend.

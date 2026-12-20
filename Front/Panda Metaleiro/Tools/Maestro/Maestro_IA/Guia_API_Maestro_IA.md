# Panda Metaleiro | Integração local da API com o Maestro IA

**Contrato de configuração 2.0 · Resultado 1.0 · Referência em ASP.NET Core e C# (.NET 8 ou superior)**

O ponto de entrada é `maestro_ia.py`. A API inicia um processo Python para cada execução, fornece o arquivo WAV e lê um objeto JSON de stdout. O notebook é opcional. O pacote atual não abre uma porta HTTP. As rotas e os DTOs HTTP deste guia são uma proposta para implementar no Panda. As opções da CLI e as estruturas do Python correspondem ao pacote entregue.

## 1. Preparar o ambiente local

A pasta indicada no Windows é

~~~text
D:\Laboratorio\02-Desenvolvimento\Web\Panda\Front\Panda Metaleiro\Tools\Maestro\Maestro_IA
├── maestro_ia.py
├── config.json
├── config.schema.json
├── requirements-config.txt
├── test_maestro_ia.py
└── Maestro_IA.ipynb
~~~

O Python localiza o schema ao lado do script, inclusive quando a API passa outro documento por `--config`. Confirme que a extração do ZIP não criou uma segunda subpasta Maestro_IA.

**Cenário adotado.** O backend roda no Windows e inicia o Python no WSL, pois o documento aponta para executáveis e modelos Linux. A unidade D precisa estar montada em /mnt/d. Use a distribuição e o interpretador do ambiente em que os motores estão instalados. A conta do serviço deve enxergar a mesma distribuição e ter acesso aos arquivos. Os valores Ubuntu e /caminho/do/venv/bin/python abaixo são exemplos a substituir.

### 1.1. Confirmar os caminhos

Execute no PowerShell do Windows.

~~~powershell
$root = 'D:\Laboratorio\02-Desenvolvimento\Web\Panda\Front\Panda Metaleiro\Tools\Maestro\Maestro_IA'
Get-Item -LiteralPath (Join-Path $root 'maestro_ia.py')
Get-Item -LiteralPath (Join-Path $root 'config.json')
Get-Item -LiteralPath (Join-Path $root 'config.schema.json')
wsl.exe --list --verbose
$distro = 'Ubuntu'
$linuxRoot = (wsl.exe --distribution $distro --exec wslpath -a -u $root).Trim()
$linuxRoot
~~~

No terminal WSL com o ambiente de IA ativado, descubra o interpretador e confira os arquivos do modelo.

~~~bash
python -c 'import sys; print(sys.executable); print(sys.version)'
cd '/mnt/d/Laboratorio/02-Desenvolvimento/Web/Panda/Front/Panda Metaleiro/Tools/Maestro/Maestro_IA'
python -m pip show jsonschema
ls -l /usr/local/bin/sonic-annotator /usr/local/lib/vamp
ls -l /home/mestrinari/AI-LAB/repos/BTC-ISMIR19/{btc_model.py,run_config.yaml}
ls -l /mnt/d/Laboratorio/03-Inteligencia-Artificial/Modelos/Audio/BTC/btc_model_large_voca.pt
~~~

Use Python 3.11+ pelo uso de hashlib.file_digest. Se faltar o validador, instale `python -m pip install 'jsonschema>=4.18,<5'` no ambiente correto. Os pacotes de notebook são dispensáveis para a API. A leitura de qualquer WAV exige soundfile e libsndfile. Os motores usam, conforme a seleção, NumPy, SciPy, soxr opcional, swift_f0, pesto, torch, librosa, PyYAML, basic_pitch, o runtime correspondente, os arquivos BTC e o plugin Vamp. O arquivo requirements-config.txt sozinho não instala os cinco motores.

### 1.2. Teste de ponta a ponta antes do controller

Continue na mesma sessão PowerShell. Substitua o Python e coloque um WAV conhecido no caminho de teste. O espaço em Panda Metaleiro faz parte do argumento.

~~~powershell
$python = '/caminho/do/venv/bin/python'
$base = @('--distribution', $distro, '--exec', $python, '-X', 'utf8',
          "$linuxRoot/maestro_ia.py", '--config', "$linuxRoot/config.json")
wsl.exe @base --dry-run
wsl.exe @base --mode health
wsl.exe @base --profile classical --instruments piano,violin --engines chordino,btc --dry-run
wsl.exe @base --profile classical --instruments piano,violin --engines chordino,btc --wav '/mnt/d/Laboratorio/MaestroJobs/teste.wav'
$LASTEXITCODE
~~~

O primeiro comando resolve os parâmetros sem abrir áudio. O segundo verifica a disponibilidade básica. A última chamada precisa realmente produzir os resultados dos motores solicitados. No Windows PowerShell 5.1, evite canalizar o WAV por comandos de texto. Prefira --wav.

Se o backend também estiver no WSL, inicie diretamente o interpretador Linux com os argumentos após --exec. Para Python nativo no Windows seriam necessários caminhos e binários compatíveis para todas as dependências. A simples troca do executável não converte os caminhos Linux do documento.

## 2. Configuração do backend

Exemplo de appsettings.Development.json. A pasta de trabalho dos jobs foi escolhida fora da árvore pública do frontend. Reserve espaço para WAV, resultados e arquivos temporários.

~~~json
{
  "Maestro": {
    "WindowsRoot": "D:\\Laboratorio\\02-Desenvolvimento\\Web\\Panda\\Front\\Panda Metaleiro\\Tools\\Maestro\\Maestro_IA",
    "LinuxRoot": "/mnt/d/Laboratorio/02-Desenvolvimento/Web/Panda/Front/Panda Metaleiro/Tools/Maestro/Maestro_IA",
    "WslDistribution": "Ubuntu",
    "Python": "/caminho/do/venv/bin/python",
    "WindowsJobs": "D:\\Laboratorio\\MaestroJobs",
    "LinuxJobs": "/mnt/d/Laboratorio/MaestroJobs",
    "MaxAudioBytes": 1073741824,
    "MaxRequestBytes": 1074790400,
    "MaxOptionsBytes": 65536,
    "MaxConcurrentAnalyses": 1
  }
}
~~~

Vincule a seção Maestro a IOptions e valide na inicialização. Caminhos e distribuição são string, limites de bytes são long, concorrência é int positivo. Confirme que as duas raízes de jobs apontam para a mesma pasta. A API cria um diretório por Guid no formato N e escolhe os nomes input.wav, job.json, result.json e stderr.log. O cliente não fornece caminhos, argumentos de linha de comando ou nomes de executáveis.

## 3. Contrato HTTP proposto

Para músicas longas, use um worker local e uma fila limitada. Uma execução por vez é um ponto de partida para o Ryzen 9 com 32 GB. Os 600 segundos limitam a música. A inferência pode levar mais tempo.

| Método e rota | Entrada | Resposta |
|---|---|---|
| GET /api/maestro/health | Sem corpo | 200 com HealthResult quando o diagnóstico é legível. Inspecionar cada motor |
| GET /api/maestro/catalog | Sem corpo | 200 com Catalog, carregado do documento confiável |
| POST /api/maestro/validate | application/json com AnalysisOptions | 200 com ValidationResult ou 422 com ApiError |
| POST /api/maestro/analyses | multipart/form-data com audio e options | 202 com Job e Location apontando para o job |
| GET /api/maestro/analyses/{id} | Guid | 200 com Job ou 404 |
| GET /api/maestro/analyses/{id}/result | Guid | 200 com AnalysisResult, 409 se indisponível, 404 se desconhecido |
| DELETE /api/maestro/analyses/{id} | Guid | 202 se cancelamento solicitado, 409 se já terminou, 404 se desconhecido |

### 3.1. Corpo do upload

| Parte | Tipo | Obrigatória | Regra |
|---|---|---|---|
| audio | arquivo binário WAV | Sim | Uma parte. Limitar a 1.073.741.824 bytes inclusive. Nunca codificar em base64 |
| options | texto UTF-8 contendo objeto JSON | Não | Uma parte de até 65.536 bytes. Ausência equivale a {}. Rejeitar JSON inválido |

~~~json
{
  "profile": "classical",
  "instruments": ["piano", "violin"],
  "mode": "full",
  "engines": ["chordino", "btc", "basicPitch"],
  "enginePresets": { "basicPitch": "sensitive", "btc": "default" },
  "overrides": {
    "postprocessing": { "chords": { "minDurationSeconds": 0.08 } },
    "output": { "maxPitchFramesPerEngine": null, "maxBasicPitchNotes": null }
  }
}
~~~

Neste pedido, a lista explícita aciona três motores. A faixa combinada afeta Basic Pitch. O filtro de 0,08 s é aplicado aos segmentos de acordes após a união dos contíguos iguais. A escolha de instrumentos não separa fontes, não identifica o instrumentista e não restringe diretamente Chordino ou BTC.

### 3.2. Tipos HTTP e resultados em TypeScript

Os nomes preservam a capitalização efetiva de cada contrato. Os tipos de configuração completos aparecem no apêndice. O frontend recebe somente o subconjunto aprovado pelo servidor. O catálogo deve refletir as chaves do documento ativo, inclusive novos perfis personalizados.

~~~typescript
type Engine = "swiftf0" | "pesto" | "chordino" | "btc" | "basicPitch"
type EngineOut = Exclude<Engine, "basicPitch"> | "basic_pitch"
type Mode = "tuner" | "chords" | "transcribe" | "full"
type CatalogItem = { id: string; description: string }
type Catalog = {
  configVersion: "2.0"
  profiles: CatalogItem[]
  instruments: (CatalogItem & { rangeHz: { min: number; max: number } })[]
  enginePresets: Record<Engine, CatalogItem[]>
  modes: Mode[]
  engines: Engine[]
}
type DeepPatch<T> = T extends readonly unknown[] ? T :
  T extends object ? { [K in keyof T]?: DeepPatch<T[K]> } : T

type PublicOverrides = DeepPatch<{
  pitch: Pick<PitchConfig, "minHz" | "maxHz" | "fallbackConfidence">
  preprocessing: { pitchMono: Pick<PitchMonoConfig, "strategy" | "highpass"> }
  engines: {
    swiftf0: Pick<Swiftf0Config, "minConfidence">
    pesto: Pick<PestoConfig, "minConfidence" | "timestampUnit" | "stepSizeMs">
    btc: Pick<BtcConfig, "vocabulary" | "endToleranceFrames">
    basicPitch: Omit<BasicPitchConfig, "modelPath" | "preferOnnx" | "predictArguments">
  }
  postprocessing: PostprocessingConfig
  output: Pick<OutputConfig, "maxPitchFramesPerEngine" | "maxBasicPitchNotes" | "decimals">
}>
type AnalysisOptions = {
  profile?: string
  instruments?: string[]
  mode?: Mode
  engines?: Engine[]
  enginePresets?: Partial<Record<Engine, string>>
  overrides?: PublicOverrides
}
type ValidationResult = {
  valid: true
  configVersion: "2.0"
  mode: Mode
  engines: Engine[]
  pitchRangeHz: { min: number; max: number }
}
type JobState = "Queued" | "Running" | "Completed" | "PartialSuccess" |
  "Failed" | "CancelRequested" | "Cancelled"
type ApiError = { code: string; message: string; fields?: Record<string, string[]> }
type Job = {
  id: string
  state: JobState
  createdAt: string
  startedAt: string | null
  finishedAt: string | null
  resultUrl: string | null
  error: ApiError | null
}
type HealthResult = {
  schema_version: "1.0"
  ok: boolean
  engines: Record<EngineOut, boolean>
  versions: Record<string, string>
  warnings: string[]
}
type EngineStatus = "Completed" | "Failed" | "MissingDependency" | "Skipped"
type PitchFrame = { time_s: number; hz: number; confidence: number }
type PitchResult = {
  engine: "swiftf0" | "pesto"
  median_hz: number | null
  confidence: number
  latency_ms: number
  frames: PitchFrame[]
  total_frames: number
  truncated: boolean
}
type ChordSegment = { chord: string; start: number; end: number }
type ChordinoResult = { engine: "chordino"; latency_ms: number; segments: ChordSegment[] }
type BtcResult = {
  engine: "btc"; vocabulary: "25" | "170"; latency_ms: number; segments: ChordSegment[]
}
type NoteEvent = { start: number; end: number; midi: number; note: string; amplitude: number }
type Transcription = {
  engine: "basic_pitch"; latency_ms: number; notes: NoteEvent[]
  total_notes: number; truncated: boolean
}
type AnalysisResult = {
  schema_version: "1.0"
  status: "Completed" | "PartialSuccess" | "MissingDependency" | "Failed"
  engine_status: Partial<Record<EngineOut, EngineStatus>>
  sample_rate: number
  duration_s: number
  tuner: { engines: Partial<Record<"swiftf0" | "pesto", PitchResult>> } | null
  chords: { engines: { chordino?: ChordinoResult; btc?: BtcResult } } | null
  transcription: Transcription | null
  warnings: string[]
  configuration?: EffectiveConfig
}
type CliError = {
  schema_version: "1.0"
  status: "InvalidConfiguration" | "MissingDependency" | "Failed"
  engine_status: Record<string, never>
  warnings: string[]
}
type CliOutput = HealthResult | EffectiveConfig | AnalysisResult | CliError
~~~

Job.id é UUID. Datas são strings ISO 8601 em UTC. Job.state pertence ao backend. Não existe porcentagem de progresso nativa. O CLI só emite o resultado ao fim. Devolva resultUrl quando houver um resultado integral ou parcial utilizável.

### 3.3. Exemplo de chamada pelo frontend

~~~typescript
async function enviarMusica(file: File, options: AnalysisOptions): Promise<Job> {
  const data = new FormData()
  data.append("audio", file, file.name)
  data.append("options", JSON.stringify(options))
  const response = await fetch("/api/maestro/analyses", { method: "POST", body: data })
  const body = await response.json()
  if (!response.ok) throw new Error(body.message ?? "Falha ao enviar áudio")
  return body as Job
}
~~~

O navegador define o boundary multipart. Consulte o job até atingir um estado terminal. Em Completed ou PartialSuccess, obtenha resultUrl e confira engine_status e warnings. Evite baixar os frames completos em cada consulta.

## 4. Implementação do fluxo no backend

1. **Controller** recebe o multipart. Configure o limite total de 1.074.790.400 bytes, incluindo 1 MiB para as demais partes e cabeçalhos. Alinhe Kestrel, IIS ou proxy e o leitor multipart. Conte bytes durante a cópia, mesmo sem Content-Length. Use MultipartReader para gravar o WAV em disco sem alocar um byte[] do tamanho da música. Não combine essa leitura com o binding antecipado de IFormFile. Aceite as partes em qualquer ordem.
2. **Validador** exige um arquivo, JSON válido e chaves permitidas. Limite o upload independentemente da extensão ou do MIME. O Python confirma formato, duração, canais e amostragem a partir do conteúdo. Se desejar rejeitar a duração antes de devolver 202, leia os metadados no backend com um leitor compatível com WAV, WAVEX e RF64. O dry-run não abre o WAV.
3. **Resolvedor de opções** lê um documento local confiável. Faça uma cópia por job. Aplique as regras abaixo e grave job.json em UTF-8 sem BOM. Nunca altere o config.json compartilhado. O snapshot preserva a configuração usada mesmo se um preset mudar durante a fila.
4. **Validação da CLI** executa o mesmo job.json com --dry-run. Em caso de sucesso, verifique modo, motores e limites efetivos. Retorne apenas ValidationResult ao cliente. A árvore completa contém caminhos internos.
5. **Fila** armazena o identificador e diretório do job. Use um BackgroundService com fila limitada. Retorne 202 após salvar a entrada e enfileirar. Se a fila for volátil, registre como falhos os jobs interrompidos por reinício ou persista a fila. Não retenha HttpContext, stream da requisição ou token de desconexão do POST no worker.
6. **Worker** inicia a CLI com --config e --wav. Drene stdout e stderr simultaneamente. Grave a saída em arquivo temporário e só publique o JSON após validar sua estrutura e status. Mantenha um limite operacional para logs e espaço em disco. Preserve o resultado parcial quando houver motores concluídos.
7. **Limpeza** remove o WAV e o snapshot após encerrar o processo se não houver política de retenção. Mantenha o resultado até o prazo definido no backend. Em cancelamento, aguarde o encerramento também no Linux antes de remover arquivos. Finalizar wsl.exe sozinho pode deixar o Python em execução. Para cancelamento garantido, supervisione o processo ou grupo Linux identificado pelo job. Nunca encerre a distribuição inteira.

### 4.1. Construção do job.json

| Campo do pedido | Destino no documento copiado | Ausência |
|---|---|---|
| profile | selection.profile | Preserva seleção do servidor |
| instruments | selection.instruments | Preserva seleção do servidor |
| enginePresets | Mesclar por motor em selection.enginePresets | Preserva demais presets |
| mode | overrides.execution.mode | Herda perfil e documento |
| engines | overrides.execution.engines | Herda lista explícita ou mapa do modo |
| overrides | Mesclar apenas campos públicos em overrides | Mantém ajustes locais |

As seleções são IDs exatos do catálogo. Rejeite duplicatas, nomes desconhecidos, instrumentos vazios e combinações de all com outros instrumentos. engines vazio restaura o mapeamento do modo. Ao pedir somente um modo, grave engines como [] se a intenção for garantir o mapeamento automático. Bloqueie o perfil health e qualquer modo efetivo health no endpoint de análise. O diagnóstico tem rota própria. Um preset aplicado a um motor não o ativa automaticamente.

O Python resolve defaults → perfil → presets por motor → interseção com o envelope dos instrumentos → ajustes dos instrumentos → overrides do documento → --config-json → opções CLI específicas → --set. Objetos são mesclados recursivamente. Listas e mapas constructorArguments/predictArguments são substituídos por inteiro. O menor limite grave e o maior limite agudo dos instrumentos delimitam o envelope. Ajustes conflitantes de instrumentos falham. Uma sobrescrita final de faixa pode substituir o recorte instrumental.

**Ausente e null têm efeitos distintos.** Em C#, preserve a presença de cada propriedade do patch com JsonObject.ContainsKey ou JsonElement.TryGetProperty. Clonar JsonNode com DeepClone evita compartilhar nós entre documentos. Um campo ausente herda o valor. Um null explícito substitui o valor onde o schema admite null. Não ignore null ao serializar o snapshot. Para campos desconhecidos, rejeite o pedido antes da mesclagem. Restrinja os mapas nativos, os caminhos, o YAML, os executáveis, as opções de recurso e input ao documento local. Um perfil ou preset editado localmente precisa ser confiável, pois também pode alterar esses caminhos.

Para análise, force overrides.input.wavPath = null e overrides.output.includeConfiguration = false. O argumento --wav tem precedência. Reaplique os limites administrativos da API no snapshot após os ajustes. Para stdin, omita --wav, mantenha wavPath efetivo nulo, escreva os bytes em StandardInput.BaseStream e feche o fluxo para sinalizar EOF. Para 1 GiB, prefira o arquivo local já recebido pelo controller.

### 4.2. Exemplo C# do adaptador de processo

O trecho concentra a fronteira com a CLI. Recebe somente caminhos gerados pelo servidor. O chamador cria o diretório, prepara job.json e input.wav, verifica o resultado e cuida da retenção. Use um diretório novo por job. A função usa um arquivo de saída diferente por operação. O token representa interrupção do worker. A supervisão Linux para cancelamento confirmado continua sob responsabilidade do backend.

~~~csharp
using System.Diagnostics;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;

public sealed record MaestroOptions(
    string WindowsRoot, string LinuxRoot, string WslDistribution, string Python,
    string WindowsJobs, string LinuxJobs, long MaxAudioBytes, long MaxRequestBytes,
    long MaxOptionsBytes, int MaxConcurrentAnalyses);

public enum MaestroAction { Health, Validate, Analyze }
public sealed record ProcessResult(int ExitCode, string JsonPath, string LogPath);

public static class MaestroProcess
{
    public static async Task<ProcessResult> RunAsync(
        MaestroOptions options, Guid jobId, MaestroAction action, CancellationToken ct)
    {
        var key = jobId.ToString("N");
        var folder = Path.Combine(options.WindowsJobs, key);
        Directory.CreateDirectory(folder);
        var linux = $"{options.LinuxJobs.TrimEnd('/')}/{key}";
        var root = options.LinuxRoot.TrimEnd('/');
        var file = Path.Combine(folder, $"{action}.stdout.tmp");
        var log = Path.Combine(folder, $"{action}.stderr.log");
        var start = new ProcessStartInfo
        {
            FileName = "wsl.exe",
            WorkingDirectory = options.WindowsRoot,
            UseShellExecute = false, CreateNoWindow = true,
            RedirectStandardInput = true, RedirectStandardOutput = true,
            RedirectStandardError = true
        };
        void Add(params string[] args)
        {
            foreach (var arg in args) start.ArgumentList.Add(arg);
        }
        Add("--distribution", options.WslDistribution, "--exec", options.Python,
            "-X", "utf8", $"{root}/maestro_ia.py", "--config",
            action == MaestroAction.Health ? $"{root}/config.json" : $"{linux}/job.json");
        switch (action)
        {
            case MaestroAction.Health: Add("--mode", "health"); break;
            case MaestroAction.Validate: Add("--dry-run"); break;
            case MaestroAction.Analyze: Add("--wav", $"{linux}/input.wav"); break;
            default: throw new ArgumentOutOfRangeException(nameof(action));
        }

        await using var output = new FileStream(file, FileMode.Create, FileAccess.Write,
            FileShare.None, 65536, useAsync: true);
        await using var errors = new FileStream(log, FileMode.Create, FileAccess.Write,
            FileShare.Read, 65536, useAsync: true);
        using var process = new Process { StartInfo = start };
        ct.ThrowIfCancellationRequested();
        if (!process.Start()) throw new InvalidOperationException("Falha ao iniciar WSL.");
        process.StandardInput.Close();
        void Stop()
        {
            try { if (!process.HasExited) process.Kill(entireProcessTree: true); }
            catch (InvalidOperationException) { /* O processo já terminou. */ }
        }
        async Task DrainAsync(Stream source, Stream destination)
        {
            try { await source.CopyToAsync(destination, 65536, ct); }
            catch { Stop(); throw; }
        }
        using var cancellation = ct.Register(Stop);
        var stdout = DrainAsync(process.StandardOutput.BaseStream, output);
        var stderr = DrainAsync(process.StandardError.BaseStream, errors);
        await Task.WhenAll(stdout, stderr, process.WaitForExitAsync());
        ct.ThrowIfCancellationRequested();
        return new ProcessResult(process.ExitCode, file, log);
    }
}
~~~

Cada item de ArgumentList corresponde a um argumento inteiro. Não inclua aspas manuais em torno dos caminhos e não monte uma string de shell. O uso de streams evita manter o WAV e todo o stdout simultaneamente na memória. Trate falhas de início, acesso, disco cheio e falha de encerramento no worker. Leia o JSON mesmo com código diferente de zero. Mova Analyze.stdout.tmp para result.json somente após validar o resultado.

### 4.3. DTOs C# para a fronteira da API

Use os namespaces do exemplo anterior. Os tipos de configuração integral são gerados no apêndice. Use JsonSerializerDefaults.Web para o HTTP e JsonNamingPolicy.SnakeCaseLower para a saída Python. As chaves dos dicionários precisam manter seus nomes originais. O resultado do dry-run usa camelCase. Não aplique snake_case à árvore configuration aninhada.

~~~csharp
public sealed record AnalysisOptions(
    string? Profile = null, string[]? Instruments = null, string? Mode = null,
    string[]? Engines = null, Dictionary<string, string>? EnginePresets = null,
    JsonObject? Overrides = null);
public sealed record ApiError(string Code, string Message, Dictionary<string, string[]>? Fields = null);
public sealed record Job(Guid Id, string State, DateTimeOffset CreatedAt,
    DateTimeOffset? StartedAt, DateTimeOffset? FinishedAt, string? ResultUrl, ApiError? Error);
public sealed record RangeHz(double Min, double Max);
public sealed record ValidationResult(bool Valid, string ConfigVersion, string Mode,
    string[] Engines, RangeHz PitchRangeHz);
public sealed record CatalogItem(string Id, string Description);
public sealed record InstrumentItem(string Id, string Description, RangeHz RangeHz);
public sealed record Catalog(string ConfigVersion, CatalogItem[] Profiles,
    InstrumentItem[] Instruments, Dictionary<string, CatalogItem[]> EnginePresets,
    string[] Modes, string[] Engines);
public sealed record HealthResult(string SchemaVersion, bool Ok,
    Dictionary<string, bool> Engines, Dictionary<string, string> Versions, string[] Warnings);
public sealed record CliError(string SchemaVersion, string Status,
    Dictionary<string, string> EngineStatus, string[] Warnings);
public sealed record PitchFrame(double TimeS, double Hz, double Confidence);
public sealed record PitchResult(string Engine, double? MedianHz, double Confidence,
    double LatencyMs, PitchFrame[] Frames, long TotalFrames, bool Truncated);
public sealed record ChordSegment(string Chord, double Start, double End);
public sealed record ChordResult(string Engine, double LatencyMs,
    ChordSegment[] Segments, string? Vocabulary = null);
public sealed record EngineGroup<T>(Dictionary<string, T> Engines);
public sealed record NoteEvent(double Start, double End, int Midi, string Note, double Amplitude);
public sealed record Transcription(string Engine, double LatencyMs, NoteEvent[] Notes,
    long TotalNotes, bool Truncated);
public sealed record AnalysisResult(string SchemaVersion, string Status,
    Dictionary<string, string> EngineStatus, int SampleRate, double DurationS,
    EngineGroup<PitchResult>? Tuner, EngineGroup<ChordResult>? Chords,
    Transcription? Transcription, string[] Warnings, JsonElement? Configuration = null);

public static class MaestroJson
{
    public static readonly JsonSerializerOptions Web = new(JsonSerializerDefaults.Web)
    {
        UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow,
        PropertyNameCaseInsensitive = false,
        NumberHandling = JsonNumberHandling.Strict
    };
    public static readonly JsonSerializerOptions Python = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower
    };
    public static EffectiveConfig? ReadConfiguration(AnalysisResult result) =>
        result.Configuration?.Deserialize<EffectiveConfig>(Web);
}
~~~

Os tipos C# usam string para IDs, enums de fio e estados. Valide os valores com as uniões TypeScript e o catálogo. Para rejeitar null em opções HTTP explicitamente presentes, examine o objeto original antes de desserializar. Em overrides aplique a lista pública recursivamente. O record por si só não valida domínios, obrigatoriedade, JSON duplicado ou combinações entre campos. Publique o JSON validado com seus nomes originais. Se reserializar com os padrões Web, os nomes de saída mudarão para camelCase.

## 5. Como interpretar stdout e o código de saída

| Operação ou situação | Código | Corpo e ação |
|---|---:|---|
| --dry-run válido | 0 | EffectiveConfig sem envelope. Verificar execution.mode, engines, enginesByMode e limites |
| --mode health | 0 | HealthResult. ok significa pelo menos um motor disponível, inclusive quando outros faltam. Pode retornar ok=false com código 0 |
| Todos os motores pedidos concluídos | 0 | AnalysisResult com Completed |
| Pelo menos um concluiu e outro falhou | 0 | AnalysisResult com PartialSuccess. Preservar os grupos disponíveis |
| Nenhum concluiu | 1 | AnalysisResult com Failed ou MissingDependency e detalhes por motor |
| Falha antes da análise | 1 | CliError com Failed ou MissingDependency, sem sample_rate |
| Configuração rejeitada pelo resolvedor | 2 | CliError com InvalidConfiguration |
| Argumento inválido para argparse | 2 | Pode haver apenas stderr, sem JSON |
| WSL indisponível, crash ou saída contaminada | variável | Falha de integração. Não inventar status musical |

Use a operação esperada e a presença de propriedades. Primeiro reconheça erro com status e ausência de sample_rate. Para diagnóstico exija ok e engines. Para validação exija execution e input. Para análise exija sample_rate, duration_s e engine_status. Verifique a versão 1.0 nos envelopes. Se o documento estiver vazio, tiver mais de um JSON, status inesperado ou divergir da operação, registre a falha de protocolo. Evite classificar apenas pelo exit code.

Os resultados contêm apenas os motores bem-sucedidos em cada grupo. Um grupo ausente de resultados vem como null. Motores não selecionados são omitidos de engine_status. Skipped indica que o fluxo parou após uma falha. No pitch, a mediana e a confiança média usam todos os frames válidos antes da redução. Sem frames, median_hz é null e confidence é 0. O limite zero esvazia a lista exportada. Null remove o limite. Em Basic Pitch o limite preserva as primeiras notas cronológicas. Compare total_frames ou total_notes com a lista e truncated.

A unidade de time_s, start, end e duration_s é segundo. latency_ms é milissegundo por motor. sample_rate é a taxa original em Hz. MIDI é inteiro entre 0 e 127. O campo note é o nome textual calculado. amplitude é o valor numérico retornado pelo modelo. chord pode representar um rótulo, N ou notas unidas por + no modo chordnotes. vocabulary existe em BTC como string. As saídas de confiança de modelos diferentes não são diretamente comparáveis.

### Exemplo sintético de resultado parcial

~~~json
{
  "schema_version": "1.0",
  "status": "PartialSuccess",
  "engine_status": { "chordino": "Completed", "btc": "MissingDependency" },
  "sample_rate": 48000,
  "duration_s": 1.5,
  "tuner": null,
  "chords": {
    "engines": {
      "chordino": {
        "engine": "chordino",
        "latency_ms": 153.4,
        "segments": [
          { "chord": "C", "start": 0.0, "end": 0.4 },
          { "chord": "G", "start": 0.4, "end": 1.5 }
        ]
      }
    }
  },
  "transcription": null,
  "warnings": ["btc: checkpoint ausente"]
}
~~~

### Falhas HTTP propostas

| HTTP | Uso sugerido |
|---:|---|
| 400 | Multipart incompleto, JSON ilegível ou campos duplicados |
| 413 | Excesso de bytes do corpo, arquivo ou options |
| 415 | Formato de áudio não aceito |
| 422 | Perfil, instrumento, parâmetro, duração ou combinação inválida detectada antes do aceite |
| 429 | Fila local cheia |
| 503 | Runtime necessário indisponível antes do processamento |
| 502 | Resposta inválida do processo em operação síncrona |

Depois do aceite 202, reporte falhas pelo Job.state e Job.error. Não há como mudar o HTTP do POST já concluído. O Python não fornece códigos granulares para cada erro de leitura de áudio. Evite mapear texto livre de warnings para status HTTP. Registre detalhes internos com o ID do job e remova caminhos sensíveis de warnings antes de expor o resultado se necessário.

## 6. Referência da linha de comando

| Argumento | Tipo | Comportamento |
|---|---|---|
| --config | caminho Linux | Documento completo, padrão config.json ao lado do script |
| --profile | string | ID do perfil global |
| --instruments | CSV | IDs de instrumentos, sem espaços em torno dos separadores de preferência |
| --engine-preset | motor=ID | Repetível, último por motor prevalece |
| --mode | health, tuner, chords, transcribe ou full | Substitui modo, preservando eventual lista explícita |
| --engines | CSV | Lista explícita. basic_pitch e basicPitch são aliases na CLI |
| --wav | caminho Linux | Abre arquivo local. Sem caminho efetivo, lê stdin até EOF |
| --btc-repo, --btc-checkpoint | caminhos Linux | Arquivos administrados no servidor |
| --sonic-annotator, --vamp-path | caminhos Linux | Executável e plugins |
| --config-json | objeto JSON | Patch da árvore efetiva ou objeto legado plano. Não misturar formatos |
| --set | caminho.pontuado=valorJSON | Repetível. Maior precedência. Strings exigem aspas JSON |
| --dry-run | flag | Valida e devolve a árvore efetiva antes de health e da análise |

O contrato recomendado usa --config com um snapshot por job. --config-json não recebe o documento com selection, profiles e defaults. Se o backend antigo usa o formato plano, a tabela de migração abaixo indica os equivalentes. chordino_output aceita simplechord ou chordnotes e a CLI expande o ID do plugin.

### Mapeamento legado

| Chave antiga | Caminho atual |
|---|---|
| `enable_highpass` | `preprocessing.pitchMono.highpass.enabled` |
| `highpass_cutoff_hz` | `preprocessing.pitchMono.highpass.cutoffHz` |
| `highpass_order` | `preprocessing.pitchMono.highpass.order` |
| `min_pitch_hz` | `pitch.minHz` |
| `max_pitch_hz` | `pitch.maxHz` |
| `swiftf0_confidence` | `engines.swiftf0.minConfidence` |
| `pesto_confidence` | `engines.pesto.minConfidence` |
| `pesto_step_size_ms` | `engines.pesto.stepSizeMs` |
| `merge_consecutive_chords` | `postprocessing.chords.mergeConsecutive` |
| `chordino_output` | `engines.chordino.outputId` |
| `btc_vocabulary` | `engines.btc.vocabulary` |
| `btc_end_tolerance_frames` | `engines.btc.endToleranceFrames` |
| `basic_pitch_onset` | `engines.basicPitch.onsetThreshold` |
| `basic_pitch_frame` | `engines.basicPitch.frameThreshold` |
| `basic_pitch_min_note_ms` | `engines.basicPitch.minNoteLengthMs` |
| `basic_pitch_melodia_trick` | `engines.basicPitch.melodiaTrick` |
| `basic_pitch_min_freq` | `engines.basicPitch.minFrequencyHz` |
| `basic_pitch_max_freq` | `engines.basicPitch.maxFrequencyHz` |
| `basic_pitch_multiple_pitch_bends` | `engines.basicPitch.multiplePitchBends` |

## 7. Catálogo inicial de seleções

Os nomes abaixo foram extraídos de config.json. A API deve ler o arquivo em uso para que novos blocos apareçam sem recompilação. O padrão é maximum_detail, instruments igual a ["all"] e preset default em cada motor.

### Perfis

| ID | Aplicação |
|---|---|
| `maximum_detail` | Análise completa, sem truncar eventos; prioriza informação, não velocidade. |
| `strict` | Menos falsos positivos; notas e pitch mais exigentes. |
| `sensitive` | Aumenta sensibilidade para notas fracas e curtas; pode aumentar falsos positivos. |
| `classical` | Música clássica: não descarta acordes curtos e preserva extensão ampla. |
| `rock` | Rock: ataques mais evidentes; faixa ampla, incluindo baixos graves. |
| `piano` | Piano acústico: ponto de partida para comparar com o perfil sensível. |
| `pitch_only` | Executa somente os dois estimadores monofônicos. |
| `chords_only` | Executa somente Chordino e BTC. |
| `notes_only` | Executa somente Basic Pitch. |
| `health` | Verifica dependências e caminhos, sem áudio. |

### Instrumentos e faixas aproximadas

| ID | Mínimo Hz | Máximo Hz | Aplicação |
|---|---:|---:|---|
| `all` | 20.0 | 5000.0 | Sem restrição extra de extensão nem separação de fontes. |
| `piano` | 27.5 | 4186.01 | Piano de 88 teclas A0–C8. |
| `guitar` | 60.0 | 1500.0 | Guitarra/violão com margem para afinações e registros agudos. |
| `electric_bass` | 28.0 | 600.0 | Baixo elétrico, incluindo quinta corda Si0. |
| `double_bass` | 30.0 | 600.0 | Contrabaixo acústico, incluindo extensões graves. |
| `violin` | 190.0 | 4200.0 | Violino; margem para notas agudas. |
| `viola` | 125.0 | 2500.0 | Viola; extensão aproximada com margem. |
| `cello` | 60.0 | 1500.0 | Violoncelo; extensão aproximada com margem. |
| `flute` | 250.0 | 2500.0 | Flauta transversal; extensão aproximada com margem. |
| `piccolo` | 500.0 | 5000.0 | Flautim; extensão aproximada com margem. |
| `clarinet` | 140.0 | 2200.0 | Clarinete; frequências sonoras aproximadas, não transpostas. |
| `saxophone` | 60.0 | 1800.0 | Saxofones; extensão combinada aproximada. |
| `trumpet` | 150.0 | 1800.0 | Trompete; extensão sonora aproximada. |
| `trombone` | 45.0 | 900.0 | Trombone; extensão aproximada. |
| `tuba` | 25.0 | 550.0 | Tuba; extensão aproximada. |
| `voice_bass` | 60.0 | 450.0 | Voz grave; margem para extensão individual. |
| `voice_tenor` | 100.0 | 650.0 | Voz tenor; margem para extensão individual. |
| `voice_alto` | 150.0 | 850.0 | Voz contralto; margem para extensão individual. |
| `voice_soprano` | 220.0 | 1300.0 | Voz soprano; margem para extensão individual. |
| `organ` | 20.0 | 5000.0 | Órgão; extensão muito ampla; modelo pode não cobrir extremos. |
| `synth` | 20.0 | 5000.0 | Sintetizador; extensão ampla. |
| `mixed` | 20.0 | 5000.0 | Conjunto polifônico; não restringe por instrumento. |

### Presets por motor

| Motor | ID | Aplicação |
|---|---|---|
| swiftf0 | `default` | Mantém o perfil global. |
| swiftf0 | `sensitive` | Confiança mínima menor. |
| swiftf0 | `strict` | Confiança mínima maior. |
| swiftf0 | `native` | Parâmetros de confiança compartilhados. |
| pesto | `default` | Mantém o perfil global e passo nativo. |
| pesto | `sensitive` | Aceita estimativas menos confiáveis. |
| pesto | `strict` | Aceita apenas estimativas mais confiáveis. |
| pesto | `step_10ms` | Passo explícito, se aceito pela versão instalada. |
| pesto | `step_5ms` | Passo experimental; exige suporte na versão instalada. |
| pesto | `timestamps_ms` | Força unidade ms quando confirmada. |
| pesto | `timestamps_s` | Força unidade s quando confirmada. |
| chordino | `default` | Mantém o perfil global. |
| chordino | `chord_labels` | Rótulos harmônicos. |
| chordino | `chord_notes` | Agrupa notas MIDI do output, se a versão do plugin o oferecer. |
| chordino | `bounded` | Timeout de duas horas. |
| btc | `default` | Usa YAML e pesos originais. |
| btc | `large_170` | Vocabulário 170; requer checkpoint compatível. |
| btc | `small_25` | Vocabulário 25; requer alterar caminho para pesos compatíveis. |
| basicPitch | `default` | Mantém o perfil global. |
| basicPitch | `sensitive` | Mais notas curtas e fracas. |
| basicPitch | `strict` | Reduz ataques espúrios, com risco de omissões. |
| basicPitch | `piano` | Preset experimental de piano do código recebido. |
| basicPitch | `native_thresholds` | Valores próximos dos limiares originais descritos no código. |

## 8. Apêndice de tipagem integral

As declarações abaixo cobrem os 90 campos terminais. A configuração efetiva é o objeto devolvido pelo dry-run. O documento persistido inclui a seleção, os catálogos e os patches. O schema é a referência de validação de tipos e limites. O resolvedor Python também verifica regras entre propriedades.

### 8.1. TypeScript do documento e da configuração efetiva

Combine este bloco com os tipos da seção 3.2.

~~~typescript
type EffectiveConfig = {
  execution: ExecutionConfig
  input: InputConfig
  preprocessing: PreprocessingConfig
  pitch: PitchConfig
  engines: EnginesConfig
  postprocessing: PostprocessingConfig
  output: OutputConfig
}
type ExecutionConfig = {
  mode: "health" | "tuner" | "chords" | "transcribe" | "full"
  engines: ("swiftf0" | "pesto" | "chordino" | "btc" | "basicPitch")[]
  enginesByMode: EnginesByModeConfig
  device: "cpu"
  cpuThreads: number | null
  continueOnEngineFailure: boolean
}
type EnginesByModeConfig = {
  health: ("swiftf0" | "pesto" | "chordino" | "btc" | "basicPitch")[]
  tuner: ("swiftf0" | "pesto" | "chordino" | "btc" | "basicPitch")[]
  chords: ("swiftf0" | "pesto" | "chordino" | "btc" | "basicPitch")[]
  transcribe: ("swiftf0" | "pesto" | "chordino" | "btc" | "basicPitch")[]
  full: ("swiftf0" | "pesto" | "chordino" | "btc" | "basicPitch")[]
}
type InputConfig = {
  wavPath: string | null
  maxDurationSeconds: number
  maxBytes: number
  maxSampleRateHz: number
  maxChannels: number
  readBufferBytes: number
  tempDirectory: string | null
  allowedFormats: ("WAV" | "WAVEX" | "RF64")[]
}
type PreprocessingConfig = {
  pitchMono: PitchMonoConfig
}
type PitchMonoConfig = {
  strategy: "mean" | "left" | "right"
  highpass: HighpassConfig
  resampling: ResamplingConfig
}
type HighpassConfig = {
  enabled: boolean
  cutoffHz: number
  order: number
  minimumSamples: number
  minimumSampleRateFactor: number
}
type ResamplingConfig = {
  soxrQuality: "QQ" | "LQ" | "MQ" | "HQ" | "VHQ"
  allowScipyFallback: boolean
}
type PitchConfig = {
  minHz: number
  maxHz: number
  fallbackConfidence: number
  chunking: ChunkingConfig
}
type ChunkingConfig = {
  enabled: boolean
  coreSeconds: number
  overlapSeconds: number
}
type EnginesConfig = {
  swiftf0: Swiftf0Config
  pesto: PestoConfig
  chordino: ChordinoConfig
  btc: BtcConfig
  basicPitch: BasicPitchConfig
}
type Swiftf0Config = {
  sampleRateHz: 16000
  minConfidence: number | null
  constructorArguments: Record<string, unknown>
}
type PestoConfig = {
  minConfidence: number | null
  timestampUnit: "auto" | "ms" | "s"
  timestampAutoFactor: number
  stepSizeMs: number | null
  predictArguments: Record<string, unknown>
}
type ChordinoConfig = {
  executable: string
  vampPath: string
  pluginId: string
  outputId: string
  healthTimeoutSeconds: number | null
  analysisTimeoutSeconds: number | null
  chordNotesGroupingDecimals: number
}
type BtcConfig = {
  repositoryPath: string
  checkpointPath: string
  yamlFilename: string
  vocabulary: "auto" | "25" | "170"
  largeVocabularyMarker: string
  largeVocabularyClasses: 170
  smallVocabularyClasses: 25
  device: "cpu"
  cqtLogEpsilon: number
  paddingValue: number
  endToleranceFrames: number
  yamlOverrides: YamlOverridesConfig
}
type YamlOverridesConfig = {
  sampleRateHz: number | null
  hopLengthSamples: number | null
  binsPerOctave: number | null
  nBins: number | null
  framesPerBlock: number | null
}
type BasicPitchConfig = {
  modelPath: string | null
  preferOnnx: boolean
  onsetThreshold: number
  frameThreshold: number
  minNoteLengthMs: number
  melodiaTrick: boolean
  minFrequencyHz: number | null
  maxFrequencyHz: number | null
  multiplePitchBends: boolean
  predictArguments: Record<string, unknown>
}
type PostprocessingConfig = {
  chords: ChordsConfig
  notes: NotesConfig
}
type ChordsConfig = {
  noChordLabel: string
  mergeConsecutive: boolean
  minDurationSeconds: number
  clipToAudioDuration: boolean
}
type NotesConfig = {
  clipToAudioDuration: boolean
}
type OutputConfig = {
  schemaVersion: "1.0"
  maxPitchFramesPerEngine: number | null
  maxBasicPitchNotes: number | null
  midiNoteNames: string[]
  decimals: DecimalsConfig
  includeConfiguration: boolean
}
type DecimalsConfig = {
  pitchTime: number
  frequencyHz: number
  confidence: number
  segmentTime: number
  noteAmplitude: number
  audioDuration: number
  latencyMs: number
}
type Block<T> = { description: string; overrides: DeepPatch<T> }
type MaestroDocument = {
  configVersion: "2.0"
  selection: { profile: string; instruments: string[]; enginePresets: Record<Engine, string> }
  defaults: EffectiveConfig
  profiles: Record<string, Block<EffectiveConfig>>
  instruments: Record<string, Block<EffectiveConfig> & { rangeHz: { min: number; max: number } }>
  enginePresets: { [K in Engine]: Record<string, Block<EnginesConfig[K]>> }
  overrides: DeepPatch<EffectiveConfig>
}
~~~

### 8.2. C# do documento e da configuração efetiva

Use os namespaces da seção 4.2 e MaestroJson.Web. Os mapas de patches são JsonObject para preservar a distinção entre herança e null. Valide o snapshot completo com --dry-run antes de executar. A convenção camelCase traduz os nomes de parâmetros PascalCase nos nomes de fio.

~~~csharp
public sealed record Selection(string Profile, string[] Instruments, Dictionary<string,string> EnginePresets);
public sealed record ConfigBlock(string Description, JsonObject Overrides);
public sealed record InstrumentBlock(string Description, RangeHz RangeHz, JsonObject Overrides);
public sealed record MaestroDocument(string ConfigVersion, Selection Selection,
    EffectiveConfig Defaults, Dictionary<string,ConfigBlock> Profiles,
    Dictionary<string,InstrumentBlock> Instruments,
    Dictionary<string,Dictionary<string,ConfigBlock>> EnginePresets, JsonObject Overrides);

public sealed record EffectiveConfig(
    ExecutionConfig Execution,
    InputConfig Input,
    PreprocessingConfig Preprocessing,
    PitchConfig Pitch,
    EnginesConfig Engines,
    PostprocessingConfig Postprocessing,
    OutputConfig Output);
public sealed record ExecutionConfig(
    string Mode,
    string[] Engines,
    EnginesByModeConfig EnginesByMode,
    string Device,
    int? CpuThreads,
    bool ContinueOnEngineFailure);
public sealed record EnginesByModeConfig(
    string[] Health,
    string[] Tuner,
    string[] Chords,
    string[] Transcribe,
    string[] Full);
public sealed record InputConfig(
    string? WavPath,
    double MaxDurationSeconds,
    long MaxBytes,
    int MaxSampleRateHz,
    int MaxChannels,
    int ReadBufferBytes,
    string? TempDirectory,
    string[] AllowedFormats);
public sealed record PreprocessingConfig(
    PitchMonoConfig PitchMono);
public sealed record PitchMonoConfig(
    string Strategy,
    HighpassConfig Highpass,
    ResamplingConfig Resampling);
public sealed record HighpassConfig(
    bool Enabled,
    double CutoffHz,
    int Order,
    int MinimumSamples,
    double MinimumSampleRateFactor);
public sealed record ResamplingConfig(
    string SoxrQuality,
    bool AllowScipyFallback);
public sealed record PitchConfig(
    double MinHz,
    double MaxHz,
    double FallbackConfidence,
    ChunkingConfig Chunking);
public sealed record ChunkingConfig(
    bool Enabled,
    double CoreSeconds,
    double OverlapSeconds);
public sealed record EnginesConfig(
    Swiftf0Config Swiftf0,
    PestoConfig Pesto,
    ChordinoConfig Chordino,
    BtcConfig Btc,
    BasicPitchConfig BasicPitch);
public sealed record Swiftf0Config(
    int SampleRateHz,
    double? MinConfidence,
    Dictionary<string, JsonElement> ConstructorArguments);
public sealed record PestoConfig(
    double? MinConfidence,
    string TimestampUnit,
    double TimestampAutoFactor,
    double? StepSizeMs,
    Dictionary<string, JsonElement> PredictArguments);
public sealed record ChordinoConfig(
    string Executable,
    string VampPath,
    string PluginId,
    string OutputId,
    int? HealthTimeoutSeconds,
    int? AnalysisTimeoutSeconds,
    int ChordNotesGroupingDecimals);
public sealed record BtcConfig(
    string RepositoryPath,
    string CheckpointPath,
    string YamlFilename,
    string Vocabulary,
    string LargeVocabularyMarker,
    int LargeVocabularyClasses,
    int SmallVocabularyClasses,
    string Device,
    double CqtLogEpsilon,
    double PaddingValue,
    double EndToleranceFrames,
    YamlOverridesConfig YamlOverrides);
public sealed record YamlOverridesConfig(
    int? SampleRateHz,
    int? HopLengthSamples,
    int? BinsPerOctave,
    int? NBins,
    int? FramesPerBlock);
public sealed record BasicPitchConfig(
    string? ModelPath,
    bool PreferOnnx,
    double OnsetThreshold,
    double FrameThreshold,
    double MinNoteLengthMs,
    bool MelodiaTrick,
    double? MinFrequencyHz,
    double? MaxFrequencyHz,
    bool MultiplePitchBends,
    Dictionary<string, JsonElement> PredictArguments);
public sealed record PostprocessingConfig(
    ChordsConfig Chords,
    NotesConfig Notes);
public sealed record ChordsConfig(
    string NoChordLabel,
    bool MergeConsecutive,
    double MinDurationSeconds,
    bool ClipToAudioDuration);
public sealed record NotesConfig(
    bool ClipToAudioDuration);
public sealed record OutputConfig(
    string SchemaVersion,
    long? MaxPitchFramesPerEngine,
    long? MaxBasicPitchNotes,
    string[] MidiNoteNames,
    DecimalsConfig Decimals,
    bool IncludeConfiguration);
public sealed record DecimalsConfig(
    int PitchTime,
    int FrequencyHz,
    int Confidence,
    int SegmentTime,
    int NoteAmplitude,
    int AudioDuration,
    int LatencyMs);
~~~

### 8.3. Dicionário completo dos campos

Os padrões abaixo pertencem a defaults antes da aplicação de perfis. Os mapas de argumentos nativos admitem chaves adicionais conforme a versão instalada. O servidor deve manter esses mapas sob controle local. As propriedades const são invariantes. Mudá-las exige revisar o contrato, o modelo ou o executor.


#### execution

| Caminho | Tipo e limites | Padrão | Uso |
|---|---|---|---|
| `execution.mode` | health, tuner, chords, transcribe, full | `"full"` | Modo automático de seleção de motores. health não executa inferência. |
| `execution.engines` | lista de swiftf0, pesto, chordino, btc, basicPitch únicos | `[]` | Lista explícita; vazia usa enginesByMode. A execução segue a ordem canônica e é sequencial. |
| `execution.enginesByMode.health` | lista de swiftf0, pesto, chordino, btc, basicPitch únicos | `[]` | Motores selecionados para o modo indicado. |
| `execution.enginesByMode.tuner` | lista de swiftf0, pesto, chordino, btc, basicPitch únicos | `["swiftf0", "pesto"]` | Motores selecionados para o modo indicado. |
| `execution.enginesByMode.chords` | lista de swiftf0, pesto, chordino, btc, basicPitch únicos | `["chordino", "btc"]` | Motores selecionados para o modo indicado. |
| `execution.enginesByMode.transcribe` | lista de swiftf0, pesto, chordino, btc, basicPitch únicos | `["basicPitch"]` | Motores selecionados para o modo indicado. |
| `execution.enginesByMode.full` | lista de swiftf0, pesto, chordino, btc, basicPitch únicos | `["swiftf0", "pesto", "chordino", "btc", "basicPitch"]` | Motores selecionados para o modo indicado. |
| `execution.device` | fixo em "cpu" | `"cpu"` | CPU fixa, não habilita execução GPU. |
| `execution.cpuThreads` | integer ≥ 1 ou null | `null` | Limite de threads de PyTorch/variáveis OMP e MKL; null usa a configuração nativa. Não controla todos os runtimes. |
| `execution.continueOnEngineFailure` | boolean | `true` | True permite resultado parcial; false marca motores restantes como Skipped. |

#### input

| Caminho | Tipo e limites | Padrão | Uso |
|---|---|---|---|
| `input.wavPath` | string comprimento ≥ 1 ou null | `null` | Caminho local; null recebe WAV via stdin. Pode ser sobrescrito pela CLI. |
| `input.maxDurationSeconds` | number ≤ 600 > 0 | `600` | Duração máxima real, em segundos; validada para arquivo e stdin. Máximo de projeto: 600. |
| `input.maxBytes` | integer ≥ 1 | `1073741824` | Limite de bytes do arquivo ou stdin, incluindo cabeçalho. 1 GiB suporta 600 s, 192 kHz, 2 canais, 32 bits. |
| `input.maxSampleRateHz` | integer ≥ 1 | `192000` | Maior taxa de amostragem WAV aceita; não é a taxa interna dos modelos. |
| `input.maxChannels` | integer ≥ 1 | `2` | Número máximo de canais de entrada. |
| `input.readBufferBytes` | integer ≥ 1024 ≤ 16777216 | `65536` | Tamanho dos blocos de transferência stdin para o WAV temporário, em bytes. |
| `input.tempDirectory` | string comprimento ≥ 1 ou null | `null` | Diretório temporário; null usa o padrão do sistema. |
| `input.allowedFormats` | lista de WAV, WAVEX, RF64 únicos · não vazia | `["WAV", "WAVEX", "RF64"]` | Formatos soundfile permitidos; não inclui MP3, FLAC etc. |

#### preprocessing

| Caminho | Tipo e limites | Padrão | Uso |
|---|---|---|---|
| `preprocessing.pitchMono.strategy` | mean, left, right | `"mean"` | Downmix para SwiftF0 e PESTO; mean pode atenuar conteúdo fora de fase, left/right selecionam canal, right usa mono se houver apenas um. |
| `preprocessing.pitchMono.highpass.enabled` | boolean | `false` | Filtro passa-altas somente nos motores de pitch. Desativado para preservar fundamentais graves. |
| `preprocessing.pitchMono.highpass.cutoffHz` | number > 0 | `25.0` | Corte do passa-altas em Hz. |
| `preprocessing.pitchMono.highpass.order` | integer ≥ 1 ≤ 12 | `4` | Ordem Butterworth; maior ordem aumenta seletividade e exigência de extensão. |
| `preprocessing.pitchMono.highpass.minimumSamples` | integer ≥ 0 | `32` | Mínimo de amostras do sinal; também valida padlen real. |
| `preprocessing.pitchMono.highpass.minimumSampleRateFactor` | number > 2 | `2.5` | Margem entre taxa de amostragem e corte; deve ser maior que 2. |
| `preprocessing.pitchMono.resampling.soxrQuality` | QQ, LQ, MQ, HQ, VHQ | `"VHQ"` | Qualidade da reamostragem SwiftF0 quando soxr está disponível. VHQ prioriza qualidade de reamostragem, não garante melhor reconhecimento. |
| `preprocessing.pitchMono.resampling.allowScipyFallback` | boolean | `true` | Permite reamostragem polifásica se soxr faltar ou falhar. |

#### pitch

| Caminho | Tipo e limites | Padrão | Uso |
|---|---|---|---|
| `pitch.minHz` | number ≤ 20000 > 0 | `20.0` | Limite inferior inclusivo de F0 exportado, em Hz; não amplia suporte do modelo. |
| `pitch.maxHz` | number ≤ 20000 > 0 | `5000.0` | Limite superior inclusivo de F0 exportado, em Hz; não amplia suporte do modelo. |
| `pitch.fallbackConfidence` | number ≥ 0 ≤ 1 | `0.5` | Confiança mínima quando o motor de F0 configura minConfidence null. |
| `pitch.chunking.enabled` | boolean | `true` | Divide somente os motores de F0; desabilitar analisa o WAV inteiro, podendo aumentar RAM. |
| `pitch.chunking.coreSeconds` | number ≤ 600 > 0 | `45.0` | Duração do núcleo de propriedade dos timestamps por bloco. |
| `pitch.chunking.overlapSeconds` | number ≥ 0 ≤ 300 | `2.0` | Contexto extra de cada lado; deve ser menor que metade do núcleo. Eventos fora do núcleo são descartados. |

#### engines

| Caminho | Tipo e limites | Padrão | Uso |
|---|---|---|---|
| `engines.swiftf0.sampleRateHz` | fixo em 16000 | `16000` | Taxa fixa do fluxo SwiftF0 utilizado; 16000 Hz. |
| `engines.swiftf0.minConfidence` | number ≥ 0 ≤ 1 ou null | `0.5` | Limiar de confiança do SwiftF0; null usa fallback compartilhado. |
| `engines.swiftf0.constructorArguments` | object | `{}` | Argumentos nativos complementares do construtor SwiftF0. Mapa substituído por inteiro ao sobrescrever. |
| `engines.pesto.minConfidence` | number ≥ 0 ≤ 1 ou null | `0.5` | Limiar de confiança do PESTO; null usa fallback compartilhado. |
| `engines.pesto.timestampUnit` | auto, ms, s | `"auto"` | Unidade do timestamp produzido: auto (heurística), ms ou s. Confirmar para a versão instalada. |
| `engines.pesto.timestampAutoFactor` | number > 1 | `5.0` | Com unidade auto, compara último timestamp com duração do bloco * fator. |
| `engines.pesto.stepSizeMs` | number > 0 ou null | `null` | Passo de inferência em ms de acordo com o código legado; null usa padrão da biblioteca. Valor explícito depende da assinatura e versão. |
| `engines.pesto.predictArguments` | object | `{}` | Argumentos adicionais de predict; convert_to_freq e step_size são reservados. |
| `engines.chordino.executable` | string comprimento ≥ 1 | `"/usr/local/bin/sonic-annotator"` | Executável local sonic-annotator. |
| `engines.chordino.vampPath` | string comprimento ≥ 1 | `"/usr/local/lib/vamp"` | VAMP_PATH para localização de plugins. |
| `engines.chordino.pluginId` | string comprimento ≥ 1 | `"vamp:nnls-chroma:chordino"` | Identificador do plugin verificado por health. |
| `engines.chordino.outputId` | string comprimento ≥ 1 | `"vamp:nnls-chroma:chordino:simplechord"` | Saída do plugin; parser oferece simplechord ou chordnotes. |
| `engines.chordino.healthTimeoutSeconds` | integer ≥ 1 ou null | `550` | Timeout da descoberta de plugin em segundos; null sem timeout. |
| `engines.chordino.analysisTimeoutSeconds` | integer ≥ 1 ou null | `null` | Timeout do subprocesso de análise em segundos; null sem limite de tempo. |
| `engines.chordino.chordNotesGroupingDecimals` | integer ≥ 0 ≤ 12 | `4` | Precisão usada para agrupar timestamps das notas do output chordnotes. |
| `engines.btc.repositoryPath` | string comprimento ≥ 1 | `"/home/mestrinari/AI-LAB/repos/BTC-ISMIR19"` | Repositório BTC-ISMIR19 instalado localmente. |
| `engines.btc.checkpointPath` | string comprimento ≥ 1 | `"/mnt/d/Laboratorio/03-Inteligencia-Artificial/Modelos/Audio/BTC/btc_model_large_voca.pt"` | Checkpoint confiável e compatível com YAML/Vocabulário; carregamento seguro obrigatório. |
| `engines.btc.yamlFilename` | string comprimento ≥ 1 | `"run_config.yaml"` | Nome do YAML de arquitetura e features utilizado pelo checkpoint. |
| `engines.btc.vocabulary` | auto, 25, 170 | `"auto"` | auto detecta pelo nome do checkpoint; 25/170 selecionam vocabulário correspondente aos pesos. |
| `engines.btc.largeVocabularyMarker` | string comprimento ≥ 1 | `"large_voca"` | Texto procurado no nome do checkpoint quando vocabulary=auto. |
| `engines.btc.largeVocabularyClasses` | fixo em 170 | `170` | Dimensão fixa do vocabulário ampliado. |
| `engines.btc.smallVocabularyClasses` | fixo em 25 | `25` | Dimensão fixa do vocabulário reduzido. |
| `engines.btc.device` | fixo em "cpu" | `"cpu"` | CPU fixa; tensores e pesos devem usar mesmo dispositivo. |
| `engines.btc.cqtLogEpsilon` | number > 0 | `1e-06` | Valor positivo somado antes do log da CQT. Mudar pode afetar normalização treinada. |
| `engines.btc.paddingValue` | number | `0.0` | Valor de completamento no espaço de features normalizado. |
| `engines.btc.endToleranceFrames` | number ≥ 0 | `0.0` | Margem em frames após duração real; frames artificiais do padding continuam excluídos. |
| `engines.btc.yamlOverrides.sampleRateHz` | integer ≥ 1 ou null | `null` | Amostragem interna da CQT; null herda mp3.song_hz. |
| `engines.btc.yamlOverrides.hopLengthSamples` | integer ≥ 1 ou null | `null` | Passo da CQT em amostras; null herda feature.hop_length. |
| `engines.btc.yamlOverrides.binsPerOctave` | integer ≥ 1 ou null | `null` | Resolução espectral em bandas por oitava; null herda feature.bins_per_octave. |
| `engines.btc.yamlOverrides.nBins` | integer ≥ 1 ou null | `null` | Número total de bandas CQT; null herda feature.n_bins. |
| `engines.btc.yamlOverrides.framesPerBlock` | integer ≥ 1 ou null | `null` | Frames por sequência BTC; null herda model.timestep. |
| `engines.basicPitch.modelPath` | string comprimento ≥ 1 ou null | `null` | Modelo local explícito; null usa modelo distribuído pela biblioteca. |
| `engines.basicPitch.preferOnnx` | boolean | `true` | Prefere arquivo ONNX vizinho se existir; não altera caminho explicitamente informado. |
| `engines.basicPitch.onsetThreshold` | number ≥ 0 ≤ 1 | `0.55` | Limiar de ataque: maior reduz falsos ataques, pode omitir notas suaves. |
| `engines.basicPitch.frameThreshold` | number ≥ 0 ≤ 1 | `0.3` | Limiar de ativação temporal: maior pode omitir ou encurtar notas. |
| `engines.basicPitch.minNoteLengthMs` | number > 0 | `60.0` | Duração mínima de nota em milissegundos. |
| `engines.basicPitch.melodiaTrick` | boolean | `true` | Recuperação adicional de notas; pode preservar notas suaves ou gerar artefatos. |
| `engines.basicPitch.minFrequencyHz` | number ≤ 20000 > 0 ou null | `27.5` | Limite grave do parâmetro nativo; null desativa restrição explícita da biblioteca. |
| `engines.basicPitch.maxFrequencyHz` | number ≤ 20000 > 0 ou null | `4186.01` | Limite agudo do parâmetro nativo; null desativa restrição explícita da biblioteca. |
| `engines.basicPitch.multiplePitchBends` | boolean | `false` | Opção nativa de representação MIDI; não modifica diretamente o detector. O contrato de saída mantém notas sem pitch bends. |
| `engines.basicPitch.predictArguments` | object | `{}` | Argumentos adicionais da função predict; não repetir campos tipados. |

#### postprocessing

| Caminho | Tipo e limites | Padrão | Uso |
|---|---|---|---|
| `postprocessing.chords.noChordLabel` | string comprimento ≥ 1 | `"N"` | Rótulo para evento sem texto de acorde. Não remapeia todas as nomenclaturas do modelo. |
| `postprocessing.chords.mergeConsecutive` | boolean | `true` | Une somente segmentos contíguos com rótulos iguais, antes do filtro de duração. |
| `postprocessing.chords.minDurationSeconds` | number ≥ 0 | `0.0` | Duração mínima em segundos (zero não descarta segmentos positivos). Exatamente no limite é aceito. |
| `postprocessing.chords.clipToAudioDuration` | boolean | `true` | Restringe início e fim ao intervalo real do áudio. |
| `postprocessing.notes.clipToAudioDuration` | boolean | `true` | Restringe início/fim das notas ao intervalo real do áudio. |

#### output

| Caminho | Tipo e limites | Padrão | Uso |
|---|---|---|---|
| `output.schemaVersion` | fixo em "1.0" | `"1.0"` | Versão do resultado 1.0; fixa. Estatísticas de truncamento de pitch são campos aditivos. |
| `output.maxPitchFramesPerEngine` | integer ≥ 0 ou null | `null` | Número máximo de frames válidos exportados por motor; null sem truncamento, zero só resumo. Não limita inferência. |
| `output.maxBasicPitchNotes` | integer ≥ 0 ou null | `null` | Número máximo de notas exportadas; null sem truncamento, zero só contagem. |
| `output.midiNoteNames` | lista de string comprimento ≥ 1 únicos · 12 itens | `["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]` | 12 nomes de classes de altura MIDI, na ordem C a B; altera texto, não MIDI. |
| `output.decimals.pitchTime` | integer ≥ 0 ≤ 12 | `6` | Casas decimais na serialização do campo pitchTime. Não modifica a resolução nativa. |
| `output.decimals.frequencyHz` | integer ≥ 0 ≤ 12 | `3` | Casas decimais na serialização do campo frequencyHz. Não modifica a resolução nativa. |
| `output.decimals.confidence` | integer ≥ 0 ≤ 12 | `5` | Casas decimais na serialização do campo confidence. Não modifica a resolução nativa. |
| `output.decimals.segmentTime` | integer ≥ 0 ≤ 12 | `6` | Casas decimais na serialização do campo segmentTime. Não modifica a resolução nativa. |
| `output.decimals.noteAmplitude` | integer ≥ 0 ≤ 12 | `5` | Casas decimais na serialização do campo noteAmplitude. Não modifica a resolução nativa. |
| `output.decimals.audioDuration` | integer ≥ 0 ≤ 12 | `6` | Casas decimais na serialização do campo audioDuration. Não modifica a resolução nativa. |
| `output.decimals.latencyMs` | integer ≥ 0 ≤ 12 | `2` | Casas decimais na serialização do campo latencyMs. Não modifica a resolução nativa. |
| `output.includeConfiguration` | boolean | `false` | Inclui árvore efetiva no resultado; pode expor caminhos locais. |

### 8.4. Regras de validação adicionais

- Os valores de tipo integer devem chegar sem fração, inclusive sem sufixo .0. JSON duplicado, NaN e infinito são rejeitados.
- pitch.minHz deve ser menor que pitch.maxHz. No Basic Pitch, compare os dois limites quando ambos forem diferentes de null.
- A sobreposição deve ser menor que metade do núcleo do bloco, inclusive se o particionamento estiver desativado. O particionamento externo se aplica a SwiftF0 e PESTO. Os outros motores recebem o arquivo completo.
- O mapa health deve estar vazio. Cada análise precisa resolver ao menos um motor. Os motores executam em ordem fixa — SwiftF0, PESTO, Chordino, BTC e Basic Pitch.
- O outputId do Chordino começa pelo pluginId seguido de dois-pontos e termina em simplechord ou chordnotes. O parser de notas depende do formato CSV instalado.
- O vocabulário BTC precisa corresponder aos pesos. O preset small_25 não troca o checkpoint de 170 classes. O dry-run não confirma compatibilidade de pesos. Mantenha os ajustes YAML nulos até validar o treinamento.
- O PESTO reserva convert_to_freq e step_size. O Basic Pitch reserva os argumentos nativos já representados pelos campos tipados, inclusive audio_path e model_or_model_path. A compatibilidade final depende da assinatura instalada.
- Arquivos de exatamente 600 segundos passam na comparação de duração. Um frame adicional ultrapassa o limite. Para estéreo a 192 kHz e 32 bits, 600 segundos ocupam 921.600.000 bytes de amostras antes do cabeçalho. Confira também RAM e disco disponíveis.
- A confiança mínima de cada motor substitui fallbackConfidence, exceto quando for null. Alta precisão decimal na saída não melhora a acurácia da inferência.

## 9. Roteiro de aceite local

| Teste | Resultado esperado |
|---|---|
| Backend roda com a mesma conta usada no PowerShell | wsl.exe encontra a distribuição, o ambiente e as duas pastas |
| CLI com --dry-run sem áudio | Configuração efetiva válida, sem abrir modelos |
| Health com um motor indisponível | Mapa identifica a falha mesmo com ok=true |
| WAV curto conhecido com cada motor isolado | Conferir status, unidade temporal e versão de saída |
| Selecionar piano e violino | F0 entre 27,5 e 4.200 Hz no perfil padrão. Basic Pitch limitado a 4.186,01 Hz |
| Enviar all e piano juntos, chave desconhecida ou confiança 1,5 | Pedido recusado antes da inferência |
| Acorde de 400 ms reconhecido pelo motor e corte padrão zero | Pós-processamento preserva o segmento positivo |
| Pedir dois motores e deixar uma dependência ausente | PartialSuccess se o outro motor concluir. Não descartar o resultado |
| Comparar limite de frames null, 0 e 250 | Lista integral, vazia ou limitada. Conferir total_frames e truncated |
| WAV de 600 s e outro de 600 s mais um frame | Primeiro elegível, segundo recusado pela duração |
| Upload excede tamanho aceito | 413, interromper cópia e apagar o arquivo parcial |
| Duas análises simultâneas | IDs e arquivos distintos. Apenas uma em execução com a configuração proposta |
| Cancelar uma análise longa | Confirmar encerramento do Python e dos filhos Linux antes da limpeza |

### Fontes de integração

- [Microsoft Learn — sistemas de arquivos do WSL e interoperabilidade](https://learn.microsoft.com/en-us/windows/wsl/filesystems)
- [Microsoft Learn — ProcessStartInfo.ArgumentList](https://learn.microsoft.com/en-us/dotnet/api/system.diagnostics.processstartinfo.argumentlist)
- [Microsoft Learn — uploads e streaming no ASP.NET Core](https://learn.microsoft.com/en-us/aspnet/core/mvc/models/file-uploads)

**Escopo de verificação.** As tipagens e tabelas foram derivadas do código e do JSON Schema do pacote. O fluxo HTTP e o adaptador C# são referências para implementação. A instalação Windows/WSL do Panda e os cinco motores reais precisam de validação local.

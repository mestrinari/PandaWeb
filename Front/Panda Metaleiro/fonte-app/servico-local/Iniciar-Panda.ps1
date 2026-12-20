[CmdletBinding()]
param(
    [switch]$Supervisionar,
    [switch]$SemAbrirNavegador,
    [switch]$SomenteGateway,
    [ValidateRange(1024,65535)][int]$Porta = 8787,
    [ValidateRange(1,300)][int]$IntervaloSegundos = 15,
    [ValidateRange(0,10000)][int]$MaxCiclos = 0
)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$config = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'inicializacao.local.json') -Raw | ConvertFrom-Json
$logs = Join-Path $env:LOCALAPPDATA 'Panda\Execucao'
New-Item -ItemType Directory -Force -Path $logs | Out-Null
$log = Join-Path $logs "supervisor-$Porta.log"
$url = "http://localhost:$Porta"
$psExe = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
function Quote([string]$Value) {
    if ($Value.Contains('"')) { throw 'Argumento de caminho invalido.' }
    return '"' + $Value + '"'
}
function Write-Status([string]$Message) {
    Add-Content -LiteralPath $log -Encoding UTF8 -Value ((Get-Date -Format o) + ' ' + $Message)
}
function Gateway-Pronto {
    try {
        $c = Invoke-RestMethod -Uri "$url/api/musica/v1/capacidade" -TimeoutSec 3
        return $c.nome -eq 'Panda local · Gateway Musical' -and $c.maxBytes -eq 4294967296 -and $c.maxSegundos -eq 172800 -and $c.operacoes -contains 'stems'
    } catch { return $false }
}
function Api-Pronta {
    try {
        $null = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:5080/api/v1/usuarios/me' -TimeoutSec 3
        return $false
    } catch {
        return $_.Exception.Response -and [int]$_.Exception.Response.StatusCode -eq 401
    }
}
if (-not $Supervisionar) {
    # O mutex impede supervisores duplicados, inclusive ao abrir o atalho varias vezes.
    $argsSupervisor = @('-NoProfile','-ExecutionPolicy','Bypass','-WindowStyle','Hidden','-File',(Quote $PSCommandPath),'-Supervisionar','-SemAbrirNavegador','-Porta',$Porta)
    if ($SomenteGateway) { $argsSupervisor += '-SomenteGateway' }
    Start-Process -FilePath $psExe -ArgumentList $argsSupervisor -WorkingDirectory $root -WindowStyle Hidden | Out-Null
    $ready = $false
    for ($i=0; $i -lt 30; $i++) {
        if (Gateway-Pronto) { $ready = $true; break }
        Start-Sleep -Milliseconds 500
    }
    if (-not $ready) { throw "Gateway indisponivel. Consulte $log" }
    if (-not $SemAbrirNavegador) { Start-Process $url | Out-Null }
    Write-Output "Panda pronto em $url"
    exit 0
}
$sha = [Security.Cryptography.SHA256]::Create()
try { $key = ([BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($root)))).Replace('-','').Substring(0,16) } finally { $sha.Dispose() }
$mutex = [Threading.Mutex]::new($false, "Local\PandaGateway-$key-$Porta")
$held = $false
try {
    try { $held = $mutex.WaitOne(0) } catch [Threading.AbandonedMutexException] { $held = $true }
    if (-not $held) { exit 0 }
    Write-Status 'Supervisor iniciado na conta do operador; nenhum segredo e registrado.'
    $lastApi = [datetime]::MinValue
    $child = $null
    $cycles = 0
    while ($true) {
        try {
            if (-not (Gateway-Pronto)) {
                $occupied = Get-NetTCPConnection -LocalPort $Porta -State Listen -ErrorAction SilentlyContinue
                if ($occupied) {
                    Write-Status 'Porta ocupada sem capacidade esperada; processo existente preservado.'
                } elseif (-not $child -or $child.HasExited) {
                    if (-not (Test-Path -LiteralPath (Join-Path $root 'dist\index.html'))) { throw 'Build local ausente; execute npm run build:local.' }
                    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss-fff'
                    $arguments = @('-u',(Quote (Join-Path $PSScriptRoot 'servidor.py')),'--porta',$Porta,'--dist',(Quote (Join-Path $root 'dist')),'--config',(Quote (Join-Path $PSScriptRoot 'motores.local.json')))
                    $gatewayTemp = Join-Path $logs 'TemporariosGateway'
                    New-Item -ItemType Directory -Path $gatewayTemp -Force | Out-Null
                    $previousTemp = $env:TEMP
                    $previousTmp = $env:TMP
                    try {
                        $env:TEMP = $gatewayTemp
                        $env:TMP = $gatewayTemp
                        $child = Start-Process -FilePath $config.PythonExe -ArgumentList $arguments -WorkingDirectory $root -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logs "gateway-$Porta-$stamp.log") -RedirectStandardError (Join-Path $logs "gateway-$Porta-$stamp.err.log") -PassThru
                    } finally {
                        $env:TEMP = $previousTemp
                        $env:TMP = $previousTmp
                    }
                    @{ pid=$child.Id; porta=$Porta; iniciadoEm=(Get-Date -Format o); script=(Join-Path $PSScriptRoot 'servidor.py'); temporarios=$gatewayTemp } | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $logs "gateway-$Porta.json") -Encoding UTF8
                    Write-Status "Gateway iniciado; PID $($child.Id); porta $Porta."
                }
            }
            if (-not $SomenteGateway -and -not (Api-Pronta) -and ((Get-Date)-$lastApi).TotalSeconds -ge 30) {
                $lastApi = Get-Date
                $occupiedApi = Get-NetTCPConnection -LocalPort 5080 -State Listen -ErrorAction SilentlyContinue
                if (-not $occupiedApi) {
                    $launcher = Join-Path $config.BackendRoot 'Infraestrutura\Execucao\Iniciar-Api.ps1'
                    $apiArgs = @('-NoProfile','-ExecutionPolicy','Bypass','-File',(Quote $launcher),'-Porta',5080)
                    if ($config.ApiAssembly) { $apiArgs += @('-Assembly',(Quote $config.ApiAssembly)) }
                    Start-Process -FilePath $psExe -ArgumentList $apiArgs -WorkingDirectory $config.BackendRoot -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logs 'api-launcher.log') -RedirectStandardError (Join-Path $logs 'api-launcher.err.log') | Out-Null
                    Write-Status 'Inicio da PandaApi solicitado pelo launcher MaestroRuntime em loopback:5080.'
                }
            }
        } catch { Write-Status ('Falha no supervisor: ' + $_.Exception.GetType().Name + '; nova tentativa no proximo ciclo.') }
        $cycles++
        if ($MaxCiclos -gt 0 -and $cycles -ge $MaxCiclos) { break }
        Start-Sleep -Seconds $IntervaloSegundos
    }
} finally {
    if ($held) { $mutex.ReleaseMutex() }
    $mutex.Dispose()
}

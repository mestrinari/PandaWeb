[CmdletBinding()]
param([string]$BackendRoot='D:\Laboratorio\02-Desenvolvimento\Backend\PandaApi')
$ErrorActionPreference='Stop'
$root=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$python=(Get-Command python.exe -ErrorAction Stop).Source
$backend=(Resolve-Path -LiteralPath $BackendRoot).Path
. (Join-Path $backend 'Infraestrutura\Execucao\Resolver-Publicacao.ps1')
$assembly=Get-PandaApiPublicada -Root $backend
foreach ($required in @($assembly,(Join-Path $root 'dist\index.html'),(Join-Path $PSScriptRoot 'motores.local.json'),(Join-Path $env:LOCALAPPDATA 'Maestro\Execucao\credencial.clixml'))) {
    if (-not (Test-Path -LiteralPath $required)) { throw "Dependencia ausente: $required" }
}
@{ PythonExe=$python; BackendRoot=$backend; ApiAssembly=""; ApiManifest=(Join-Path $backend 'artefatos/runtime/api/atual.json') } | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $PSScriptRoot 'inicializacao.local.json') -Encoding UTF8
$launcher=Join-Path $PSScriptRoot 'Iniciar-Panda.ps1'
$psExe="$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
$identity=[Security.Principal.WindowsIdentity]::GetCurrent().Name
$name='Panda-GatewayLocal'
$arguments='-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "'+$launcher+'" -Supervisionar -SemAbrirNavegador'
$action=New-ScheduledTaskAction -Execute $psExe -Argument $arguments -WorkingDirectory $root
$trigger=New-ScheduledTaskTrigger -AtLogOn -User $identity
$principal=New-ScheduledTaskPrincipal -UserId $identity -LogonType Interactive -RunLevel Limited
$settings=New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit ([timespan]::Zero) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Description 'Panda: gateway musical e PandaApi local restrita, sem senha na tarefa; inicio ao entrar no Windows.' -Force | Out-Null
$shell=New-Object -ComObject WScript.Shell
$link=$shell.CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'Panda Local.lnk'))
$link.TargetPath=$psExe
$link.Arguments='-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "'+$launcher+'"'
$link.WorkingDirectory=$root
$link.WindowStyle=7
$link.Description='Abrir Panda com gateway musical e API local'
$link.Save()
Start-ScheduledTask -TaskName $name
Write-Output "Tarefa $name instalada para $identity (sem elevacao); atalho Panda Local criado."

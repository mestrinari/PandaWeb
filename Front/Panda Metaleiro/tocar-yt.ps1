param(
    [Parameter(Mandatory = $true)]
    [string]$Url
)

$py = "C:\Users\eriko\AppData\Local\Programs\Python\Python312\python.exe"
$streamUrl = & $py -m yt_dlp --no-playlist -f "bestaudio" -g $Url
if ($LASTEXITCODE -ne 0 -or -not $streamUrl) {
    Write-Error "Não foi possível obter o fluxo de áudio."
    exit 1
}

if (Get-Command mpv -ErrorAction SilentlyContinue) {
    mpv --no-video $streamUrl
} else {
    wsl.exe --exec ffplay -nodisp -autoexit $streamUrl
}

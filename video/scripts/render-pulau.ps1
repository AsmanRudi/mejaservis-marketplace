$ErrorActionPreference = 'Stop'
$taskVideoRoot = Split-Path $PSScriptRoot -Parent
$taskRepoRoot = Split-Path $taskVideoRoot -Parent
$taskTemp = Join-Path $taskRepoRoot 'tmp'
New-Item -ItemType Directory -Force $taskTemp | Out-Null
$taskOldTemp = $env:TEMP
$taskOldTmp = $env:TMP
$taskNode = $null
foreach ($taskCandidate in (Get-Command node.exe -All)) {
    $null = & $taskCandidate.Source --version 2>$null
    if ($LASTEXITCODE -eq 0) { $taskNode = $taskCandidate.Source; break }
}
if (-not $taskNode) { throw 'A working Node.js executable is required.' }
Push-Location $taskVideoRoot
try {
    $env:TEMP = $taskTemp
    $env:TMP = $taskTemp
    python scripts/pulau-audio.py
    if ($LASTEXITCODE -ne 0) { throw 'Narration generation failed.' }
    & $taskNode node_modules/@remotion/cli/remotion-cli.js render src/pulau-terlarang/entry.jsx PulauTerlarang out/pulau-terlarang/frames-en --concurrency=3 --muted --sequence --image-format=jpeg
    if ($LASTEXITCODE -ne 0) { throw 'Frame rendering failed.' }
    python scripts/pulau-export.py
    if ($LASTEXITCODE -ne 0) { throw 'MP4 export failed.' }
} finally {
    $env:TEMP = $taskOldTemp
    $env:TMP = $taskOldTmp
    Pop-Location
}

$ErrorActionPreference = 'Stop'
$previousMode = $env:KATANA_MODE
try {
    $env:KATANA_MODE = 'audio-analysis'
    & node (Join-Path $PSScriptRoot '..\dist\index.js')
    exit $LASTEXITCODE
}
finally {
    $env:KATANA_MODE = $previousMode
}

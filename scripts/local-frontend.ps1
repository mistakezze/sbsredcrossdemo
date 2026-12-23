$ErrorActionPreference = 'Stop'
$projectDirectory = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $projectDirectory
& 'C:\Program Files\nodejs\node.exe' (Join-Path $PSScriptRoot 'local-frontend.mjs') *> (Join-Path $projectDirectory 'frontend-local.log')
exit $LASTEXITCODE

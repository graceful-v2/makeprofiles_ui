param([Parameter(Mandatory)][string] $Build)

$ErrorActionPreference = 'Stop'
foreach ($name in @('MP_UI_LIVE','MP_BACKUP_ROOT','MP_REST_HEALTH_URL','MP_UI_HEALTH_URL')) {
    if (-not [Environment]::GetEnvironmentVariable($name)) { throw "Missing configuration: $name" }
}
foreach ($url in @($env:MP_REST_HEALTH_URL, $env:MP_UI_HEALTH_URL)) {
    if (-not ([uri]$url).IsLoopback) { throw 'Health URLs must be local.' }
    if ((Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 15).StatusCode -ne 200) {
        throw 'REST and current UI must be healthy before deployment.'
    }
}
$source = (Resolve-Path -LiteralPath $Build).Path
$live = (Resolve-Path -LiteralPath $env:MP_UI_LIVE).Path
if (-not (Test-Path (Join-Path $source 'index.html')) -or
    -not (Test-Path (Join-Path $live 'index.html')) -or
    $source -eq $live -or $live -eq [IO.Path]::GetPathRoot($live)) { throw 'Invalid scoped UI paths.' }
$backup = Join-Path $env:MP_BACKUP_ROOT ('ui-' + (Get-Date -Format 'yyyyMMddHHmmss') + '-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $backup | Out-Null
& robocopy $live $backup /E /R:2 /W:2 /NFL /NDL /NP
if ($LASTEXITCODE -ge 8) { throw 'UI backup failed.' }
Get-ChildItem -LiteralPath $live -File -Recurse | ForEach-Object {
    $relative = $_.FullName.Substring($live.Length).TrimStart('\')
    $copy = Join-Path $backup $relative
    if (-not (Test-Path -LiteralPath $copy) -or
        (Get-FileHash -LiteralPath $_.FullName).Hash -ne (Get-FileHash -LiteralPath $copy).Hash) {
        throw 'UI backup verification failed.'
    }
}
try {
    & robocopy $source $live /E /R:2 /W:2 /NFL /NDL /NP
    if ($LASTEXITCODE -ge 8) { throw 'UI copy failed.' }
    if ((Get-FileHash (Join-Path $source 'index.html')).Hash -ne
        (Get-FileHash (Join-Path $live 'index.html')).Hash) { throw 'UI index verification failed.' }
    $response = Invoke-WebRequest -Uri $env:MP_UI_HEALTH_URL -UseBasicParsing -TimeoutSec 15
    if ($response.StatusCode -ne 200) { throw 'UI health check failed.' }
    Write-Output "UI deployed. Rollback directory: $backup"
    $global:LASTEXITCODE = 0
} catch {
    & robocopy $backup $live /E /R:2 /W:2 /NFL /NDL /NP
    if ($LASTEXITCODE -ge 8) { throw "UI rollback failed. Backup: $backup" }
    throw
}

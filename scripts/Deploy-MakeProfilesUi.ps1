param([Parameter(Mandatory)][string] $Build)

$ErrorActionPreference = 'Stop'
foreach ($name in @('MP_UI_LIVE','MP_BACKUP_ROOT','MP_REST_HEALTH_URL','MP_UI_HEALTH_URL')) {
    if (-not [Environment]::GetEnvironmentVariable($name)) { throw "Missing configuration: $name" }
}
function Assert-MakeProfilesUiHealth {
    param([string] $ExpectedIndex)

    $response = [IO.Path]::GetTempFileName()
    try {
        $status = & curl.exe -q --noproxy "*" --resolve "makeprofiles.com:443:127.0.0.1" `
            --proto '=https' --silent --show-error --max-time 15 --header 'Accept-Encoding: identity' `
            --output $response --write-out '%{http_code}' -- $env:MP_UI_HEALTH_URL
        if ($LASTEXITCODE -ne 0 -or $status -ne '200') {
            throw "MakeProfiles HTTPS virtual host did not return HTTP 200 (status $status)."
        }
        if ((Get-FileHash -LiteralPath $response).Hash -ne (Get-FileHash -LiteralPath $ExpectedIndex).Hash) {
            throw 'The MakeProfiles virtual host did not serve the expected scoped index.html.'
        }
    } finally {
        Remove-Item -LiteralPath $response -Force
    }
}
if ($env:MP_UI_HEALTH_URL -cne 'https://makeprofiles.com/make-profile/') {
    throw 'Configure the exact MakeProfiles HTTPS application URL.'
}
$rest = [uri]$env:MP_REST_HEALTH_URL
if (-not $rest.IsLoopback -or $rest.Scheme -notin @('http','https')) { throw 'REST health URL must be local.' }
$restStatus = & curl.exe -q --noproxy "*" --silent --show-error --max-time 15 --output NUL `
    --write-out '%{http_code}' -- $rest.AbsoluteUri
if ($LASTEXITCODE -ne 0 -or $restStatus -ne '200') { throw 'REST must return HTTP 200 before UI deployment.' }
$source = (Resolve-Path -LiteralPath $Build).Path
$live = (Resolve-Path -LiteralPath $env:MP_UI_LIVE).Path
$sourceIndex = Join-Path $source 'index.html'
$liveIndex = Join-Path $live 'index.html'
if ($live -ne 'C:\nginx-1.29.8\html\make-profile' -or $source -eq $live -or
    -not (Test-Path -LiteralPath $sourceIndex -PathType Leaf) -or
    -not (Test-Path -LiteralPath $liveIndex -PathType Leaf)) { throw 'Invalid scoped UI paths.' }
Assert-MakeProfilesUiHealth $liveIndex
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
    Assert-MakeProfilesUiHealth $sourceIndex
    Write-Output "UI deployed. Rollback directory: $backup"
    $global:LASTEXITCODE = 0
} catch {
    & robocopy $backup $live /E /R:2 /W:2 /NFL /NDL /NP
    if ($LASTEXITCODE -ge 8) { throw "UI rollback failed. Backup: $backup" }
    Assert-MakeProfilesUiHealth (Join-Path $backup 'index.html')
    throw
}

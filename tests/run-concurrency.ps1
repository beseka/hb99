# PowerShell 7, Supabase CLI 3, Docker and Node. Only disposable local resources are used.
# Only the project's migrations, email templates, functions and tests are staged.
param([string]$Cli = "supabase")
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
$project = 'mandalaqa' + [guid]::NewGuid().ToString('N').Substring(0, 10)
$root = Split-Path $PSScriptRoot -Parent
$work = Join-Path $root "test-results/$project"
$dest = Join-Path $work 'supabase'
$oldAnon = $env:QA_ANON
$oldProject = $env:QA_PROJECT
$oldService = $env:QA_SERVICE
$failed = @()
Push-Location $root
try {
    New-Item -ItemType Directory -Path $dest | Out-Null
    Copy-Item -Path supabase/migrations,supabase/tests,supabase/templates,supabase/seed.sql -Destination $dest -Recurse
    # Omit dotenv files, local CLI metadata, Google OAuth and all external mail settings.
    foreach ($file in Get-ChildItem supabase/functions -Filter '*.ts' -Recurse -File) {
        $relative = [IO.Path]::GetRelativePath((Resolve-Path supabase).Path, $file.FullName)
        $target = Join-Path $dest $relative
        [IO.Directory]::CreateDirectory((Split-Path $target -Parent)) | Out-Null
        Copy-Item -LiteralPath $file.FullName -Destination $target
    }
    $config = Get-Content supabase/config.toml -Raw -Encoding utf8
    $config = $config.Replace('"mandala"', '"' + $project + '"') -replace '(?m)^((?:shadow_)?port = )5432(\d)', '${1}5532${2}'
    $config = $config -replace '(?ms)^\[auth\.external\.google\].*?(?=^\[|\z)', ''
    if (!$config.Contains('project_id = "' + $project + '"') -or !$config.Contains('port = 55321') -or !$config.Contains('port = 55324')) {
        throw 'Unexpected Supabase configuration. No stack started.'
    }
    [IO.File]::WriteAllText("$dest/config.toml", $config)
    Write-Host "Disposable stack $project"
    & $Cli start --workdir $work -x realtime,postgres-meta,studio,logflare,vector,supavisor 1>$null
    if ($LASTEXITCODE) { throw 'Could not start the isolated test project' }
    $info = & $Cli status --workdir $work -o env
    $env:QA_ANON = ($info | Where-Object { $_ -match '^ANON_KEY=' }).Substring(9).Trim('"')
    if (!$env:QA_ANON -or !($info -match '^API_URL="http://127\.0\.0\.1:55321"')) { throw 'Unexpected local API' }
    $env:QA_PROJECT = $project
    $env:QA_SERVICE = ($info | Where-Object { $_ -match '^SERVICE_ROLE_KEY=' }).Substring(17).Trim('"')
    node tests/backend-concurrent.mjs
    if ($LASTEXITCODE) { $failed += 'concurrency' }
} finally {
    $env:QA_ANON = $oldAnon
    $env:QA_PROJECT = $oldProject
    $env:QA_SERVICE = $oldService
    Pop-Location
    # This ID is freshly generated for this run, never taken from the active project.
    if (Test-Path -LiteralPath "$dest/config.toml") {
        & $Cli stop --project-id $project --workdir $work --no-backup
        if ($LASTEXITCODE) { $failed += 'cleanup' }
    }
}
if ($failed.Count) { throw ('Failed suites: ' + ($failed -join ', ')) }

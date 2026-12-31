# PowerShell 7, Supabase CLI 3, Docker, Node and Chrome.
# Only the project's migrations, email templates, functions and tests are staged.
param([string]$Cli = "supabase", [switch]$FrontendOnly)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
$project = 'mandalaqa' + [guid]::NewGuid().ToString('N').Substring(0, 10)
$root = Split-Path $PSScriptRoot -Parent
$work = Join-Path $root "test-results/$project"
$dest = Join-Path $work 'supabase'
$oldAnon = $env:QA_ANON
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
    Copy-Item tests/backend-lifecycle.sql "$dest/tests/database/002_lifecycle.test.sql"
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
    if (!$FrontendOnly) {
        & $Cli test db --workdir $work
        if ($LASTEXITCODE) { $failed += 'pgTAP' }
    }
    # GoTrue may be healthy before the custom email templates become available.
    Start-Sleep -Seconds 12
    if ($FrontendOnly) {
        node tests/frontend-account.mjs
        if ($LASTEXITCODE) { $failed += 'frontend' }
    } else {
        foreach ($suite in 'api','account','browser','resend') {
            node tests/backend-local.mjs $suite
            if ($LASTEXITCODE) { $failed += $suite }
        }
        node --test tests/backend-reminders.mjs
        if ($LASTEXITCODE) { $failed += 'reminders' }
    }
} finally {
    $env:QA_ANON = $oldAnon
    Pop-Location
    # This ID is freshly generated for this run, never taken from the active project.
    if (Test-Path -LiteralPath "$dest/config.toml") {
        & $Cli stop --project-id $project --workdir $work --no-backup
        if ($LASTEXITCODE) { $failed += 'cleanup' }
    }
}
if ($failed.Count) { throw ('Failed suites: ' + ($failed -join ', ')) }

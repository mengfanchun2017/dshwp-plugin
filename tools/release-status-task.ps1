# release-status-task.ps1 — run tools/release-status.mjs without an agent/model.
# Used by Windows Task Scheduler: DSH-Plugin-Release-Status (daily 12:01).
# Manual run: powershell -NoProfile -ExecutionPolicy Bypass -File C:\dsh\dw-plugin\tools\release-status-task.ps1
$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $PSScriptRoot
$logDir = Join-Path $env:USERPROFILE '.dsh\logs'
try { New-Item -ItemType Directory -Force -Path $logDir | Out-Null } catch {}
$log = Join-Path $logDir 'release-status.log'
$stamp = (Get-Date).ToString('o')
try {
    # git may live in MinGit on this machine and not be on Task Scheduler's PATH.
    $minGit = Join-Path $env:LOCALAPPDATA 'Programs\MinGit\cmd'
    if (Test-Path $minGit) { $env:PATH = "$minGit;$env:PATH" }
    $node = Join-Path $env:USERPROFILE '.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
    if (-not (Test-Path $node)) {
        $cmd = Get-Command node -ErrorAction SilentlyContinue
        if ($cmd) { $node = $cmd.Source }
    }
    if (-not $node -or -not (Test-Path $node)) {
        Add-Content -Path $log -Value "[$stamp] ERROR node runtime not found" -Encoding UTF8
        exit 1
    }
    Add-Content -Path $log -Value "[$stamp] START $node tools/release-status.mjs" -Encoding UTF8
    & $node (Join-Path $PSScriptRoot 'release-status.mjs') 2>&1 | ForEach-Object { Add-Content -Path $log -Value ("[$stamp] " + $_) -Encoding UTF8 }
    $code = $LASTEXITCODE
    Add-Content -Path $log -Value "[$stamp] END exit=$code" -Encoding UTF8
    exit $code
} catch {
    Add-Content -Path $log -Value "[$stamp] ERROR $($_.Exception.Message)" -Encoding UTF8
    exit 1
}
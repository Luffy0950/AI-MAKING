# Starts B-AI's fast (production) version and keeps it running.
# Builds first when the code changed since the last build (for example after git pull).
# Server output goes to logs\server.log; this script's own messages to logs\start.log
# (the running server keeps server.log open). Run hidden by start-hidden.vbs at Windows sign-in.

$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
Set-Location $root

$logDir = Join-Path $root 'logs'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$log = Join-Path $logDir 'server.log'
$startLog = Join-Path $logDir 'start.log'
# Keep the logs small: start fresh ones past 5 MB and keep the previous ones.
foreach ($file in @($log, $startLog)) {
  if ((Test-Path $file) -and (Get-Item $file).Length -gt 5MB) {
    Move-Item -Force $file ($file -replace '\.log$', '.old.log') -ErrorAction SilentlyContinue
  }
}

function Write-Log([string]$message) {
  Add-Content -Path $startLog -Value "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $message"
}

# Only one copy: if something already listens on port 3000, leave it alone.
if (Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue) {
  Write-Log 'Port 3000 is already in use (B-AI or the test server is running). Not starting another copy.'
  exit 0
}

$commit = ''
try { $commit = (& git rev-parse HEAD 2>$null | Out-String).Trim() } catch { }
$stamp = Join-Path $root '.next\b-ai-commit'
$built = if (Test-Path $stamp) { (Get-Content $stamp -Raw).Trim() } else { '' }
$hasBuild = Test-Path (Join-Path $root '.next\BUILD_ID')

if (-not $hasBuild -or ($commit -and $commit -ne $built)) {
  Write-Log "Building the fast version ($commit)..."
  cmd /c "npm run build >> `"$log`" 2>&1"
  if ($LASTEXITCODE -ne 0) {
    Write-Log 'Build failed (details in server.log). B-AI was not started.'
    exit 1
  }
  if ($commit) { Set-Content -Path $stamp -Value $commit }
}

while ($true) {
  Write-Log 'Starting B-AI on port 3000.'
  cmd /c "npm start -- -H 0.0.0.0 -p 3000 >> `"$log`" 2>&1"
  if (Test-Path (Join-Path $logDir 'stop-requested')) {
    Remove-Item -Force (Join-Path $logDir 'stop-requested')
    Write-Log 'Stopped on request.'
    exit 0
  }
  Write-Log "B-AI stopped (exit code $LASTEXITCODE). Restarting in 5 seconds."
  Start-Sleep -Seconds 5
}

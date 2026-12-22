# Stops B-AI started by start.ps1 (and its restart loop).
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$logDir = Join-Path $root 'logs'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null

# Tell the restart loop not to restart, then stop the server on port 3000.
Set-Content -Path (Join-Path $logDir 'stop-requested') -Value 'stop'
$listeners = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
if (-not $listeners) {
  Remove-Item -Force (Join-Path $logDir 'stop-requested') -ErrorAction SilentlyContinue
  Write-Output 'B-AI is not running.'
  exit 0
}
foreach ($id in ($listeners.OwningProcess | Sort-Object -Unique)) {
  # taskkill /T also stops the npm and cmd processes around the server.
  & taskkill /PID $id /T /F | Out-Null
}
Write-Output 'B-AI stopped.'

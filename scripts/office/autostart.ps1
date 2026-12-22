# Turns B-AI's start at Windows sign-in on or off (a shortcut in your Startup folder; no admin needed).
#   powershell -File scripts\office\autostart.ps1 on
#   powershell -File scripts\office\autostart.ps1 off
param([ValidateSet('on', 'off')][string]$Mode = 'on')

$shortcut = Join-Path ([Environment]::GetFolderPath('Startup')) 'B-AI.lnk'

if ($Mode -eq 'off') {
  Remove-Item -Force $shortcut -ErrorAction SilentlyContinue
  Write-Output 'B-AI will no longer start at sign-in.'
  exit 0
}

$vbs = Join-Path $PSScriptRoot 'start-hidden.vbs'
$link = (New-Object -ComObject WScript.Shell).CreateShortcut($shortcut)
$link.TargetPath = 'wscript.exe'
$link.Arguments = "`"$vbs`""
$link.WorkingDirectory = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$link.Description = 'Start B-AI'
$link.Save()
Write-Output "B-AI will start when you sign in to Windows ($shortcut)."

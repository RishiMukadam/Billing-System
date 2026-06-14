$ErrorActionPreference = 'Stop'
$workspace = Split-Path -Parent $MyInvocation.MyCommand.Path

function Test-Port([int]$Port) {
  return [bool](Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
}

if (-not (Test-Port 5000)) {
  Start-Process -FilePath 'node.exe' `
    -ArgumentList 'index.js' `
    -WorkingDirectory (Join-Path $workspace 'backend') `
    -WindowStyle Hidden
}

if (-not (Test-Port 5173)) {
  Start-Process -FilePath 'npm.cmd' `
    -ArgumentList 'run', 'dev', '--', '--host', '127.0.0.1' `
    -WorkingDirectory (Join-Path $workspace 'frontend') `
    -WindowStyle Hidden
}

$url = 'http://127.0.0.1:5173'
for ($attempt = 0; $attempt -lt 20; $attempt++) {
  try {
    Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 1 | Out-Null
    Start-Process $url
    Write-Host "Kirti Bills is running at $url"
    exit 0
  } catch {
    Start-Sleep -Milliseconds 500
  }
}

throw "Kirti Bills could not start. Run npm install inside backend and frontend, then try again."

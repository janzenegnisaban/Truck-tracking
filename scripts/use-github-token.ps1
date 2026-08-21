# Reads GITHUB_TOKEN from .env and signs in with GitHub CLI (if installed).
# Usage: powershell -File scripts/use-github-token.ps1

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $root ".env"

if (-not (Test-Path $envFile)) {
  Write-Host "Missing .env — copy .env.example to .env and paste your token."
  exit 1
}

$token = $null
Get-Content $envFile | ForEach-Object {
  if ($_ -match '^\s*GITHUB_TOKEN\s*=\s*(.+)\s*$') {
    $token = $Matches[1].Trim().Trim('"').Trim("'")
  }
}

if (-not $token -or $token -eq "paste_your_token_here") {
  Write-Host "Open .env and paste your token after GITHUB_TOKEN="
  exit 1
}

$gh = Get-Command gh -ErrorAction SilentlyContinue
if (-not $gh) {
  Write-Host "GitHub CLI (gh) is not installed."
  Write-Host "Install: https://cli.github.com/"
  Write-Host "Token is loaded into this session as GH_TOKEN / GITHUB_TOKEN."
  $env:GH_TOKEN = $token
  $env:GITHUB_TOKEN = $token
  exit 0
}

$token | & gh auth login --with-token
& gh auth status

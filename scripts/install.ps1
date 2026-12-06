# Nuggas Hub - 1-Line Windows Installer (GitHub Releases)
# Usage:
#   irm https://raw.githubusercontent.com/AthenaXen/PPT-GROUP-MULMED/main/scripts/install.ps1 | iex

$ErrorActionPreference = 'Stop'
$repo = 'AthenaXen/PPT-GROUP-MULMED'
$apiUrl = "https://api.github.com/repos/$repo/releases/latest"

Write-Host ""
Write-Host "=========================================" -ForegroundColor Blue
Write-Host "         Nuggas Hub Installer            " -ForegroundColor Green
Write-Host "=========================================" -ForegroundColor Blue
Write-Host ""

try {
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
} catch {}

Write-Host "[1/3] Checking latest release from GitHub..." -ForegroundColor Cyan
try {
  $release = Invoke-RestMethod -Uri $apiUrl -Headers @{ 'User-Agent' = 'NuggasHub-Installer' }
} catch {
  Write-Host "[ERROR] Failed to fetch release info from https://github.com/$repo/releases" -ForegroundColor Red
  Write-Host "        Make sure the repository is Public and at least one Release (.exe) has been published." -ForegroundColor Yellow
  throw
}

$asset = $release.assets | Where-Object { $_.name -like 'Nuggas-Hub-Setup-*.exe' } | Select-Object -First 1
if (-not $asset) {
  $asset = $release.assets | Where-Object { $_.name -like '*.exe' } | Select-Object -First 1
}
if (-not $asset) {
  throw "No Windows .exe installer found in release $($release.tag_name)."
}

$installerPath = Join-Path $env:TEMP $asset.name
Write-Host "[2/3] Downloading $($asset.name) ($($release.tag_name))..." -ForegroundColor Cyan

$ProgressPreference = 'SilentlyContinue'
Invoke-WebRequest -Uri $asset.browser_download_url -OutFile $installerPath -UseBasicParsing -Headers @{ 'User-Agent' = 'NuggasHub-Installer' }
$ProgressPreference = 'Continue'

if (-not (Test-Path $installerPath)) {
  throw "Download failed: $installerPath not found."
}

Write-Host "[3/3] Installing Nuggas Hub (Desktop + Start Menu shortcuts)..." -ForegroundColor Cyan
$proc = Start-Process -FilePath $installerPath -ArgumentList '/S' -Wait -PassThru
if ($proc.ExitCode -ne 0) {
  throw "Installer exited with code $($proc.ExitCode)."
}

Remove-Item -Path $installerPath -Force -ErrorAction SilentlyContinue

$installedExe = Join-Path $env:LOCALAPPDATA 'Programs\Nuggas Hub\Nuggas Hub.exe'
if (-not (Test-Path $installedExe)) {
  $installedExe = Join-Path $env:LOCALAPPDATA 'Programs\nuggas-hub\Nuggas Hub.exe'
}

Write-Host ""
Write-Host "[OK] Nuggas Hub $($release.tag_name) installed successfully!" -ForegroundColor Green
Write-Host "     Desktop shortcut created on your home screen." -ForegroundColor White

if ((Test-Path $installedExe) -and -not (Get-Process -Name 'Nuggas Hub' -ErrorAction SilentlyContinue)) {
  Write-Host "     Launching Nuggas Hub..." -ForegroundColor Cyan
  Start-Process -FilePath $installedExe
}
Write-Host ""

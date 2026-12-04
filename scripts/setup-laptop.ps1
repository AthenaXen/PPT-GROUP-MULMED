# Nuggas Hub - One-shot laptop setup (Windows PowerShell 5.1+)
# Usage (dari dalam folder project):
#   powershell -ExecutionPolicy Bypass -File scripts\setup-laptop.ps1 -Role client
#   powershell -ExecutionPolicy Bypass -File scripts\setup-laptop.ps1 -Role host
#
# Apa yang dilakukan:
#   1. Install Node.js LTS & Git via winget (kalau belum ada)
#   2. git pull (update kode terbaru)
#   3. npm install
#   4. Role host: download livekit-server.exe + buka port Firewall (minta UAC/Admin)
#   5. Jalankan app (npm run dev)

param(
  [ValidateSet('host', 'client')]
  [string]$Role = 'client',
  [switch]$NoLaunch
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

function Refresh-Path {
  $machine = [Environment]::GetEnvironmentVariable('Path', 'Machine')
  $user = [Environment]::GetEnvironmentVariable('Path', 'User')
  $env:Path = "$machine;$user"
}

function Ensure-Tool([string]$Command, [string]$WingetId, [string]$Label) {
  if (Get-Command $Command -ErrorAction SilentlyContinue) {
    Write-Host "[OK] $Label sudah terpasang" -ForegroundColor Green
    return
  }
  Write-Host "[..] Memasang $Label via winget..." -ForegroundColor Yellow
  if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
    throw "winget tidak ditemukan. Install $Label manual lalu jalankan script ini lagi."
  }
  winget install -e --id $WingetId --silent --accept-package-agreements --accept-source-agreements
  Refresh-Path
  if (-not (Get-Command $Command -ErrorAction SilentlyContinue)) {
    throw "$Label terpasang tapi belum terbaca. Tutup & buka PowerShell baru, lalu jalankan script ini lagi."
  }
  Write-Host "[OK] $Label terpasang" -ForegroundColor Green
}

Write-Host ""
Write-Host "=== Nuggas Hub - Setup Laptop (role: $Role) ===" -ForegroundColor Cyan

Ensure-Tool 'git' 'Git.Git' 'Git'
Ensure-Tool 'node' 'OpenJS.NodeJS.LTS' 'Node.js LTS'

# Pakai npm.cmd supaya tidak terblokir ExecutionPolicy (npm.ps1)
Write-Host "[..] Update kode (git pull)..." -ForegroundColor Yellow
git pull --ff-only
if ($LASTEXITCODE -ne 0) { Write-Host "[!] git pull gagal/dilewati, lanjut dengan kode lokal." -ForegroundColor DarkYellow }

Write-Host "[..] npm install (bisa beberapa menit, Electron ikut diunduh)..." -ForegroundColor Yellow
npm.cmd install
if ($LASTEXITCODE -ne 0) { throw "npm install gagal." }

# Pastikan binary Electron benar-benar terunduh (kadang terputus saat npm install)
$electronMarker = Join-Path $root 'node_modules\electron\path.txt'
if (-not (Test-Path $electronMarker)) {
  Write-Host "[..] Binary Electron belum terunduh, mengunduh ulang..." -ForegroundColor Yellow
  node (Join-Path $root 'node_modules\electron\install.js')
  if ($LASTEXITCODE -ne 0 -or -not (Test-Path $electronMarker)) {
    throw "Unduhan Electron gagal. Cek koneksi internet lalu jalankan script ini lagi."
  }
  Write-Host "[OK] Electron terunduh" -ForegroundColor Green
}

if ($Role -eq 'host') {
  Write-Host "[..] Mengunduh livekit-server.exe..." -ForegroundColor Yellow
  npm.cmd run setup:livekit
  if ($LASTEXITCODE -ne 0) { throw "setup:livekit gagal." }

  Write-Host "[..] Membuka port Firewall (akan muncul prompt UAC, klik Yes)..." -ForegroundColor Yellow
  $fw = Join-Path $root 'scripts\setup-firewall.ps1'
  $isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
  if ($isAdmin) {
    & powershell -NoProfile -ExecutionPolicy Bypass -File $fw
  } else {
    Start-Process powershell -Verb RunAs -Wait -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$fw`"")
  }
}

Write-Host ""
Write-Host "=== Setup selesai ===" -ForegroundColor Cyan
if ($Role -eq 'host') {
  Write-Host "Di app: tab 'Buat Server (Host)' -> pilih IP bertanda Disarankan -> Mulai Host." -ForegroundColor White
} else {
  Write-Host "Di app: tab 'Gabung Server' -> isi IP Host (contoh 192.168.1.50:7890) -> Cek Server -> Gabung." -ForegroundColor White
}

if (-not $NoLaunch) {
  Write-Host "Menjalankan Nuggas Hub..." -ForegroundColor Green
  npm.cmd run dev
}

# Nuggas Hub - One-shot laptop setup (Windows PowerShell 5.1+)
# Usage (dari dalam folder project):
#   powershell -ExecutionPolicy Bypass -File scripts\setup-laptop.ps1 -Role client
#   powershell -ExecutionPolicy Bypass -File scripts\setup-laptop.ps1 -Role host

param(
  [ValidateSet('host', 'client')]
  [string]$Role = 'client',
  [switch]$NoLaunch
)

$ErrorActionPreference = 'Continue'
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
if ($LASTEXITCODE -ne 0) { throw "npm install gagal (exit=$LASTEXITCODE)." }

# Pastikan binary Electron & esbuild benar-benar terpasang (termasuk kalau npm memblokir install-scripts)
Write-Host "[..] Memverifikasi binary Electron & esbuild..." -ForegroundColor Yellow
node (Join-Path $root 'scripts\ensure-electron.mjs')
if ($LASTEXITCODE -ne 0) {
  throw "Unduhan Electron gagal. Lihat pesan ERROR di atas, cek koneksi internet, lalu jalankan script ini lagi."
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

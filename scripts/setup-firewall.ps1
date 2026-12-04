# Nuggas Hub — Windows Firewall Helper (Jalankan sebagai Administrator di PC Host)
# Membuka 4 port LAN yang diperlukan:
# - TCP 7890: Control Server (HTTP API + WebSocket Chat & Presenter Lock)
# - TCP 7880: LiveKit Signaling (WebSocket)
# - TCP 7881: LiveKit WebRTC TCP Fallback
# - UDP 7882: LiveKit WebRTC Media Single-Port Mux

$ErrorActionPreference = "Stop"

$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
  Write-Error "Script ini harus dijalankan sebagai Administrator (Run as Administrator)."
  exit 1
}

$rules = @(
  @{ Name = "Nuggas Hub Control (TCP 7890)"; Protocol = "TCP"; Port = 7890 },
  @{ Name = "Nuggas Hub LiveKit HTTP (TCP 7880)"; Protocol = "TCP"; Port = 7880 },
  @{ Name = "Nuggas Hub LiveKit RTC TCP (TCP 7881)"; Protocol = "TCP"; Port = 7881 },
  @{ Name = "Nuggas Hub LiveKit RTC UDP (UDP 7882)"; Protocol = "UDP"; Port = 7882 }
)

foreach ($rule in $rules) {
  $existing = Get-NetFirewallRule -DisplayName $rule.Name -ErrorAction SilentlyContinue
  if ($existing) {
    Write-Host "[OK] Rule sudah ada: $($rule.Name)" -ForegroundColor Yellow
  } else {
    New-NetFirewallRule `
      -DisplayName $rule.Name `
      -Direction Inbound `
      -Protocol $rule.Protocol `
      -LocalPort $rule.Port `
      -Profile Private,Domain `
      -Action Allow | Out-Null
    Write-Host "[+] Rule ditambahkan: $($rule.Name)" -ForegroundColor Green
  }
}

Write-Host "`nSelesai! Semua port LAN Nuggas Hub sudah dibuka untuk jaringan Private/Domain." -ForegroundColor Cyan

# Nuggas Hub

Aplikasi komunikasi & presentasi multi-presenter untuk Windows ala Discord yang berjalan sepenuhnya di jaringan lokal (**WiFi / LAN**).

## Fitur Utama
- **Mode Host & Join di LAN:** Satu PC bertindak sebagai Host (menjalankan Control Server + LiveKit SFU secara otomatis), PC lain tinggal Join lewat IP/kode/QR.
- **Exclusive Active Screen Share (+ Audio):** Maksimal 1 layar presentasi aktif pada satu waktu. Presenter baru mengajukan giliran lewat tombol **Ajukan Presentasi** dengan notifikasi real-time ke presenter aktif dan seluruh peserta.
- **Webcam, Voice & Chat Lokal:** Ditenagai WebRTC (LiveKit SFU) + WebSocket lokal untuk latensi rendah dan kualitas tajam di LAN.
- **Panel Statistik Real-Time (`getStats`):** Pantau bitrate, FPS, resolusi, packet loss, codec, dan status hardware encoder sejak awal.

## Rencana Pengembangan
Lihat dokumen rencana lengkap dan status progres per fase di [`PLAN.md`](./PLAN.md).

## Persiapan Development (Windows)
1. Install dependencies:
   ```powershell
   npm install
   ```
2. Unduh binary resmi `livekit-server.exe` ke `resources/bin/`:
   ```powershell
   npm run setup:livekit
   ```
3. Jalankan mode dev di 1 PC (Host + Client bersamaan untuk testing):
   ```powershell
   npm run dev
   ```
   Untuk membuka instance ke-2 (simulasi client kedua di PC yang sama):
   ```powershell
   npm run dev:client
   ```
4. *(Opsional untuk tes lintas laptop di LAN)* Buka port Windows Firewall pada PC Host (jalankan PowerShell as Administrator):
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts/setup-firewall.ps1
   ```

# Nuggas Hub — Master Plan & Arsitektur Proyek

**Nuggas Hub** adalah aplikasi desktop Windows ala Discord yang berjalan sepenuhnya di jaringan lokal (**WiFi/LAN**), dengan fokus utama untuk **presentasi multi-presenter** (screen share kualitas tinggi + audio, webcam, voice, dan chat) tanpa butuh internet.

> **Status:** Dokumen rencana final (revisi 4 Desember 2026) — menjadi *source of truth* untuk seluruh fase pengembangan dan pelacakan progres di GitHub.

---

## 1. Tujuan & Aturan Inti Produk

### Skenario Utama: Presentasi / Multi-Presenter via LAN
1. **Exclusive Active Screen Share (+ System Audio)**
   - Di dalam sebuah voice/presentation channel, **hanya 1 layar (1 presenter aktif)** yang boleh membagikan screen beserta audionya pada satu waktu.
   - Jika peserta lain mencoba presentasi saat sudah ada yang share screen, sistem **menolak penimpaan langsung** (divalidasi di sisi UI **dan** di sisi Host Control Server).
   - Presenter aktif **harus menutup/menghentikan share screen terlebih dahulu** sebelum presenter lain dapat mengambil layar.
2. **Mekanisme "Ajukan Presentasi" (Presenter Request & Handover)**
   - Saat layar sedang dipakai User A, tombol share screen untuk User B berubah menjadi **"Ajukan Presentasi"**.
   - Ketika User B mengklik **Ajukan Presentasi**, server menyimpan permintaan tersebut ke antrean/daftar pengaju dan mengirim **notifikasi real-time** ke seluruh peserta (khususnya banner/toast mencolok + bunyi notifikasi ke presenter aktif & Host):
     > *"🔔 [Nama User B] mengajukan giliran presentasi"*
   - Presenter aktif dapat menekan **"Selesai / Serahkan Layar"** (dan Host memiliki tombol darurat **"Paksa Hentikan"** sebagai moderator fallback).
   - Begitu layar kosong, pengaju pertama di antrean langsung mendapat notifikasi/prompt bahwa giliran presentasinya siap dimulai.
3. **Kualitas Presentasi Optimal di LAN**
   - Karena hanya 1 screen share aktif dalam 1 waktu, bandwidth LAN/WiFi tidak terpecah dan bisa dimaksimalkan untuk teks/slide tajam (`contentHint = 'detail'` untuk PPT/coding, `'motion'` untuk video/demo animasi).

---

## 2. Arsitektur & Keputusan Teknis Final

| Lapisan | Pilihan Final | Alasan & Catatan Penting |
|---|---|---|
| **Desktop Shell** | **Electron + `electron-vite` + React + TypeScript** | WebRTC Chromium paling stabil & konsisten di Windows, HMR cepat untuk vibe coding |
| **Styling & State** | **Tailwind CSS + Lucide Icons + Zustand** | Cepat membangun layout 3-kolom ala Discord, state real-time bersih |
| **Media SFU** | **LiveKit Server (`livekit-server.exe`) + `livekit-client`** | Binary Go tunggal tanpa Docker/Redis, mudah di-bundle di Host |
| **Host Control Plane** | **Node HTTP + WebSocket (`ws`) + `livekit-server-sdk`** | Berjalan di main process Host untuk JWT token, exclusive presenter lock, antrean presentasi, channel, chat, presence, dan file upload HTTP |
| **Database (Fase 2)** | **SQLite tanpa compile C++** (`node:sqlite` / `sql.js`) | **KEPUTUSAN TERKUNCI:** Hindari `better-sqlite3` untuk menghindari masalah Visual Studio C++ Build Tools & Electron ABI rebuild di Windows |
| **Shortcut (Fase 2)** | **Global Toggle Mute/Deafen** (`globalShortcut` Electron) | **KEPUTUSAN TERKUNCI:** `globalShortcut` tidak punya event `keyup`; true hold-to-talk PTT (`uiohook-napi`) ditunda sebagai upgrade opsional v2 |
| **System Audio Share** | **Electron `setDisplayMediaRequestHandler` (`audio: 'loopback'`)** | WASAPI native Windows tanpa VB-Cable. Catatan v1: menangkap seluruh audio sistem (tampilkan peringatan potensi echo). Per-app WASAPI isolation masuk roadmap v2 |
| **File Sharing (Fase 2)** | **HTTP Multipart Upload / Static Serving di Host** | Tidak membebani WebSocket/LiveKit DataChannel, kencang di LAN |
| **Discovery** | **IP:Port / Room Code / QR (utama) + mDNS/Bonjour (bonus)** | Host wajib menyediakan **dropdown pilih Network Interface (NIC)** agar tidak nyasar ke IP virtual WSL/Hyper-V/VPN |
| **Installer (Fase 4)** | **`electron-builder`** | Bundle `livekit-server.exe` via `extraResources` + helper aturan Windows Firewall |

### Arsitektur Server → Channel (Zero Refactor Fase 1 → Fase 2)
- 1 PC **Host** = 1 Server **Nuggas Hub** (`HTTP/WS Control Port: 7890`, `LiveKit Signaling: 7880`, `LiveKit RTC TCP: 7881`, `LiveKit RTC UDP Mux: 7882`).
- Struktur data sejak awal sudah mendukung banyak **Text Channel** (`#general`, dll.) dan **Voice/Presentation Channel** (`Main Stage`, dll.).
- Pemetaan: **1 Voice Channel = 1 LiveKit Room**. User tetap tersambung ke Control Server WebSocket (chat, presence, notifikasi antrean presenter) walau sedang berpindah Voice Channel.

### Konfigurasi Wajib LiveKit untuk LAN
Host akan membuat file `livekit.yaml` otomatis sebelum menjalankan `livekit-server.exe`:
```yaml
port: 7880
bind_address: 0.0.0.0
keys:
  <generated_api_key>: <generated_api_secret>
rtc:
  tcp_port: 7881
  udp_port: 7882
  use_external_ip: false
  node_ip: <SELECTED_HOST_LAN_IP>
```
> Memakai **single UDP port (`7882`)** membuat aturan Windows Firewall sangat bersih (hanya 4 port: TCP 7890, TCP 7880, TCP 7881, UDP 7882).

### Pengaman Operasional Host
- **`powerSaveBlocker`**: aktif otomatis selama mode Host berjalan agar PC Host tidak sleep saat sesi presentasi berlangsung.
- **Process Cleanup**: memastikan child process `livekit-server.exe` dimatikan bersih saat Host berhenti atau aplikasi ditutup.
- **Dev Multi-Instance di 1 PC**: script `npm run dev:host` dan `npm run dev:client` memakai `--user-data-dir` terpisah agar pengembangan & pengujian Host ↔ Client bisa langsung dilakukan di 1 PC sebelum dites lintas laptop via WiFi.

---

## 3. Tahapan Pengerjaan (Roadmap)

### Fase 0: Pondasi & PoC LAN (Target Saat Ini)
- [x] Evaluasi arsitektur & finalisasi `PLAN.md`
- [x] Inisialisasi Git & struktur repo siap GitHub
- [x] Scaffold project (`electron-vite` + React + TS + Tailwind + Zustand)
- [x] Script unduh otomatis `livekit-server.exe` (`npm run setup:livekit`)
- [x] Host Control Server (HTTP `/api/join` + `/api/info`, WS state, LiveKit launcher + cleanup, NIC IP selector, `powerSaveBlocker`)
- [x] Custom Screen Picker UI (`desktopCapturer` thumbnail monitor & window + toggle system audio + preset `detail`/`motion`)
- [x] **Exclusive Active Presenter Lock + Tombol "Ajukan Presentasi" + Notifikasi Real-Time**
- [x] Cam + Mic + Viewer Stage (tampilan layar presentasi besar + peserta)
- [x] **Panel Statistik Live (`getStats`)** sejak awal (bitrate, FPS, resolusi, packet loss, codec, `encoderImplementation`)
- [x] Mode dev 2-window di 1 PC (`dev` + `dev:client`) + script helper Firewall Windows
- [ ] **Verifikasi lapangan:** tes di 2 laptop lewat WiFi/LAN (cek firewall, AP isolation, kualitas bitrate & latensi)

**Gerbang Keputusan Fase 0:** Jika PoC berjalan stabil di 2 perangkat LAN dan alur lock/pengajuan presenter mulus, lanjut ke Fase 1.

---

### Fase 1: MVP Inti — Nuggas Hub Siap Pakai
- [ ] Layout 3-kolom ala Discord (Sidebar Channel, Stage Presentasi / Grid Cam, Panel Chat & Peserta)
- [ ] Lobby Host / Join yang rapi (Password Room, tampilkan IP/Kode + QR Code, simpan histori server terakhir)
- [ ] Chat teks real-time via WebSocket Control Server (terhubung ke channel `#general`)
- [ ] Daftar user online & status (sedang bicara / presenting / mengantre presentasi / mute)
- [ ] Kontrol audio dasar (pilih input mic, output speaker, mute/deafen, indikator speaking)
- [ ] Auto-reconnect client saat WiFi kedip & pemberitahuan jelas jika Host berhenti

---

### Fase 2: Rasa Discord & Manajemen Presentasi Lanjut
- [ ] Multi Text Channel & Multi Voice/Presentation Channel (tambah/hapus channel oleh Host)
- [ ] Riwayat chat persisten dengan **SQLite tanpa compile C++** (`node:sqlite` / `sql.js`)
- [ ] Kirim gambar & file materi presentasi (PDF/PPTX/gambar) via HTTP Upload di Host + preview di chat
- [ ] **Global Toggle Mute/Deafen** via `globalShortcut` Electron (ingat: PTT hold-to-talk native ditunda ke v2)
- [ ] Notifikasi desktop & efek suara (user join, permintaan presentasi, giliran presentasi tiba, mention chat)
- [ ] Fitur moderator Host: Force Stop screen share, atur urutan antrean presenter, kick peserta

---

### Fase 3: Tuning Kualitas Presentasi LAN
- [ ] Preset kualitas cepat: `PPT Tajam (1080p30 Detail)`, `Presentasi Halus (1080p60)`, `Ultra (1440p30/60)`
- [ ] Pilihan codec (VP8 / VP9 / H.264 / AV1) + pengecekan hardware acceleration di panel stats
- [ ] Simulcast adaptif (penonton WiFi lambat tetap lancar tanpa menurunkan kualitas presenter)
- [ ] Perbaikan UX audio loopback (peringatan echo otomatis, uji volume lokal)
- [ ] Mode Fullscreen / Pop-out stage & zoom slide untuk penonton

---

### Fase 4: Packaging, Distribusi & Finishing
- [ ] Build installer Windows (`.exe` NSIS) via `electron-builder` dengan bundling `livekit-server.exe`
- [ ] Helper / installer otomatis menambahkan aturan Windows Firewall (TCP 7890, 7880, 7881 & UDP 7882)
- [ ] Auto-discovery mDNS/Bonjour di LAN sebagai pelengkap IP/QR
- [ ] Stress test di 5–15 perangkat secara bersamaan di LAN/WiFi
- [ ] Logging terstruktur & error reporting lokal untuk troubleshooting cepat

### Backlog Opsional (v2+)
- [ ] Per-app Windows WASAPI Process Loopback (native C++ addon untuk exclude audio app sendiri agar bebas echo 100%)
- [ ] True Hold-to-Talk Push-to-Talk global (`uiohook-napi`)
- [ ] Rekam sesi presentasi lokal di Host

---

## 4. Workflow Git & GitHub

Agar histori perubahan jelas dan mudah dipantau di GitHub:
- **Branch utama:** `main` (selalu dalam kondisi bisa di-build).
- **Branch fitur/fase (opsional saat fitur besar):** `feat/fase-0-poc`, `feat/fase-1-mvp`, dst.
- **Konvensi Commit (Conventional Commits):**
  - `docs:` perubahan rencana/dokumentasi (`docs: initialize Nuggas Hub master plan`)
  - `chore:` setup tooling, config, dependency
  - `feat:` fitur baru (`feat(presenter): enforce exclusive screen share lock and request queue`)
  - `fix:` perbaikan bug
- **Binary besar tidak di-commit ke Git:** `resources/bin/livekit-server.exe` masuk `.gitignore`; developer cukup menjalankan `npm run setup:livekit` sekali setelah clone.

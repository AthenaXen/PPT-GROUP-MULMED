# Nuggas Hub — Architecture & Development Plan

**Nuggas Hub** is a Windows desktop application for local-network (**WiFi / LAN**) multi-presenter sessions, combining high-bitrate screen sharing, system audio, webcam, voice, and real-time chat without requiring internet access.

---

## 1. Core Product Rules

### Exclusive Multi-Presenter Stage
1. **Single Active Screen Share (+ System Audio)**
   - Only **one presenter** may share a screen (and Windows WASAPI loopback audio) at any moment per stage channel.
   - Direct overwrites are blocked at both the UI layer and the Host Control Server (`presenter:claim`).
   - The active presenter must close/stop sharing before the next presenter takes over.
2. **Request-to-Present Queue & Handover**
   - While a screen is active, other participants see a **Request to Present** action.
   - Requesting enters the participant into the ordered queue and broadcasts a real-time toast + audio chime to the active presenter and room.
   - When the active presenter stops sharing (or disconnects after the grace period, or is force-stopped by the Host), the next requester is automatically granted the stage (`presenter:turn_ready`).
3. **High-Clarity LAN Streaming**
   - A single active screen stream allows pushing crisp high-bitrate video on local WiFi/Ethernet (`contentHint: 'detail'` for slides/code, `'motion'` for videos/demos).

---

## 2. Architecture & Locked Decisions

| Layer | Choice | Notes |
|---|---|---|
| **Desktop Shell** | Electron + `electron-vite` + React + TypeScript | Predictable Chromium WebRTC stack and fast HMR |
| **UI & State** | Tailwind CSS + Lucide + Zustand | Simple 2-area layout (wide stage + collapsible right panel), Blue & Highlighter Green palette |
| **Media SFU** | LiveKit Server (`livekit-server.exe`) + `livekit-client` | Single Go binary bundled via `extraResources` — no Docker or Redis needed |
| **Host Control Plane** | Node HTTP + WebSocket (`ws`) + `livekit-server-sdk` | Runs in Host main process: JWT signing, exclusive presenter lock, queue, chat, heartbeat, resumable sessions |
| **Persistence (Phase 2)** | **Zero-C++ SQLite** (`node:sqlite` / `sql.js`) | **Locked:** avoid `better-sqlite3` to prevent Windows C++ Build Tools & Electron ABI rebuild issues |
| **Global Shortcuts (Phase 2)** | **Global Toggle Mute/Deafen** (`globalShortcut`) | **Locked:** Electron `globalShortcut` lacks `keyup`; true hold-to-talk PTT (`uiohook-napi`) is deferred to v2+ |
| **System Audio** | Electron `setDisplayMediaRequestHandler` (`audio: 'loopback'`) | Native Windows WASAPI loopback (v1 captures full system mix; per-app WASAPI exclusion is v2+) |
| **Distribution** | `electron-builder` NSIS `.exe` + GitHub Releases | Automated builds via `.github/workflows/release.yml` + 1-line installer `scripts/install.ps1` |

### LiveKit LAN Configuration
Generated automatically by the Host into `%APPDATA%/Nuggas Hub/livekit.lan.yaml`:
```yaml
port: 7880
bind_addresses:
  - "0.0.0.0"
keys:
  <session_api_key>: <session_api_secret>
rtc:
  tcp_port: 7881
  udp_port: 7882
  use_external_ip: false
  node_ip: <SELECTED_HOST_LAN_IP>
```
Using a single UDP mux port (`7882`) keeps Windows Firewall configuration minimal (4 ports total: TCP `7890, 7880, 7881` and UDP `7882`).

### Stability & Crash Protections
- Local Crashpad dumps + persistent file log (`%APPDATA%/Nuggas Hub/logs/nuggas-hub.log`)
- Main-process `uncaughtException`, `unhandledRejection`, `render-process-gone`, and `child-process-gone` handlers
- Full WebSocket error handling (`ECONNRESET` safe), 12–15s heartbeat pings, automatic client reconnect, and 10s disconnect grace period
- Toggleable **Safe GPU Mode** (`app.disableHardwareAcceleration()`) for dual-GPU Windows laptops
- `powerSaveBlocker` active while hosting so the Host PC does not sleep mid-presentation

---

## 3. Roadmap & Progress

### Phase 0 — Foundation, LAN PoC & Packaging
- [x] Finalize architecture & GitHub repository workflow
- [x] Scaffold `electron-vite` + React + TypeScript + Tailwind + Zustand
- [x] Automated `livekit-server.exe` download script (`npm run setup:livekit`)
- [x] Host Control Server (HTTP `/api/info`, `/api/join` JWT, WS state, NIC IP selector, `powerSaveBlocker`)
- [x] Custom Screen Picker (`desktopCapturer` thumbnails, quality presets, WASAPI loopback toggle)
- [x] Exclusive Active Presenter Lock + Request-to-Present Queue + real-time notifications
- [x] Webcam, microphone, stage viewer, and live WebRTC `getStats()` overlay
- [x] Stability hardening (WS error guards, heartbeat, auto-reconnect, crash logger, Safe GPU mode)
- [x] Simplified Blue & Highlighter Green UI
- [x] Windows `.exe` NSIS installer (`electron-builder`), custom icon, 1-line installer (`scripts/install.ps1`), and GitHub Actions Release workflow
- [ ] Extended multi-laptop LAN stress test after stability fixes

### Phase 1 — Core MVP Polish
- [ ] Save recent Host addresses & user display name locally
- [ ] Audio input/output device selector (mic & speaker picker)
- [ ] Audio level meter & mic test in Lobby/Settings
- [ ] In-app Windows Firewall check/helper button on Host

### Phase 2 — Rich Collaboration & Presenter Controls
- [ ] Multiple text & presentation stage channels (1 stage = 1 LiveKit room)
- [ ] Persistent chat history via zero-C++ SQLite (`node:sqlite` / `sql.js`)
- [ ] Slide/file sharing (PDF, PPTX, images) via Host HTTP upload & download
- [ ] Global Toggle Mute / Deafen shortcut (`globalShortcut`)
- [ ] Host queue controls (reorder queue, remove requester, kick user)

### Phase 3 — LAN Quality Tuning
- [ ] Codec selector (VP8 / VP9 / H.264 / AV1) + GPU hardware encoder indicator
- [ ] Adaptive simulcast option for mixed WiFi environments
- [ ] Viewer slide zoom & pan controls in fullscreen mode

### Phase 4 — Final Release Polish
- [ ] Optional LAN mDNS/Bonjour auto-discovery alongside IP & QR
- [ ] Auto-update check against GitHub Releases
- [ ] 5–15 device LAN load testing

### Future Backlog (v2+)
- [ ] Per-app Windows WASAPI process loopback addon (exclude app voice audio for zero echo)
- [ ] Global Hold-to-Talk Push-to-Talk (`uiohook-napi`)
- [ ] Local presentation recording on Host

# Nuggas Hub

A lightweight, local-network (**WiFi / LAN**) Windows desktop app for multi-presenter sessions, high-clarity screen sharing with system audio, voice, webcam, and real-time chat — no internet required during meetings.

> A personal project built together with close friends in Indonesia.

---

## Quick Install (Windows 10 / 11)

Run this single line in **PowerShell** — no Node.js or Git required. It downloads the latest `.exe` installer from GitHub Releases, creates a **Desktop** and **Start Menu** shortcut, and launches **Nuggas Hub**:

```powershell
irm https://raw.githubusercontent.com/AthenaXen/PPT-GROUP-MULMED/main/scripts/install.ps1 | iex
```

You can also download `Nuggas-Hub-Setup-*.exe` directly from the [Releases](https://github.com/AthenaXen/PPT-GROUP-MULMED/releases) page.

---

## Key Features

- **One-Click LAN Host & Join:** One PC acts as Host (automatically launching the bundled LiveKit SFU + local Control Server), while everyone else joins via LAN IP or QR code.
- **Exclusive Active Screen Share (+ System Audio):** Only **one presenter** can share a screen at a time so LAN bandwidth stays sharp for slides and code.
- **Request-to-Present Handover Queue:** Other participants click **Ajukan Presentasi** to notify the active presenter and room in real time. Once the current presenter stops sharing, the next person in queue is automatically given the stage.
- **Voice, Webcam & Real-Time Chat:** Low-latency WebRTC media via LiveKit SFU plus resilient WebSocket chat with automatic reconnection and a 10-second WiFi-drop grace period.
- **Live LAN Diagnostics (`getStats`) & Safe GPU Mode:** Inspect real-time bitrate, FPS, resolution, codec, packet loss, and toggle Safe GPU Mode for dual-GPU laptops.

---

## Host Firewall Setup (LAN)

On the **Host PC**, if other laptops on the same WiFi/LAN cannot connect, open the required local ports (TCP `7890, 7880, 7881` and UDP `7882`) by running PowerShell as **Administrator**:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/setup-firewall.ps1
```

Also make sure your Windows WiFi network profile is set to **Private** (and that your router does not enable AP/Client Isolation).

---

## Development Setup

Requirements: **Node.js 22+ LTS** and **Git** on Windows.

```powershell
git clone https://github.com/AthenaXen/PPT-GROUP-MULMED.git
cd PPT-GROUP-MULMED
npm install
npm run setup:livekit
npm run dev
```

| Script | Description |
|---|---|
| `npm run setup:livekit` | Downloads the official Windows `livekit-server.exe` binary into `resources/bin/` |
| `npm run dev` | Starts Electron + Vite dev server |
| `npm run dev:client` | Launches a second isolated Electron window on the same PC for Host + Client testing |
| `npm run typecheck` | Runs TypeScript checks for main, preload, and renderer |
| `npm run build` | Builds production bundles into `out/` |
| `npm run dist:win` | Packages the standalone Windows NSIS installer (`release/Nuggas-Hub-Setup-*.exe`) |

---

## Roadmap

See [PLAN.md](./PLAN.md) for the full architecture, locked engineering decisions, and phase-by-phase progress.

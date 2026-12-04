# Nuggas Hub
<sub>Nuggas Hub — aplikasi presentasi & komunikasi lokal ala Discord</sub>

> 💙 **这是一个个人项目,与我的印尼好朋友们(Indonesian friends)一起完成。**
> <sub>Ini adalah project pribadi yang dikerjakan bersama sahabat dan teman-teman orang Indonesia.</sub>

**Nuggas Hub** 是一款运行在 Windows 上的类 Discord 桌面应用,完全在局域网(**WiFi / LAN**)内工作,无需互联网,专为**多人轮流演示(PPT)**而设计。
<sub>Aplikasi desktop Windows ala Discord yang berjalan sepenuhnya di jaringan lokal (WiFi / LAN) tanpa internet, khusus untuk presentasi multi-presenter bergiliran.</sub>

---

## ✨ 主要功能 
<sub>Fitur Utama</sub>

- **主机 / 加入模式(Host & Join):** 一台电脑作为主机,自动启动控制服务器与 LiveKit SFU,其他电脑通过 IP / 房间码 / 二维码加入。
  <sub>Satu PC jadi Host (Control Server + LiveKit SFU otomatis), PC lain Join lewat IP / kode / QR.</sub>
- **独占式屏幕共享(含系统音频):** 同一时间**只允许 1 个演示者**共享屏幕。其他人需点击 **「申请演示(Ajukan Presentasi)」**,系统会实时通知当前演示者和所有人。
  <sub>Maksimal 1 layar presentasi aktif (+ audio sistem). Presenter lain mengajukan giliran lewat tombol "Ajukan Presentasi" dengan notifikasi real-time.</sub>
- **摄像头、语音与聊天:** 基于 WebRTC(LiveKit SFU)与本地 WebSocket,延迟低、画面清晰。
  <sub>Webcam, voice, dan chat lokal dengan latensi rendah.</sub>
- **实时统计面板(`getStats`):** 随时查看码率、帧率、分辨率、丢包、编码器与硬件加速状态。
  <sub>Panel statistik real-time: bitrate, FPS, resolusi, packet loss, codec, encoder.</sub>

---

## 🗺️ 开发计划 
<sub>Rencana Pengembangan</sub>

完整计划与各阶段进度请见 [`PLAN.md`](./PLAN.md)。
<sub>Rencana lengkap dan status progres tiap fase ada di PLAN.md.</sub>

---

## 🛠️ 开发环境搭建(Windows)
<sub>Persiapan Development (Windows)</sub>

1. 安装依赖 <sub>(install dependencies)</sub>:
   ```powershell
   npm install
   ```
2. 下载官方 `livekit-server.exe` 到 `resources/bin/` <sub>(unduh binary LiveKit)</sub>:
   ```powershell
   npm run setup:livekit
   ```
3. 在同一台电脑上启动开发模式(主机 + 客户端测试) <sub>(jalankan mode dev di 1 PC)</sub>:
   ```powershell
   npm run dev
   ```
   打开第二个实例,模拟第二位客户端 <sub>(buka instance ke-2 sebagai client kedua)</sub>:
   ```powershell
   npm run dev:client
   ```
4. *(可选 / opsional)* 跨电脑局域网测试前,在主机上以**管理员身份**开放 Windows 防火墙端口:
   <sub>Sebelum tes lintas laptop di LAN, buka port Firewall Windows di PC Host (PowerShell as Administrator):</sub>
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts/setup-firewall.ps1
   ```

---

## 🤝 关于本项目
<sub>Tentang Project Ini</sub>

这是一个**个人项目**,由我和几位**印度尼西亚的好朋友**一起边学边做,欢迎大家一起交流、提建议。
<sub>Project pribadi yang kami kerjakan bareng sahabat-sahabat dari Indonesia sambil belajar. Saran dan masukan sangat diterima!</sub>

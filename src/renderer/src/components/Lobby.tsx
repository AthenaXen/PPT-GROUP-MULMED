import React, { useEffect, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  MonitorPlay,
  Network,
  Radio,
  RefreshCw,
  Server,
  ShieldCheck,
  Users,
  Wifi
} from 'lucide-react'
import {
  DEFAULT_CONTROL_PORT,
  type HostStatus,
  type NetworkInterfaceInfo,
  type ServerInfoResponse
} from '@shared/types'
import { fetchServerInfo, normalizeBaseUrl } from '../services/controlClient'
import { hubController } from '../services/hubController'
import { DiagnosticsModal } from './DiagnosticsModal'

export const Lobby: React.FC = () => {
  const [mode, setMode] = useState<'host' | 'join'>('host')
  const [instanceLabel, setInstanceLabel] = useState<string | null>(null)
  const [safeGpuActive, setSafeGpuActive] = useState(false)
  const [showDiagnostics, setShowDiagnostics] = useState(false)
  const [interfaces, setInterfaces] = useState<NetworkInterfaceInfo[]>([])
  const [hostStatus, setHostStatus] = useState<HostStatus | null>(null)

  // Host fields
  const [serverName, setServerName] = useState('Nuggas Hub — Ruang Presentasi')
  const [hostUsername, setHostUsername] = useState('Host')
  const [bindIp, setBindIp] = useState('')
  const [hostPassword, setHostPassword] = useState('')

  // Join fields
  const [joinUsername, setJoinUsername] = useState('Presenter')
  const [joinAddress, setJoinAddress] = useState(`127.0.0.1:${DEFAULT_CONTROL_PORT}`)
  const [joinPassword, setJoinPassword] = useState('')
  const [probeInfo, setProbeInfo] = useState<ServerInfoResponse | null>(null)
  const [probing, setProbing] = useState(false)

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadSystemInfo = async (): Promise<void> => {
    const [appInfo, nics, status] = await Promise.all([
      window.nuggas.getAppInfo(),
      window.nuggas.listNetworkInterfaces(),
      window.nuggas.getHostStatus()
    ])
    setInstanceLabel(appInfo.instanceLabel)
    setSafeGpuActive(appInfo.safeGpu)
    if (appInfo.instanceLabel) {
      setMode('join')
      setJoinUsername(`Client-${appInfo.instanceLabel.replace(/[^a-zA-Z0-9]/g, '')}`)
    }
    setInterfaces(nics)
    setHostStatus(status)
    if (nics.length > 0 && !bindIp) {
      const preferred = nics.find((n) => n.recommended) ?? nics[0]
      setBindIp(preferred.address)
    }
  }

  useEffect(() => {
    void loadSystemInfo()
  }, [])

  const handleProbeServer = async (): Promise<void> => {
    setError(null)
    setProbeInfo(null)
    setProbing(true)
    try {
      const base = normalizeBaseUrl(joinAddress)
      const info = await fetchServerInfo(base)
      setProbeInfo(info)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tidak dapat menghubungi Host.')
    } finally {
      setProbing(false)
    }
  }

  const handleHostSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    setError(null)
    if (!hostUsername.trim()) {
      setError('Nama pengguna wajib diisi.')
      return
    }
    if (!bindIp) {
      setError('Pilih alamat IP LAN terlebih dahulu.')
      return
    }
    setSubmitting(true)
    try {
      await hubController.startHostAndJoin({
        serverName: serverName.trim() || 'Nuggas Hub',
        username: hostUsername.trim(),
        bindIp,
        password: hostPassword.trim() || undefined
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleJoinSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    setError(null)
    if (!joinUsername.trim()) {
      setError('Nama pengguna wajib diisi.')
      return
    }
    if (!joinAddress.trim()) {
      setError('Alamat IP Host wajib diisi.')
      return
    }
    setSubmitting(true)
    try {
      await hubController.joinRoom({
        address: joinAddress.trim(),
        username: joinUsername.trim(),
        password: joinPassword.trim() || undefined,
        hasPassword: probeInfo?.hasPassword
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex h-full w-full items-center justify-center bg-[#111214] p-6 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl border border-[#2b2d31] bg-[#1e1f22] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="border-b border-[#2b2d31] bg-gradient-to-r from-[#5865f2]/20 via-[#1e1f22] to-[#1e1f22] px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#5865f2] text-white shadow-lg shadow-[#5865f2]/25">
                <MonitorPlay className="h-6 w-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold tracking-tight text-white">Nuggas Hub</h1>
                  <span className="rounded-md bg-[#5865f2]/20 px-2 py-0.5 text-[11px] font-semibold text-[#99a4ff]">
                    LAN • PoC v0.1
                  </span>
                  {instanceLabel && (
                    <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                      Dev: {instanceLabel}
                    </span>
                  )}
                  {safeGpuActive && (
                    <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                      Safe GPU
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-sm text-[#949ba4]">
                  Hub Presentasi Multi-Presenter & Voice Lokal via WiFi / LAN
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowDiagnostics(true)}
                className="flex items-center gap-1.5 rounded-lg border border-[#35373c] bg-[#2b2d31] px-2.5 py-2 text-xs font-semibold text-[#dbdee1] hover:bg-[#35373c] hover:text-white transition"
                title="Diagnostik, Crash Log & Mode Grafis Aman"
              >
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                <span>Log / Safe GPU</span>
              </button>
              <button
                type="button"
                onClick={() => void loadSystemInfo()}
                className="rounded-lg border border-[#35373c] bg-[#2b2d31] p-2 text-[#b5bac1] hover:bg-[#35373c] hover:text-white transition"
                title="Refresh network interfaces"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-2 bg-[#16171a] p-2 border-b border-[#2b2d31]">
          <button
            type="button"
            onClick={() => {
              setMode('host')
              setError(null)
            }}
            className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition ${
              mode === 'host'
                ? 'bg-[#5865f2] text-white shadow'
                : 'text-[#949ba4] hover:bg-[#2b2d31] hover:text-[#f2f3f5]'
            }`}
          >
            <Server className="h-4 w-4" />
            Buat Server (Host)
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('join')
              setError(null)
            }}
            className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition ${
              mode === 'join'
                ? 'bg-[#5865f2] text-white shadow'
                : 'text-[#949ba4] hover:bg-[#2b2d31] hover:text-[#f2f3f5]'
            }`}
          >
            <Wifi className="h-4 w-4" />
            Gabung Server (Join)
          </button>
        </div>

        <div className="p-8">
          {error && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {mode === 'host' ? (
            <form onSubmit={(e) => void handleHostSubmit(e)} className="space-y-4">
              {/* Binary status check */}
              <div
                className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs ${
                  hostStatus?.livekitBinaryReady
                    ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-200'
                    : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                }`}
              >
                <div className="flex items-center gap-2">
                  {hostStatus?.livekitBinaryReady ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-amber-400" />
                  )}
                  <span>
                    {hostStatus?.livekitBinaryReady
                      ? 'LiveKit SFU Server (livekit-server.exe) siap dijalankan di LAN'
                      : 'livekit-server.exe belum terunduh — jalankan "npm run setup:livekit"'}
                  </span>
                </div>
                <span className="font-mono text-[11px] opacity-80">TCP 7880/7890 • UDP 7882</span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#b5bac1]">
                    Nama Server
                  </label>
                  <input
                    type="text"
                    value={serverName}
                    onChange={(e) => setServerName(e.target.value)}
                    placeholder="Nuggas Hub"
                    className="w-full rounded-lg border border-[#35373c] bg-[#111214] px-3.5 py-2.5 text-sm text-white placeholder-[#6d6f78] focus:border-[#5865f2] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#b5bac1]">
                    Nama Kamu (Host)
                  </label>
                  <input
                    type="text"
                    value={hostUsername}
                    onChange={(e) => setHostUsername(e.target.value)}
                    placeholder="Nama Presenter / Host"
                    className="w-full rounded-lg border border-[#35373c] bg-[#111214] px-3.5 py-2.5 text-sm text-white placeholder-[#6d6f78] focus:border-[#5865f2] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#b5bac1]">
                  <Network className="h-3.5 w-3.5" />
                  Network Interface (IP LAN Host)
                </label>
                <select
                  value={bindIp}
                  onChange={(e) => setBindIp(e.target.value)}
                  className="w-full rounded-lg border border-[#35373c] bg-[#111214] px-3.5 py-2.5 text-sm text-white focus:border-[#5865f2] focus:outline-none"
                >
                  {interfaces.map((nic) => (
                    <option key={`${nic.name}-${nic.address}`} value={nic.address}>
                      {nic.address} — {nic.name}
                      {nic.recommended ? ' ★ Disarankan' : nic.isVirtual ? ' (Virtual)' : ''}
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-xs text-[#949ba4]">
                  Pilih adapter Wi-Fi atau Ethernet yang tersambung ke jaringan lokal yang sama dengan peserta lain.
                </p>
              </div>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#b5bac1]">
                  <KeyRound className="h-3.5 w-3.5" />
                  Password Room (Opsional)
                </label>
                <input
                  type="password"
                  value={hostPassword}
                  onChange={(e) => setHostPassword(e.target.value)}
                  placeholder="Kosongkan jika bebas masuk di LAN"
                  className="w-full rounded-lg border border-[#35373c] bg-[#111214] px-3.5 py-2.5 text-sm text-white placeholder-[#6d6f78] focus:border-[#5865f2] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !hostStatus?.livekitBinaryReady}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#5865f2] py-3 text-sm font-semibold text-white shadow-lg shadow-[#5865f2]/20 hover:bg-[#4752c4] disabled:cursor-not-allowed disabled:opacity-50 transition"
              >
                <Radio className="h-4 w-4" />
                {submitting ? 'Menyalakan LiveKit & Control Server...' : 'Mulai Host & Masuk Panggung'}
              </button>
            </form>
          ) : (
            <form onSubmit={(e) => void handleJoinSubmit(e)} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#b5bac1]">
                  Nama Kamu
                </label>
                <input
                  type="text"
                  value={joinUsername}
                  onChange={(e) => setJoinUsername(e.target.value)}
                  placeholder="Contoh: Budi"
                  className="w-full rounded-lg border border-[#35373c] bg-[#111214] px-3.5 py-2.5 text-sm text-white placeholder-[#6d6f78] focus:border-[#5865f2] focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#b5bac1]">
                    Alamat IP Host LAN
                  </label>
                  <button
                    type="button"
                    onClick={() => setJoinAddress(`127.0.0.1:${DEFAULT_CONTROL_PORT}`)}
                    className="text-[11px] font-medium text-[#99a4ff] hover:underline"
                  >
                    Pakai Localhost (Tes 1 PC)
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={joinAddress}
                    onChange={(e) => setJoinAddress(e.target.value)}
                    placeholder="192.168.1.50:7890"
                    className="flex-1 rounded-lg border border-[#35373c] bg-[#111214] px-3.5 py-2.5 font-mono text-sm text-white placeholder-[#6d6f78] focus:border-[#5865f2] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleProbeServer()}
                    disabled={probing}
                    className="rounded-lg border border-[#35373c] bg-[#2b2d31] px-3.5 text-xs font-semibold text-[#f2f3f5] hover:bg-[#35373c] disabled:opacity-50 transition"
                  >
                    {probing ? 'Cek...' : 'Cek Server'}
                  </button>
                </div>
              </div>

              {probeInfo && (
                <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-100">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-emerald-300">{probeInfo.serverName}</span>
                    <span className="flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" /> {probeInfo.userCount} online
                    </span>
                  </div>
                  <div className="mt-1 text-emerald-200/80">
                    {probeInfo.activePresenter
                      ? `Sedang presentasi: ${probeInfo.activePresenter.username}`
                      : 'Panggung presentasi sedang kosong'}
                    {probeInfo.hasPassword ? ' • Memerlukan password' : ' • Tanpa password'}
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#b5bac1]">
                  <KeyRound className="h-3.5 w-3.5" />
                  Password Room (Jika Diminta Host)
                </label>
                <input
                  type="password"
                  value={joinPassword}
                  onChange={(e) => setJoinPassword(e.target.value)}
                  placeholder="Kosongkan jika tidak ada password"
                  className="w-full rounded-lg border border-[#35373c] bg-[#111214] px-3.5 py-2.5 text-sm text-white placeholder-[#6d6f78] focus:border-[#5865f2] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-600/20 hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50 transition"
              >
                <Wifi className="h-4 w-4" />
                {submitting ? 'Menghubungkan ke Nuggas Hub...' : 'Gabung ke Nuggas Hub'}
              </button>
            </form>
          )}
        </div>
      </div>
      {showDiagnostics && <DiagnosticsModal onClose={() => setShowDiagnostics(false)} />}
    </div>
  )
}

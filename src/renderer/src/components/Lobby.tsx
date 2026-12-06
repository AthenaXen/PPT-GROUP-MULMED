import React, { useEffect, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  MonitorPlay,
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

  const [serverName, setServerName] = useState('Nuggas Hub')
  const [hostUsername, setHostUsername] = useState('Host')
  const [bindIp, setBindIp] = useState('')
  const [hostPassword, setHostPassword] = useState('')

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
      setError(err instanceof Error ? err.message : 'Cannot reach Host server.')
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
    <div className="flex h-full w-full items-center justify-center bg-[#090d16] p-6 overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl border border-[#1e3a5f] bg-[#0f172a] shadow-2xl shadow-blue-950/50 overflow-hidden">
        {/* Clean Header */}
        <div className="flex items-center justify-between border-b border-[#1e3a5f]/70 px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-[#bef264] shadow-md shadow-blue-600/30">
              <MonitorPlay className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-white">Nuggas Hub</h1>
                <span className="rounded-md bg-[#a3e635]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#bef264]">
                  LAN
                </span>
                {safeGpuActive && (
                  <span className="rounded-md bg-blue-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-blue-300">
                    Safe GPU
                  </span>
                )}
                {instanceLabel && (
                  <span className="rounded-md bg-blue-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-blue-200">
                    {instanceLabel}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">Simple LAN Presentation Hub</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowDiagnostics(true)}
              className="flex items-center gap-1.5 rounded-lg border border-[#1e3a5f] bg-[#162033] px-2.5 py-1.5 text-xs font-medium text-blue-200 hover:border-blue-500 hover:text-white transition"
              title="Log & Safe GPU"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#a3e635]" />
              <span>Log</span>
            </button>
            <button
              type="button"
              onClick={() => void loadSystemInfo()}
              className="rounded-lg border border-[#1e3a5f] bg-[#162033] p-1.5 text-blue-300 hover:border-blue-500 hover:text-white transition"
              title="Refresh IP"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Simple Mode Toggle */}
        <div className="grid grid-cols-2 gap-1.5 bg-[#090d16]/70 p-2 border-b border-[#1e3a5f]/70">
          <button
            type="button"
            onClick={() => {
              setMode('host')
              setError(null)
            }}
            className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-bold transition ${
              mode === 'host'
                ? 'bg-blue-600 text-white shadow'
                : 'text-slate-400 hover:bg-[#162033] hover:text-white'
            }`}
          >
            <Server className="h-3.5 w-3.5" />
            Host Server
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('join')
              setError(null)
            }}
            className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-bold transition ${
              mode === 'join'
                ? 'bg-blue-600 text-white shadow'
                : 'text-slate-400 hover:bg-[#162033] hover:text-white'
            }`}
          >
            <Wifi className="h-3.5 w-3.5" />
            Join Room
          </button>
        </div>

        <div className="p-6">
          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-blue-400/40 bg-blue-950/60 px-3.5 py-2.5 text-xs text-blue-100">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#bef264]" />
              <span>{error}</span>
            </div>
          )}

          {mode === 'host' ? (
            <form onSubmit={(e) => void handleHostSubmit(e)} className="space-y-3.5">
              <div className="flex items-center justify-between rounded-lg border border-[#1e3a5f] bg-[#162033]/70 px-3 py-2 text-[11px]">
                <span className="flex items-center gap-1.5 text-slate-200">
                  {hostStatus?.livekitBinaryReady ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#a3e635]" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 text-blue-400" />
                  )}
                  {hostStatus?.livekitBinaryReady
                    ? 'LiveKit SFU siap'
                    : 'livekit-server.exe belum tersedia'}
                </span>
                <span className="font-mono text-[10px] text-blue-300">7880 • 7890</span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Nama Room
                  </label>
                  <input
                    type="text"
                    value={serverName}
                    onChange={(e) => setServerName(e.target.value)}
                    placeholder="Nuggas Hub"
                    className="w-full rounded-lg border border-[#1e3a5f] bg-[#090d16] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-[#a3e635] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Nama Kamu
                  </label>
                  <input
                    type="text"
                    value={hostUsername}
                    onChange={(e) => setHostUsername(e.target.value)}
                    placeholder="Host"
                    className="w-full rounded-lg border border-[#1e3a5f] bg-[#090d16] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-[#a3e635] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                  IP Jaringan LAN
                </label>
                <select
                  value={bindIp}
                  onChange={(e) => setBindIp(e.target.value)}
                  className="w-full rounded-lg border border-[#1e3a5f] bg-[#090d16] px-3 py-2 text-sm text-white focus:border-[#a3e635] focus:outline-none"
                >
                  {interfaces.map((nic) => (
                    <option key={`${nic.name}-${nic.address}`} value={nic.address}>
                      {nic.address} — {nic.name}
                      {nic.recommended ? ' ★' : nic.isVirtual ? ' (Virtual)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                  Password (Opsional)
                </label>
                <input
                  type="password"
                  value={hostPassword}
                  onChange={(e) => setHostPassword(e.target.value)}
                  placeholder="Kosongkan jika bebas masuk"
                  className="w-full rounded-lg border border-[#1e3a5f] bg-[#090d16] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-[#a3e635] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !hostStatus?.livekitBinaryReady}
                className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-[#a3e635] py-2.5 text-sm font-bold text-[#090d16] hover:bg-[#bef264] disabled:cursor-not-allowed disabled:opacity-50 transition"
              >
                <Radio className="h-4 w-4" />
                {submitting ? 'Menyalakan Server...' : 'Mulai Host'}
              </button>
            </form>
          ) : (
            <form onSubmit={(e) => void handleJoinSubmit(e)} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                  Nama Kamu
                </label>
                <input
                  type="text"
                  value={joinUsername}
                  onChange={(e) => setJoinUsername(e.target.value)}
                  placeholder="Nama"
                  className="w-full rounded-lg border border-[#1e3a5f] bg-[#090d16] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-[#a3e635] focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-slate-300">
                    IP Host LAN
                  </label>
                  <button
                    type="button"
                    onClick={() => setJoinAddress(`127.0.0.1:${DEFAULT_CONTROL_PORT}`)}
                    className="text-[11px] font-medium text-blue-400 hover:text-[#bef264]"
                  >
                    Localhost
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={joinAddress}
                    onChange={(e) => setJoinAddress(e.target.value)}
                    placeholder="192.168.1.50:7890"
                    className="flex-1 rounded-lg border border-[#1e3a5f] bg-[#090d16] px-3 py-2 font-mono text-sm text-white placeholder-slate-500 focus:border-[#a3e635] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleProbeServer()}
                    disabled={probing}
                    className="rounded-lg border border-[#1e3a5f] bg-[#162033] px-3 text-xs font-semibold text-blue-200 hover:border-blue-500 hover:text-white disabled:opacity-50 transition"
                  >
                    {probing ? '...' : 'Cek'}
                  </button>
                </div>
              </div>

              {probeInfo && (
                <div className="flex items-center justify-between rounded-lg border border-[#a3e635]/35 bg-[#a3e635]/10 px-3 py-2 text-xs text-[#bef264]">
                  <span className="font-semibold">{probeInfo.serverName}</span>
                  <span className="flex items-center gap-1 text-[11px]">
                    <Users className="h-3.5 w-3.5" /> {probeInfo.userCount}
                  </span>
                </div>
              )}

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                  Password (Jika Ada)
                </label>
                <input
                  type="password"
                  value={joinPassword}
                  onChange={(e) => setJoinPassword(e.target.value)}
                  placeholder="Kosongkan jika tidak ada"
                  className="w-full rounded-lg border border-[#1e3a5f] bg-[#090d16] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-[#a3e635] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-[#a3e635] py-2.5 text-sm font-bold text-[#090d16] hover:bg-[#bef264] disabled:cursor-not-allowed disabled:opacity-50 transition"
              >
                <Wifi className="h-4 w-4" />
                {submitting ? 'Menghubungkan...' : 'Gabung Room'}
              </button>
            </form>
          )}
        </div>
      </div>

      {showDiagnostics && <DiagnosticsModal onClose={() => setShowDiagnostics(false)} />}
    </div>
  )
}

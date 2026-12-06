import React, { useEffect, useState } from 'react'
import { Check, Copy, Cpu, FolderOpen, RefreshCw, RotateCcw, ShieldCheck, X } from 'lucide-react'
import type { DiagnosticsSnapshot } from '@shared/types'

export const DiagnosticsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [data, setData] = useState<DiagnosticsSnapshot | null>(null)
  const [safeGpu, setSafeGpu] = useState(false)
  const [initialSafeGpu, setInitialSafeGpu] = useState(false)
  const [copied, setCopied] = useState(false)
  const [loading, setLoading] = useState(true)

  const load = async (): Promise<void> => {
    setLoading(true)
    try {
      const snap = await window.nuggas.getDiagnostics()
      setData(snap)
      setSafeGpu(snap.safeGpu)
      setInitialSafeGpu(snap.safeGpu)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const handleToggleSafeGpu = async (checked: boolean): Promise<void> => {
    setSafeGpu(checked)
    await window.nuggas.setSafeGpu(checked)
  }

  const handleCopy = async (): Promise<void> => {
    if (!data) return
    const combined = [
      `=== Nuggas Hub Log (${data.logFile}) ===`,
      `Safe GPU: ${data.safeGpu}`,
      '',
      '--- App Log ---',
      ...data.lines,
      '',
      '--- LiveKit Log ---',
      ...data.livekitLogs
    ].join('\n')
    await navigator.clipboard.writeText(combined)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  const needsRestart = safeGpu !== initialSafeGpu

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#35373c] bg-[#1e1f22] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#2b2d31] px-6 py-4">
          <div className="flex items-center gap-2 text-base font-bold text-white">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            Diagnostik, Crash Log &amp; Mode Grafis Aman
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void load()}
              className="rounded-lg bg-[#2b2d31] p-2 text-[#b5bac1] hover:bg-[#35373c] hover:text-white"
              title="Refresh log"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-[#2b2d31] p-2 text-[#b5bac1] hover:bg-[#35373c] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          {/* Safe GPU Mode toggle */}
          <div className="rounded-xl border border-[#35373c] bg-[#16171a] p-4">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={safeGpu}
                onChange={(e) => void handleToggleSafeGpu(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#5865f2]"
              />
              <div className="flex-1">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Cpu className="h-4 w-4 text-amber-400" />
                  Mode Grafis Aman (Matikan Hardware Acceleration GPU)
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#949ba4]">
                  Aktifkan opsi ini jika aplikasi masih sering Force Close di laptop dual-GPU
                  (Intel + NVIDIA/AMD) saat share screen atau webcam aktif. Berlaku setelah restart.
                </p>
              </div>
            </label>

            {needsRestart && (
              <div className="mt-3 flex items-center justify-between rounded-lg border border-amber-500/30 bg-amber-500/15 px-3 py-2 text-xs text-amber-100">
                <span>Pengaturan grafis berubah — restart aplikasi agar diterapkan.</span>
                <button
                  type="button"
                  onClick={() => void window.nuggas.relaunchApp()}
                  className="flex items-center gap-1 rounded-md bg-amber-500 px-3 py-1 font-bold text-[#111214] hover:bg-amber-400"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restart Sekarang
                </button>
              </div>
            )}
          </div>

          {/* Log preview */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#b5bac1]">
                Log Aplikasi Terbaru ({data?.lines.length ?? 0} baris)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="flex items-center gap-1 rounded-lg bg-[#2b2d31] px-2.5 py-1 text-xs font-semibold text-[#f2f3f5] hover:bg-[#35373c]"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Tersalin' : 'Salin Log'}
                </button>
                <button
                  type="button"
                  onClick={() => void window.nuggas.openLogsFolder()}
                  className="flex items-center gap-1 rounded-lg bg-[#2b2d31] px-2.5 py-1 text-xs font-semibold text-[#f2f3f5] hover:bg-[#35373c]"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  Buka Folder
                </button>
              </div>
            </div>
            <pre className="h-56 overflow-auto rounded-xl border border-[#2b2d31] bg-[#111214] p-3 font-mono text-[11px] leading-relaxed text-[#dbdee1]">
              {data && data.lines.length > 0
                ? data.lines.join('\n')
                : 'Belum ada catatan log.'}
            </pre>
            {data && (
              <p className="mt-1.5 font-mono text-[10px] text-[#6d6f78]">
                Log: {data.logFile} • Crash dumps: {data.crashDumpsDir}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

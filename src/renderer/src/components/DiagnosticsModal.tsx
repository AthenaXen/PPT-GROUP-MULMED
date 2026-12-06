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
      <div className="flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#1e3a5f] bg-[#0f172a] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#1e3a5f]/70 px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <ShieldCheck className="h-4 w-4 text-[#a3e635]" />
            Diagnostik &amp; Mode Grafis Aman
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void load()}
              className="rounded-lg bg-[#162033] p-1.5 text-blue-300 hover:bg-blue-600 hover:text-white"
              title="Refresh"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-[#162033] p-1.5 text-blue-300 hover:bg-blue-600 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="rounded-xl border border-[#1e3a5f] bg-[#162033] p-3.5">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={safeGpu}
                onChange={(e) => void handleToggleSafeGpu(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#a3e635]"
              />
              <div className="flex-1">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Cpu className="h-4 w-4 text-[#a3e635]" />
                  Mode Grafis Aman (Disable GPU Acceleration)
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  Aktifkan jika sering Force Close di laptop dual-GPU saat share screen.
                </p>
              </div>
            </label>

            {needsRestart && (
              <div className="mt-3 flex items-center justify-between rounded-lg border border-[#a3e635]/40 bg-[#a3e635]/15 px-3 py-2 text-xs text-[#bef264]">
                <span>Restart aplikasi agar perubahan berlaku.</span>
                <button
                  type="button"
                  onClick={() => void window.nuggas.relaunchApp()}
                  className="flex items-center gap-1 rounded-md bg-[#a3e635] px-3 py-1 font-bold text-[#090d16] hover:bg-[#bef264]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restart
                </button>
              </div>
            )}
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-blue-300">
                App Log ({data?.lines.length ?? 0})
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-500"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-[#bef264]" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Tersalin' : 'Salin'}
                </button>
                <button
                  type="button"
                  onClick={() => void window.nuggas.openLogsFolder()}
                  className="flex items-center gap-1 rounded-lg border border-[#1e3a5f] bg-[#162033] px-2.5 py-1 text-xs font-semibold text-blue-200 hover:border-blue-500"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  Folder
                </button>
              </div>
            </div>
            <pre className="h-52 overflow-auto rounded-xl border border-[#1e3a5f] bg-[#090d16] p-3 font-mono text-[11px] leading-relaxed text-slate-200">
              {data && data.lines.length > 0 ? data.lines.join('\n') : 'Belum ada catatan log.'}
            </pre>
          </div>
        </div>
      </div>
    </div>
  )
}

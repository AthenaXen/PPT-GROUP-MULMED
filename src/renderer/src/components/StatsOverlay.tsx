import React from 'react'
import { Activity, X } from 'lucide-react'
import type { VideoTrackStats } from '@shared/types'
import { useHubStore } from '../store/useHubStore'

function formatBitrate(kbps: number): string {
  return kbps >= 1000 ? `${(kbps / 1000).toFixed(2)} Mbps` : `${kbps} kbps`
}

const VideoStatBlock: React.FC<{ title: string; stat: VideoTrackStats }> = ({ title, stat }) => (
  <div className="rounded-lg border border-[#1e3a5f] bg-[#162033]/90 p-2.5">
    <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[#bef264]">{title}</div>
    <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
      <div className="text-slate-400">Resolusi</div>
      <div className="text-right font-mono text-white">
        {stat.width}×{stat.height} @ {stat.fps}fps
      </div>
      <div className="text-slate-400">Bitrate</div>
      <div className="text-right font-mono font-semibold text-[#bef264]">
        {formatBitrate(stat.bitrateKbps)}
      </div>
      <div className="text-slate-400">Codec</div>
      <div className="text-right font-mono text-white">{stat.codec}</div>
      <div className="text-slate-400">Engine</div>
      <div className="truncate text-right font-mono text-[10px] text-blue-300" title={stat.implementation}>
        {stat.implementation}
      </div>
      <div className="text-slate-400">Packet Loss</div>
      <div className="text-right font-mono text-blue-200">{stat.packetsLost}</div>
    </div>
  </div>
)

export const StatsOverlay: React.FC = () => {
  const showStats = useHubStore((s) => s.showStats)
  const setShowStats = useHubStore((s) => s.setShowStats)
  const stats = useHubStore((s) => s.stats)

  if (!showStats) return null

  return (
    <div className="absolute bottom-16 left-4 z-30 w-68 rounded-xl border border-[#1e3a5f] bg-[#0f172a]/95 p-3 shadow-2xl backdrop-blur-md">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-bold text-white">
          <Activity className="h-3.5 w-3.5 text-[#a3e635]" />
          LAN Stats
        </div>
        <button
          type="button"
          onClick={() => setShowStats(false)}
          className="rounded p-1 text-slate-400 hover:bg-[#162033] hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {!stats ? (
        <div className="py-2 text-center text-xs text-slate-400">Mengumpulkan data...</div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between rounded-lg bg-[#162033] px-2.5 py-1.5 text-[11px]">
            <span className="text-slate-400">Status / RTT</span>
            <span className="font-mono text-white">
              <span className="text-[#bef264]">{stats.connectionState}</span>
              {' • '}
              {stats.rttMs !== null ? `${stats.rttMs} ms` : '—'}
            </span>
          </div>

          {stats.outboundScreen && <VideoStatBlock title="Screen Out" stat={stats.outboundScreen} />}
          {stats.inboundScreen && <VideoStatBlock title="Screen In" stat={stats.inboundScreen} />}
          {stats.outboundCam && <VideoStatBlock title="Cam Out" stat={stats.outboundCam} />}

          <div className="flex items-center justify-between rounded-lg bg-[#162033] px-2.5 py-1.5 text-[11px]">
            <span className="text-slate-400">Audio Up / Down</span>
            <span className="font-mono text-blue-200">
              {stats.outboundAudioKbps !== null ? `${stats.outboundAudioKbps}k` : '—'} /{' '}
              {stats.inboundAudioKbps !== null ? `${stats.inboundAudioKbps}k` : '—'}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}

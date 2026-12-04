import React from 'react'
import { Activity, X } from 'lucide-react'
import type { VideoTrackStats } from '@shared/types'
import { useHubStore } from '../store/useHubStore'

function formatBitrate(kbps: number): string {
  if (kbps >= 1000) {
    return `${(kbps / 1000).toFixed(2)} Mbps`
  }
  return `${kbps} kbps`
}

const VideoStatBlock: React.FC<{ title: string; stat: VideoTrackStats; accent: string }> = ({
  title,
  stat,
  accent
}) => (
  <div className="rounded-lg border border-[#35373c] bg-[#16171a]/90 p-2.5">
    <div className={`mb-1 text-[10px] font-bold uppercase tracking-wider ${accent}`}>{title}</div>
    <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
      <div className="text-[#949ba4]">Resolusi</div>
      <div className="text-right font-mono text-white">
        {stat.width}×{stat.height} @ {stat.fps}fps
      </div>
      <div className="text-[#949ba4]">Bitrate</div>
      <div className="text-right font-mono font-semibold text-emerald-300">
        {formatBitrate(stat.bitrateKbps)}
      </div>
      <div className="text-[#949ba4]">Codec</div>
      <div className="text-right font-mono text-white">{stat.codec}</div>
      <div className="text-[#949ba4]">Engine</div>
      <div className="truncate text-right font-mono text-[10px] text-[#c9d0ff]" title={stat.implementation}>
        {stat.implementation}
      </div>
      <div className="text-[#949ba4]">Packet Loss</div>
      <div
        className={`text-right font-mono ${
          stat.packetsLost > 0 ? 'text-amber-300' : 'text-emerald-300'
        }`}
      >
        {stat.packetsLost}
      </div>
    </div>
  </div>
)

export const StatsOverlay: React.FC = () => {
  const showStats = useHubStore((s) => s.showStats)
  const setShowStats = useHubStore((s) => s.setShowStats)
  const stats = useHubStore((s) => s.stats)

  if (!showStats) return null

  return (
    <div className="absolute bottom-20 left-4 z-30 w-72 rounded-xl border border-[#35373c] bg-[#111214]/92 p-3 shadow-2xl backdrop-blur-md">
      <div className="mb-2.5 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-bold text-white">
          <Activity className="h-3.5 w-3.5 text-emerald-400" />
          WebRTC LAN Stats
        </div>
        <button
          type="button"
          onClick={() => setShowStats(false)}
          className="rounded p-1 text-[#949ba4] hover:bg-[#2b2d31] hover:text-white transition"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {!stats ? (
        <div className="py-3 text-center text-xs text-[#949ba4]">Mengumpulkan statistik...</div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between rounded-lg bg-[#1e1f22] px-2.5 py-1.5 text-[11px]">
            <span className="text-[#949ba4]">LiveKit / RTT</span>
            <span className="font-mono text-white">
              <span className="text-emerald-300">{stats.connectionState}</span>
              {' • '}
              {stats.rttMs !== null ? `${stats.rttMs} ms` : '—'}
            </span>
          </div>

          {stats.outboundScreen && (
            <VideoStatBlock
              title="Outbound Screen (Kamu)"
              stat={stats.outboundScreen}
              accent="text-[#99a4ff]"
            />
          )}

          {stats.inboundScreen && (
            <VideoStatBlock
              title="Inbound Screen (Presenter)"
              stat={stats.inboundScreen}
              accent="text-emerald-400"
            />
          )}

          {stats.outboundCam && (
            <VideoStatBlock
              title="Outbound Webcam"
              stat={stats.outboundCam}
              accent="text-sky-400"
            />
          )}

          <div className="flex items-center justify-between rounded-lg bg-[#1e1f22] px-2.5 py-1.5 text-[11px]">
            <span className="text-[#949ba4]">Audio Up / Down</span>
            <span className="font-mono text-[#dbdee1]">
              {stats.outboundAudioKbps !== null ? `${stats.outboundAudioKbps}k` : '—'} /{' '}
              {stats.inboundAudioKbps !== null ? `${stats.inboundAudioKbps}k` : '—'}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}

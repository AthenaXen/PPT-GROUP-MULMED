import React, { useEffect, useRef } from 'react'
import type { LocalVideoTrack, RemoteAudioTrack, RemoteVideoTrack } from 'livekit-client'
import { Maximize2, Mic, MicOff, MonitorPlay, Volume2 } from 'lucide-react'
import { useHubStore } from '../store/useHubStore'

const VideoTrackPlayer: React.FC<{
  track: LocalVideoTrack | RemoteVideoTrack
  className?: string
  muted?: boolean
}> = ({ track, className, muted = true }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null)

  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    try {
      track.attach(el)
    } catch {
      // ignore if track ended during render
    }
    return () => {
      try {
        track.detach(el)
      } catch {
        // ignore
      }
    }
  }, [track])

  return <video ref={videoRef} autoPlay playsInline muted={muted} className={className} />
}

const RemoteAudioPlayer: React.FC<{
  track: RemoteAudioTrack
  deafened: boolean
}> = ({ track, deafened }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    const el = audioRef.current
    if (!el) return
    try {
      track.attach(el)
    } catch {
      // ignore if track ended during render
    }
    return () => {
      try {
        track.detach(el)
      } catch {
        // ignore
      }
    }
  }, [track])

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = deafened
    }
  }, [deafened])

  return <audio ref={audioRef} autoPlay />
}

export const VideoStage: React.FC = () => {
  const mediaView = useHubStore((s) => s.mediaView)
  const deafened = useHubStore((s) => s.deafened)
  const presenter = useHubStore((s) => s.presenter)
  const stageContainerRef = useRef<HTMLDivElement | null>(null)

  const handleFullscreen = (): void => {
    const el = stageContainerRef.current
    if (!el) return
    if (document.fullscreenElement) {
      void document.exitFullscreen()
    } else {
      void el.requestFullscreen()
    }
  }

  const { activeScreen, participants, remoteAudioTracks } = mediaView

  return (
    <div className="relative flex flex-1 flex-col overflow-hidden bg-[#111214] p-4">
      {/* Hidden audio sinks for remote voice + remote presenter system audio */}
      <div className="hidden">
        {remoteAudioTracks.map((item) => (
          <RemoteAudioPlayer key={item.sid} track={item.track} deafened={deafened} />
        ))}
      </div>

      {activeScreen ? (
        <div className="flex flex-1 flex-col gap-3 min-h-0">
          {/* Main Presentation Stage */}
          <div
            ref={stageContainerRef}
            className="group relative flex flex-1 items-center justify-center overflow-hidden rounded-2xl border border-[#2b2d31] bg-black shadow-2xl min-h-0"
          >
            <VideoTrackPlayer
              track={activeScreen.videoTrack}
              className="h-full w-full object-contain"
              muted
            />

            {/* Top-left presenter overlay pill */}
            <div className="absolute left-3 top-3 flex items-center gap-2 rounded-lg bg-black/70 px-3 py-1.5 text-xs backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
              <span className="font-semibold text-white">
                {activeScreen.participantName}
                {activeScreen.isLocal ? ' (Layar Kamu)' : ''}
              </span>
              {activeScreen.hasAudio && (
                <span className="flex items-center gap-1 rounded bg-[#5865f2]/30 px-1.5 py-0.5 text-[10px] font-semibold text-[#c9d0ff]">
                  <Volume2 className="h-3 w-3" /> Audio
                </span>
              )}
            </div>

            {/* Fullscreen button */}
            <button
              type="button"
              onClick={handleFullscreen}
              className="absolute right-3 top-3 rounded-lg bg-black/70 p-2 text-white/80 opacity-0 backdrop-blur-md hover:bg-black hover:text-white group-hover:opacity-100 transition"
              title="Fullscreen panggung"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
          </div>

          {/* Participant Strip underneath stage */}
          <div className="flex gap-2.5 overflow-x-auto pb-1">
            {participants.map((p) => (
              <div
                key={p.identity}
                className={`relative flex h-24 w-40 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-[#1e1f22] transition ${
                  p.isSpeaking
                    ? 'border-emerald-400 ring-2 ring-emerald-400/40'
                    : 'border-[#2b2d31]'
                }`}
              >
                {p.camTrack ? (
                  <VideoTrackPlayer
                    track={p.camTrack}
                    className={`h-full w-full object-cover ${p.isLocal ? 'scale-x-[-1]' : ''}`}
                    muted
                  />
                ) : (
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#5865f2] text-sm font-bold text-white">
                    {p.name.slice(0, 2).toUpperCase()}
                  </div>
                )}

                <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center justify-between rounded-md bg-black/65 px-2 py-0.5 text-[11px] backdrop-blur-sm">
                  <span className="truncate font-medium text-white">
                    {p.name}
                    {p.isLocal ? ' (Kamu)' : ''}
                  </span>
                  {p.micMuted ? (
                    <MicOff className="h-3 w-3 shrink-0 text-rose-400" />
                  ) : (
                    <Mic className="h-3 w-3 shrink-0 text-emerald-400" />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* Empty stage + Participant Grid */
        <div className="flex flex-1 flex-col gap-4 min-h-0">
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#35373c] bg-[#16171a]/70 px-6 py-8 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#5865f2]/15 text-[#99a4ff]">
              <MonitorPlay className="h-6 w-6" />
            </div>
            <h3 className="text-base font-bold text-white">Panggung Presentasi Kosong</h3>
            <p className="mt-1 max-w-md text-xs text-[#949ba4]">
              {presenter.nextUp
                ? `Menunggu ${presenter.nextUp.username} membuka layar presentasi.`
                : 'Klik tombol "Share Screen" di bawah untuk mulai presentasi. Hanya 1 presenter yang aktif pada satu waktu.'}
            </p>
          </div>

          <div className="grid flex-1 auto-rows-fr grid-cols-1 gap-3 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
            {participants.map((p) => (
              <div
                key={p.identity}
                className={`relative flex min-h-[160px] items-center justify-center overflow-hidden rounded-2xl border bg-[#1e1f22] transition ${
                  p.isSpeaking
                    ? 'border-emerald-400 ring-2 ring-emerald-400/40'
                    : 'border-[#2b2d31]'
                }`}
              >
                {p.camTrack ? (
                  <VideoTrackPlayer
                    track={p.camTrack}
                    className={`h-full w-full object-cover ${p.isLocal ? 'scale-x-[-1]' : ''}`}
                    muted
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#5865f2] text-xl font-bold text-white shadow-lg">
                      {p.name.slice(0, 2).toUpperCase()}
                    </div>
                    <span className="text-xs text-[#949ba4]">Kamera mati</span>
                  </div>
                )}

                <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between rounded-lg bg-black/70 px-3 py-1.5 text-xs backdrop-blur-sm">
                  <span className="truncate font-semibold text-white">
                    {p.name}
                    {p.isLocal ? ' (Kamu)' : ''}
                  </span>
                  {p.micMuted ? (
                    <MicOff className="h-3.5 w-3.5 text-rose-400" />
                  ) : (
                    <Mic className="h-3.5 w-3.5 text-emerald-400" />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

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
    <div className="relative flex flex-1 flex-col overflow-hidden bg-[#090d16] p-3">
      {/* Hidden audio sinks for remote voice + remote presenter system audio */}
      <div className="hidden">
        {remoteAudioTracks.map((item) => (
          <RemoteAudioPlayer key={item.sid} track={item.track} deafened={deafened} />
        ))}
      </div>

      {activeScreen ? (
        <div className="flex flex-1 flex-col gap-2.5 min-h-0">
          {/* Main Presentation Stage */}
          <div
            ref={stageContainerRef}
            className="group relative flex flex-1 items-center justify-center overflow-hidden rounded-2xl border border-[#1e3a5f] bg-black shadow-2xl min-h-0"
          >
            <VideoTrackPlayer
              track={activeScreen.videoTrack}
              className="h-full w-full object-contain"
              muted
            />

            <div className="absolute left-3 top-3 flex items-center gap-2 rounded-lg border border-[#1e3a5f] bg-[#090d16]/80 px-2.5 py-1 text-xs backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-[#a3e635] animate-pulse" />
              <span className="font-semibold text-white">
                {activeScreen.participantName}
                {activeScreen.isLocal ? ' (Kamu)' : ''}
              </span>
              {activeScreen.hasAudio && (
                <span className="flex items-center gap-1 rounded bg-blue-600/30 px-1.5 py-0.5 text-[10px] font-semibold text-blue-200">
                  <Volume2 className="h-3 w-3" /> Audio
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleFullscreen}
              className="absolute right-3 top-3 rounded-lg bg-[#090d16]/80 p-2 text-blue-200 opacity-0 backdrop-blur-md hover:bg-blue-600 hover:text-white group-hover:opacity-100 transition"
              title="Fullscreen"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
          </div>

          {/* Slim Participant Strip */}
          <div className="flex gap-2 overflow-x-auto pb-0.5">
            {participants.map((p) => (
              <div
                key={p.identity}
                className={`relative flex h-20 w-36 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-[#0f172a] transition ${
                  p.isSpeaking
                    ? 'border-[#a3e635] ring-2 ring-[#a3e635]/40'
                    : 'border-[#1e3a5f]'
                }`}
              >
                {p.camTrack ? (
                  <VideoTrackPlayer
                    track={p.camTrack}
                    className={`h-full w-full object-cover ${p.isLocal ? 'scale-x-[-1]' : ''}`}
                    muted
                  />
                ) : (
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                    {p.name.slice(0, 2).toUpperCase()}
                  </div>
                )}

                <div className="absolute bottom-1 left-1 right-1 flex items-center justify-between rounded bg-[#090d16]/75 px-1.5 py-0.5 text-[10px]">
                  <span className="truncate font-medium text-white">{p.name}</span>
                  {p.micMuted ? (
                    <MicOff className="h-3 w-3 shrink-0 text-slate-400" />
                  ) : (
                    <Mic className="h-3 w-3 shrink-0 text-[#a3e635]" />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* Clean Empty Stage + Participant Grid */
        <div className="flex flex-1 flex-col gap-3 min-h-0">
          <div className="flex items-center justify-center gap-3 rounded-xl border border-dashed border-[#1e3a5f] bg-[#0f172a]/70 px-5 py-4">
            <MonitorPlay className="h-5 w-5 text-[#a3e635]" />
            <span className="text-xs text-slate-300">
              {presenter.nextUp
                ? `Menunggu ${presenter.nextUp.username} membuka layar...`
                : 'Belum ada layar presentasi. Klik Share Screen di bawah untuk mulai.'}
            </span>
          </div>

          <div className="grid flex-1 auto-rows-fr grid-cols-1 gap-3 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
            {participants.map((p) => (
              <div
                key={p.identity}
                className={`relative flex min-h-[150px] items-center justify-center overflow-hidden rounded-2xl border bg-[#0f172a] transition ${
                  p.isSpeaking
                    ? 'border-[#a3e635] ring-2 ring-[#a3e635]/40'
                    : 'border-[#1e3a5f]'
                }`}
              >
                {p.camTrack ? (
                  <VideoTrackPlayer
                    track={p.camTrack}
                    className={`h-full w-full object-cover ${p.isLocal ? 'scale-x-[-1]' : ''}`}
                    muted
                  />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-600 text-lg font-bold text-white">
                    {p.name.slice(0, 2).toUpperCase()}
                  </div>
                )}

                <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between rounded-lg bg-[#090d16]/75 px-3 py-1.5 text-xs backdrop-blur-sm">
                  <span className="truncate font-semibold text-white">
                    {p.name}
                    {p.isLocal ? ' (Kamu)' : ''}
                  </span>
                  {p.micMuted ? (
                    <MicOff className="h-3.5 w-3.5 text-slate-400" />
                  ) : (
                    <Mic className="h-3.5 w-3.5 text-[#a3e635]" />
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

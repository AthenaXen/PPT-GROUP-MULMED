import React, { useState } from 'react'
import {
  Crown,
  Hand,
  Hash,
  MonitorPlay,
  QrCode,
  ShieldCheck,
  Users,
  Volume2,
  Wifi
} from 'lucide-react'
import { useHubStore } from '../store/useHubStore'
import { PresenterBanner } from './PresenterBanner'
import { VideoStage } from './VideoStage'
import { ControlBar } from './ControlBar'
import { StatsOverlay } from './StatsOverlay'
import { ChatAndQueuePanel } from './ChatAndQueuePanel'
import { ScreenPickerModal } from './ScreenPickerModal'
import { InviteModal } from './InviteModal'
import { DiagnosticsModal } from './DiagnosticsModal'

export const Workspace: React.FC = () => {
  const [showDiagnostics, setShowDiagnostics] = useState(false)
  const session = useHubStore((s) => s.session)
  const wsConnected = useHubStore((s) => s.wsConnected)
  const channels = useHubStore((s) => s.channels)
  const users = useHubStore((s) => s.users)
  const presenter = useHubStore((s) => s.presenter)
  const mediaView = useHubStore((s) => s.mediaView)
  const showScreenPicker = useHubStore((s) => s.showScreenPicker)
  const setShowScreenPicker = useHubStore((s) => s.setShowScreenPicker)
  const showInviteModal = useHubStore((s) => s.showInviteModal)
  const setShowInviteModal = useHubStore((s) => s.setShowInviteModal)

  if (!session) return null

  const textChannels = channels.filter((c) => c.kind === 'text')
  const voiceChannels = channels.filter((c) => c.kind === 'voice')

  return (
    <div className="flex h-full w-full flex-col bg-[#111214] overflow-hidden">
      {/* Top Bar */}
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-[#2b2d31] bg-[#1e1f22] px-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#5865f2] text-white">
            <MonitorPlay className="h-4 w-4" />
          </div>
          <span className="truncate text-sm font-bold text-white">{session.serverName}</span>
          <span className="hidden rounded-md bg-[#2b2d31] px-2 py-0.5 font-mono text-[11px] text-[#b5bac1] md:inline">
            {session.hostAddressLabel}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5 rounded-lg bg-[#16171a] px-2.5 py-1 text-[11px]">
            <Wifi
              className={`h-3.5 w-3.5 ${
                wsConnected && mediaView.connectionState === 'connected'
                  ? 'text-emerald-400'
                  : 'text-amber-400'
              }`}
            />
            <span className="text-[#dbdee1]">
              {mediaView.connectionState === 'connected' ? 'LAN Terhubung' : mediaView.connectionState}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowDiagnostics(true)}
            className="flex items-center gap-1.5 rounded-lg border border-[#35373c] bg-[#2b2d31] px-2.5 py-1.5 text-xs font-semibold text-[#dbdee1] hover:bg-[#35373c] hover:text-white transition"
            title="Diagnostik, Crash Log & Mode Grafis Aman"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            <span className="hidden sm:inline">Log</span>
          </button>

          <button
            type="button"
            onClick={() => setShowInviteModal(true)}
            className="flex items-center gap-1.5 rounded-lg bg-[#5865f2] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4752c4] transition"
          >
            <QrCode className="h-3.5 w-3.5" />
            Undang / IP
          </button>
        </div>
      </header>

      {/* Main 3-Column Discord Layout */}
      <div className="flex flex-1 min-h-0">
        {/* Left Sidebar: Channels & Online Participants */}
        <aside className="flex w-60 shrink-0 flex-col border-r border-[#2b2d31] bg-[#1e1f22]">
          <div className="flex-1 overflow-y-auto p-3 space-y-5">
            {/* Text Channels */}
            <div>
              <div className="mb-1.5 px-2 text-[10px] font-bold uppercase tracking-wider text-[#949ba4]">
                Text Channels
              </div>
              <div className="space-y-0.5">
                {textChannels.map((ch) => (
                  <div
                    key={ch.id}
                    className="flex items-center gap-2 rounded-lg bg-[#2b2d31] px-2.5 py-1.5 text-xs font-semibold text-white"
                  >
                    <Hash className="h-3.5 w-3.5 text-[#949ba4]" />
                    <span>{ch.name}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Voice / Stage Channels */}
            <div>
              <div className="mb-1.5 px-2 text-[10px] font-bold uppercase tracking-wider text-[#949ba4]">
                Presentation Stage
              </div>
              <div className="space-y-1">
                {voiceChannels.map((ch) => (
                  <div key={ch.id}>
                    <div className="flex items-center justify-between rounded-lg bg-[#5865f2]/20 px-2.5 py-1.5 text-xs font-semibold text-white">
                      <div className="flex items-center gap-2">
                        <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
                        <span>{ch.name}</span>
                      </div>
                      <span className="text-[10px] text-[#99a4ff]">{users.length}</span>
                    </div>

                    {/* Users inside stage */}
                    <div className="mt-1.5 space-y-1 pl-3">
                      {users.map((user) => {
                        const isPresenting = presenter.activePresenter?.userId === user.id
                        const queueIdx = presenter.queue.findIndex((q) => q.userId === user.id)
                        const isNextUp = presenter.nextUp?.userId === user.id
                        const lkParticipant = mediaView.participants.find(
                          (p) => p.identity === user.id
                        )

                        return (
                          <div
                            key={user.id}
                            className="flex items-center justify-between gap-1.5 rounded-lg px-2 py-1 text-xs hover:bg-[#2b2d31]/70"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`h-2 w-2 shrink-0 rounded-full ${
                                  lkParticipant?.isSpeaking
                                    ? 'bg-emerald-400 ring-2 ring-emerald-400/40'
                                    : 'bg-[#6d6f78]'
                                }`}
                              />
                              <span className="truncate text-[#dbdee1]">
                                {user.username}
                                {user.id === session.userId ? ' (Kamu)' : ''}
                              </span>
                              {user.isHost && (
                                <Crown className="h-3 w-3 shrink-0 text-amber-400" />
                              )}
                            </div>

                            {isPresenting && (
                              <span className="shrink-0 rounded bg-rose-500/20 px-1.5 py-0.5 text-[9px] font-bold text-rose-300">
                                LIVE
                              </span>
                            )}
                            {!isPresenting && isNextUp && (
                              <span className="shrink-0 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300">
                                NEXT
                              </span>
                            )}
                            {!isPresenting && !isNextUp && queueIdx >= 0 && (
                              <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                                <Hand className="h-2.5 w-2.5" />#{queueIdx + 1}
                              </span>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Bottom User Footer */}
          <div className="border-t border-[#2b2d31] bg-[#16171a] px-3 py-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#5865f2] text-xs font-bold text-white">
                  {session.username.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-white">{session.username}</div>
                  <div className="text-[10px] text-emerald-400">
                    {session.isHost ? 'Host Server Aktif' : 'Peserta LAN'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 text-[11px] text-[#949ba4]">
                <Users className="h-3.5 w-3.5" />
                {users.length}
              </div>
            </div>
          </div>
        </aside>

        {/* Center: Presenter Banner + Video Stage + Stats Overlay + Controls */}
        <main className="relative flex flex-1 flex-col min-w-0">
          <PresenterBanner />
          <VideoStage />
          <StatsOverlay />
          <ControlBar />
        </main>

        {/* Right: Presenter Queue + Chat */}
        <ChatAndQueuePanel />
      </div>

      {/* Modals */}
      {showScreenPicker && <ScreenPickerModal onClose={() => setShowScreenPicker(false)} />}
      {showInviteModal && <InviteModal onClose={() => setShowInviteModal(false)} />}
      {showDiagnostics && <DiagnosticsModal onClose={() => setShowDiagnostics(false)} />}
    </div>
  )
}

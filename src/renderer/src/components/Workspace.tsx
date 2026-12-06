import React, { useState } from 'react'
import { MonitorPlay, PanelRightClose, PanelRightOpen, QrCode, ShieldCheck, Users, Wifi } from 'lucide-react'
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
  const [showSidePanel, setShowSidePanel] = useState(true)

  const session = useHubStore((s) => s.session)
  const wsConnected = useHubStore((s) => s.wsConnected)
  const users = useHubStore((s) => s.users)
  const mediaView = useHubStore((s) => s.mediaView)
  const showScreenPicker = useHubStore((s) => s.showScreenPicker)
  const setShowScreenPicker = useHubStore((s) => s.setShowScreenPicker)
  const showInviteModal = useHubStore((s) => s.showInviteModal)
  const setShowInviteModal = useHubStore((s) => s.setShowInviteModal)

  if (!session) return null

  const connected = wsConnected && mediaView.connectionState === 'connected'

  return (
    <div className="flex h-full w-full flex-col bg-[#090d16] overflow-hidden">
      {/* Minimal Clean Top Bar */}
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-[#1e3a5f]/70 bg-[#0f172a] px-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-[#bef264]">
            <MonitorPlay className="h-4 w-4" />
          </div>
          <span className="truncate text-sm font-bold text-white">{session.serverName}</span>
          <span className="hidden rounded-md bg-[#162033] px-2 py-0.5 font-mono text-[11px] text-blue-300 md:inline">
            {session.hostAddressLabel}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-lg border border-[#1e3a5f] bg-[#162033] px-2.5 py-1 text-[11px]">
            <Wifi className={`h-3.5 w-3.5 ${connected ? 'text-[#a3e635]' : 'text-blue-400 animate-pulse'}`} />
            <span className="text-slate-200">{connected ? 'Online' : 'Sync...'}</span>
            <span className="text-slate-500">•</span>
            <Users className="h-3 w-3 text-blue-300" />
            <span className="text-blue-200 font-semibold">{users.length}</span>
          </div>

          <button
            type="button"
            onClick={() => setShowInviteModal(true)}
            className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 transition"
          >
            <QrCode className="h-3.5 w-3.5" />
            <span>IP</span>
          </button>

          <button
            type="button"
            onClick={() => setShowDiagnostics(true)}
            className="rounded-lg border border-[#1e3a5f] bg-[#162033] p-1.5 text-blue-300 hover:border-blue-500 hover:text-white transition"
            title="Diagnostik & Safe GPU"
          >
            <ShieldCheck className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowSidePanel(!showSidePanel)}
            className="rounded-lg border border-[#1e3a5f] bg-[#162033] p-1.5 text-blue-300 hover:border-blue-500 hover:text-white transition"
            title={showSidePanel ? 'Sembunyikan panel kanan' : 'Tampilkan panel kanan'}
          >
            {showSidePanel ? (
              <PanelRightClose className="h-4 w-4" />
            ) : (
              <PanelRightOpen className="h-4 w-4" />
            )}
          </button>
        </div>
      </header>

      {/* Clean 2-Area Presentation Layout (Max stage space + collapsible right panel) */}
      <div className="flex flex-1 min-h-0">
        <main className="relative flex flex-1 flex-col min-w-0">
          <PresenterBanner />
          <VideoStage />
          <StatsOverlay />
          <ControlBar />
        </main>

        {showSidePanel && <ChatAndQueuePanel />}
      </div>

      {showScreenPicker && <ScreenPickerModal onClose={() => setShowScreenPicker(false)} />}
      {showInviteModal && <InviteModal onClose={() => setShowInviteModal(false)} />}
      {showDiagnostics && <DiagnosticsModal onClose={() => setShowDiagnostics(false)} />}
    </div>
  )
}

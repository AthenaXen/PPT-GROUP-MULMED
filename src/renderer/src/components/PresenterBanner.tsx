import React from 'react'
import { BellRing, Hand, MonitorPlay, ShieldAlert, SkipForward, Square } from 'lucide-react'
import { useHubStore } from '../store/useHubStore'
import { hubController } from '../services/hubController'

export const PresenterBanner: React.FC = () => {
  const session = useHubStore((s) => s.session)
  const presenter = useHubStore((s) => s.presenter)
  const setShowScreenPicker = useHubStore((s) => s.setShowScreenPicker)

  if (!session) return null

  const { activePresenter, queue, nextUp } = presenter
  const isMePresenting = activePresenter?.userId === session.userId
  const isMyTurn = nextUp?.userId === session.userId
  const firstRequester = queue[0]

  if (isMyTurn) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#a3e635]/40 bg-[#a3e635]/15 px-4 py-2.5">
        <div className="flex items-center gap-2.5 text-xs font-semibold text-[#bef264]">
          <MonitorPlay className="h-4 w-4 shrink-0" />
          <span>Giliran kamu presentasi sekarang!</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowScreenPicker(true)}
            className="rounded-lg bg-[#a3e635] px-3.5 py-1 text-xs font-bold text-[#090d16] hover:bg-[#bef264] transition"
          >
            Mulai Presentasi
          </button>
          <button
            type="button"
            onClick={() => hubController.skipPresenterTurn()}
            className="rounded-lg border border-[#a3e635]/40 px-2.5 py-1 text-xs font-semibold text-[#bef264] hover:bg-[#a3e635]/20 transition"
          >
            Lewati
          </button>
        </div>
      </div>
    )
  }

  if (isMePresenting && firstRequester) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#a3e635]/50 bg-[#a3e635]/15 px-4 py-2.5">
        <div className="flex items-center gap-2.5 text-xs font-bold text-[#bef264]">
          <BellRing className="h-4 w-4 shrink-0 animate-pulse" />
          <span>
            {firstRequester.username} mengajukan presentasi
            {queue.length > 1 ? ` (+${queue.length - 1})` : ''}
          </span>
        </div>
        <button
          type="button"
          onClick={() => void hubController.stopScreenShare()}
          className="flex items-center gap-1.5 rounded-lg bg-[#a3e635] px-3.5 py-1 text-xs font-bold text-[#090d16] hover:bg-[#bef264] transition"
        >
          <Square className="h-3 w-3 fill-current" />
          Serahkan ke {firstRequester.username}
        </button>
      </div>
    )
  }

  if (!activePresenter && nextUp) {
    return (
      <div className="flex items-center justify-between gap-2 border-b border-[#1e3a5f] bg-blue-950/50 px-4 py-2 text-xs text-blue-200">
        <div className="flex items-center gap-2">
          <Hand className="h-3.5 w-3.5 text-[#a3e635]" />
          <span>
            Menunggu <strong className="text-white">{nextUp.username}</strong> mulai presentasi
          </span>
        </div>
        {session.isHost && (
          <button
            type="button"
            onClick={() => hubController.skipPresenterTurn()}
            className="flex items-center gap-1 rounded-md border border-blue-500/40 bg-blue-600/20 px-2.5 py-1 text-[11px] font-semibold text-blue-200 hover:bg-blue-600/40"
          >
            <SkipForward className="h-3 w-3" />
            Lewati
          </button>
        )}
      </div>
    )
  }

  if (activePresenter) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1e3a5f]/70 bg-[#0f172a]/80 px-4 py-1.5 text-xs">
        <div className="flex items-center gap-2 text-slate-200">
          <span className="inline-flex items-center gap-1 rounded bg-[#a3e635]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#bef264]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#a3e635] animate-pulse" />
            LIVE
          </span>
          <strong className="text-white">{activePresenter.username}</strong>
          <span className="text-slate-500">•</span>
          <span className="text-blue-300 text-[11px]">{activePresenter.presetLabel}</span>
          {queue.length > 0 && (
            <span className="rounded bg-blue-600/25 px-2 py-0.5 text-[11px] font-semibold text-blue-200">
              Antre: {queue.map((q) => q.username).join(', ')}
            </span>
          )}
        </div>

        {session.isHost && !isMePresenting && (
          <button
            type="button"
            onClick={() => hubController.forceStopPresenter()}
            className="flex items-center gap-1 rounded-md border border-blue-500/40 bg-[#162033] px-2.5 py-1 text-[11px] font-semibold text-blue-200 hover:border-[#a3e635] hover:text-[#bef264] transition"
          >
            <ShieldAlert className="h-3 w-3" />
            Stop Paksa
          </button>
        )}
      </div>
    )
  }

  return null
}

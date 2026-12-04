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

  // 1. Highest priority: It is YOUR turn now!
  if (isMyTurn) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-500/30 bg-emerald-500/15 px-5 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 text-white">
            <MonitorPlay className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-bold text-emerald-200">
              Layar sudah kosong — sekarang giliran kamu presentasi!
            </div>
            <div className="text-xs text-emerald-200/80">
              Pilih layar / jendela PPT kamu untuk langsung tampil ke seluruh peserta.
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowScreenPicker(true)}
            className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 transition"
          >
            Pilih Layar & Presentasi
          </button>
          <button
            type="button"
            onClick={() => hubController.skipPresenterTurn()}
            className="rounded-lg border border-emerald-400/30 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20 transition"
          >
            Lewati
          </button>
        </div>
      </div>
    )
  }

  // 2. You are presenting AND someone has requested to present!
  if (isMePresenting && firstRequester) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-500/40 bg-amber-500/15 px-5 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 animate-pulse items-center justify-center rounded-lg bg-amber-500 text-[#111214]">
            <BellRing className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-bold text-amber-200">
              {firstRequester.username} mengajukan giliran presentasi!
              {queue.length > 1 && ` (+${queue.length - 1} antrean lainnya)`}
            </div>
            <div className="text-xs text-amber-200/80">
              Tutup / hentikan share screen kamu terlebih dahulu agar {firstRequester.username} dapat
              mulai presentasi.
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void hubController.stopScreenShare()}
          className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-bold text-[#111214] hover:bg-amber-400 transition"
        >
          <Square className="h-3.5 w-3.5 fill-current" />
          Selesai & Serahkan ke {firstRequester.username}
        </button>
      </div>
    )
  }

  // 3. Handover waiting for someone else's nextUp turn
  if (!activePresenter && nextUp) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#5865f2]/30 bg-[#5865f2]/15 px-5 py-2.5 text-xs">
        <div className="flex items-center gap-2 text-[#c9d0ff]">
          <Hand className="h-4 w-4 text-[#99a4ff]" />
          <span>
            Menunggu <strong className="text-white">{nextUp.username}</strong> memulai presentasi
            (giliran aktif).
          </span>
        </div>
        {session.isHost && (
          <button
            type="button"
            onClick={() => hubController.skipPresenterTurn()}
            className="flex items-center gap-1 rounded-md border border-[#5865f2]/40 bg-[#5865f2]/20 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#5865f2]/40 transition"
          >
            <SkipForward className="h-3 w-3" />
            Lewati Giliran (Host)
          </button>
        )}
      </div>
    )
  }

  // 4. Normal active presenter status strip
  if (activePresenter) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2b2d31] bg-[#16171a] px-5 py-2 text-xs">
        <div className="flex items-center gap-2.5 text-[#dbdee1]">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-rose-500/20 px-2 py-0.5 text-[11px] font-bold text-rose-300">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-400 animate-pulse" />
            PRESENTING
          </span>
          <span>
            <strong className="text-white">{activePresenter.username}</strong>
            {isMePresenting ? ' (Kamu)' : ''}
          </span>
          <span className="text-[#6d6f78]">•</span>
          <span className="text-[#949ba4]">{activePresenter.presetLabel}</span>
          {activePresenter.hasSystemAudio && (
            <span className="rounded bg-[#5865f2]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#99a4ff]">
              + Audio Sistem
            </span>
          )}
          {queue.length > 0 && (
            <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
              Antrean: {queue.map((q) => q.username).join(', ')}
            </span>
          )}
        </div>

        {session.isHost && !isMePresenting && (
          <button
            type="button"
            onClick={() => hubController.forceStopPresenter()}
            className="flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/30 transition"
            title="Moderator Host: paksa tutup layar presenter saat ini"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            Paksa Hentikan (Host)
          </button>
        )}
      </div>
    )
  }

  return null
}

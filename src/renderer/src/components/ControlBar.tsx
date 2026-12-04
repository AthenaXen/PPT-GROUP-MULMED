import React from 'react'
import {
  Activity,
  Hand,
  HeadphoneOff,
  Headphones,
  LogOut,
  Mic,
  MicOff,
  MonitorOff,
  MonitorUp,
  Video,
  VideoOff,
  XCircle
} from 'lucide-react'
import { useHubStore } from '../store/useHubStore'
import { hubController } from '../services/hubController'

export const ControlBar: React.FC = () => {
  const session = useHubStore((s) => s.session)
  const presenter = useHubStore((s) => s.presenter)
  const micEnabled = useHubStore((s) => s.micEnabled)
  const camEnabled = useHubStore((s) => s.camEnabled)
  const deafened = useHubStore((s) => s.deafened)
  const isSharingScreen = useHubStore((s) => s.isSharingScreen)
  const showStats = useHubStore((s) => s.showStats)
  const setShowStats = useHubStore((s) => s.setShowStats)
  const setShowScreenPicker = useHubStore((s) => s.setShowScreenPicker)

  if (!session) return null

  const { activePresenter, queue, nextUp } = presenter
  const myId = session.userId
  const isMePresenting = isSharingScreen || activePresenter?.userId === myId
  const isOtherPresenting = Boolean(activePresenter && activePresenter.userId !== myId)
  const isOtherNextUp = Boolean(!activePresenter && nextUp && nextUp.userId !== myId)
  const myQueueIndex = queue.findIndex((q) => q.userId === myId)
  const isInQueue = myQueueIndex >= 0

  return (
    <div className="flex items-center justify-between gap-3 border-t border-[#2b2d31] bg-[#16171a] px-5 py-3">
      {/* Left: Media controls */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => void hubController.toggleMic()}
          className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition ${
            micEnabled
              ? 'bg-[#2b2d31] text-white hover:bg-[#35373c]'
              : 'bg-rose-500/20 text-rose-300 border border-rose-500/30 hover:bg-rose-500/30'
          }`}
          title={micEnabled ? 'Matikan Mikrofon' : 'Nyalakan Mikrofon'}
        >
          {micEnabled ? <Mic className="h-4 w-4 text-emerald-400" /> : <MicOff className="h-4 w-4" />}
          <span>{micEnabled ? 'Mic On' : 'Mic Off'}</span>
        </button>

        <button
          type="button"
          onClick={() => void hubController.toggleCam()}
          className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition ${
            camEnabled
              ? 'bg-[#5865f2] text-white hover:bg-[#4752c4]'
              : 'bg-[#2b2d31] text-[#b5bac1] hover:bg-[#35373c] hover:text-white'
          }`}
          title={camEnabled ? 'Matikan Kamera' : 'Nyalakan Kamera'}
        >
          {camEnabled ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
          <span>{camEnabled ? 'Cam On' : 'Cam Off'}</span>
        </button>

        <button
          type="button"
          onClick={() => hubController.toggleDeafen()}
          className={`flex items-center justify-center rounded-xl p-2.5 transition ${
            deafened
              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30 hover:bg-rose-500/30'
              : 'bg-[#2b2d31] text-[#b5bac1] hover:bg-[#35373c] hover:text-white'
          }`}
          title={deafened ? 'Un-deafen (Aktifkan Suara)' : 'Deafen (Bisukan Semua Suara Masuk)'}
        >
          {deafened ? <HeadphoneOff className="h-4 w-4" /> : <Headphones className="h-4 w-4" />}
        </button>
      </div>

      {/* Center: Smart Exclusive Presentation Button */}
      <div className="flex items-center gap-2">
        {isMePresenting ? (
          <button
            type="button"
            onClick={() => void hubController.stopScreenShare()}
            className="flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-rose-600/20 hover:bg-rose-500 transition"
          >
            <MonitorOff className="h-4 w-4" />
            Stop Presentasi
          </button>
        ) : isOtherPresenting || isOtherNextUp ? (
          isInQueue ? (
            <button
              type="button"
              onClick={() => hubController.cancelPresenterRequest()}
              className="flex items-center gap-2 rounded-xl border border-amber-500/50 bg-amber-500/15 px-4 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25 transition"
            >
              <XCircle className="h-4 w-4" />
              Batalkan Pengajuan (Antrean #{myQueueIndex + 1})
            </button>
          ) : (
            <button
              type="button"
              onClick={() => hubController.requestToPresent()}
              className="flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-bold text-[#111214] shadow-lg shadow-amber-500/20 hover:bg-amber-400 transition"
              title="Layar sedang dipakai. Ajukan giliran agar presenter saat ini menerima notifikasi."
            >
              <Hand className="h-4 w-4" />
              Ajukan Presentasi
            </button>
          )
        ) : (
          <button
            type="button"
            onClick={() => setShowScreenPicker(true)}
            className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-emerald-600/20 hover:bg-emerald-500 transition"
          >
            <MonitorUp className="h-4 w-4" />
            Share Screen
          </button>
        )}
      </div>

      {/* Right: Stats & Leave */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setShowStats(!showStats)}
          className={`flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
            showStats
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
              : 'bg-[#2b2d31] text-[#b5bac1] hover:bg-[#35373c] hover:text-white'
          }`}
          title="Toggle WebRTC LAN Stats"
        >
          <Activity className="h-4 w-4" />
          <span className="hidden sm:inline">Stats</span>
        </button>

        <button
          type="button"
          onClick={() => void hubController.leaveRoom(session.isHost)}
          className="flex items-center gap-1.5 rounded-xl bg-[#2b2d31] px-3.5 py-2.5 text-xs font-semibold text-rose-300 hover:bg-rose-600 hover:text-white transition"
          title={session.isHost ? 'Tutup Server & Keluar' : 'Keluar dari Room'}
        >
          <LogOut className="h-4 w-4" />
          <span>{session.isHost ? 'Tutup Host' : 'Keluar'}</span>
        </button>
      </div>
    </div>
  )
}

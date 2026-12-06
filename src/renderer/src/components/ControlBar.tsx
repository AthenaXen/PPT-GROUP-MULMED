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
    <div className="flex items-center justify-between gap-3 border-t border-[#1e3a5f]/70 bg-[#0f172a] px-4 py-2.5">
      {/* Left: Mic, Cam, Deafen */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => void hubController.toggleMic()}
          className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
            micEnabled
              ? 'bg-blue-600 text-white hover:bg-blue-500'
              : 'border border-[#1e3a5f] bg-[#162033] text-slate-400 hover:border-blue-500 hover:text-white'
          }`}
          title={micEnabled ? 'Matikan Mic' : 'Nyalakan Mic'}
        >
          {micEnabled ? <Mic className="h-4 w-4 text-[#bef264]" /> : <MicOff className="h-4 w-4" />}
          <span>{micEnabled ? 'Mic' : 'Muted'}</span>
        </button>

        <button
          type="button"
          onClick={() => void hubController.toggleCam()}
          className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
            camEnabled
              ? 'bg-blue-600 text-white hover:bg-blue-500'
              : 'border border-[#1e3a5f] bg-[#162033] text-slate-400 hover:border-blue-500 hover:text-white'
          }`}
          title={camEnabled ? 'Matikan Kamera' : 'Nyalakan Kamera'}
        >
          {camEnabled ? <Video className="h-4 w-4 text-[#bef264]" /> : <VideoOff className="h-4 w-4" />}
          <span>Cam</span>
        </button>

        <button
          type="button"
          onClick={() => hubController.toggleDeafen()}
          className={`flex items-center justify-center rounded-xl p-2 transition ${
            deafened
              ? 'border border-[#a3e635]/50 bg-[#a3e635]/15 text-[#bef264]'
              : 'border border-[#1e3a5f] bg-[#162033] text-slate-400 hover:border-blue-500 hover:text-white'
          }`}
          title={deafened ? 'Aktifkan Suara Masuk' : 'Bisukan Semua Suara Masuk'}
        >
          {deafened ? <HeadphoneOff className="h-4 w-4" /> : <Headphones className="h-4 w-4" />}
        </button>
      </div>

      {/* Center: Main Presentation Action in Highlighter Green */}
      <div className="flex items-center">
        {isMePresenting ? (
          <button
            type="button"
            onClick={() => void hubController.stopScreenShare()}
            className="flex items-center gap-2 rounded-xl border-2 border-[#a3e635] bg-[#162033] px-5 py-2 text-xs font-bold text-[#bef264] hover:bg-[#a3e635] hover:text-[#090d16] transition"
          >
            <MonitorOff className="h-4 w-4" />
            Stop Presentasi
          </button>
        ) : isOtherPresenting || isOtherNextUp ? (
          isInQueue ? (
            <button
              type="button"
              onClick={() => hubController.cancelPresenterRequest()}
              className="flex items-center gap-2 rounded-xl border border-[#a3e635]/60 bg-[#a3e635]/15 px-4 py-2 text-xs font-bold text-[#bef264] hover:bg-[#a3e635]/25 transition"
            >
              <XCircle className="h-4 w-4" />
              Batal Antre (#{myQueueIndex + 1})
            </button>
          ) : (
            <button
              type="button"
              onClick={() => hubController.requestToPresent()}
              className="flex items-center gap-2 rounded-xl bg-[#a3e635] px-5 py-2 text-xs font-bold text-[#090d16] shadow-md shadow-[#a3e635]/20 hover:bg-[#bef264] transition"
            >
              <Hand className="h-4 w-4" />
              Ajukan Presentasi
            </button>
          )
        ) : (
          <button
            type="button"
            onClick={() => setShowScreenPicker(true)}
            className="flex items-center gap-2 rounded-xl bg-[#a3e635] px-5 py-2 text-xs font-bold text-[#090d16] shadow-md shadow-[#a3e635]/20 hover:bg-[#bef264] transition"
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
          className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
            showStats
              ? 'border border-[#a3e635]/50 bg-[#a3e635]/15 text-[#bef264]'
              : 'border border-[#1e3a5f] bg-[#162033] text-slate-400 hover:border-blue-500 hover:text-white'
          }`}
          title="WebRTC Stats"
        >
          <Activity className="h-4 w-4" />
          <span className="hidden sm:inline">Stats</span>
        </button>

        <button
          type="button"
          onClick={() => void hubController.leaveRoom(session.isHost)}
          className="flex items-center gap-1.5 rounded-xl border border-[#1e3a5f] bg-[#162033] px-3 py-2 text-xs font-semibold text-blue-200 hover:border-blue-400 hover:bg-blue-900/50 hover:text-white transition"
          title={session.isHost ? 'Tutup Host & Keluar' : 'Keluar Room'}
        >
          <LogOut className="h-4 w-4" />
          <span>{session.isHost ? 'Tutup' : 'Keluar'}</span>
        </button>
      </div>
    </div>
  )
}

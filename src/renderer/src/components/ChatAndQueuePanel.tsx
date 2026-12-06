import React, { useEffect, useRef, useState } from 'react'
import { Crown, Hand, MessageSquare, Send, ShieldAlert, SkipForward, Users } from 'lucide-react'
import { useHubStore } from '../store/useHubStore'
import { hubController } from '../services/hubController'

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
}

export const ChatAndQueuePanel: React.FC = () => {
  const [tab, setTab] = useState<'chat' | 'people'>('chat')
  const [draft, setDraft] = useState('')

  const session = useHubStore((s) => s.session)
  const users = useHubStore((s) => s.users)
  const presenter = useHubStore((s) => s.presenter)
  const mediaView = useHubStore((s) => s.mediaView)
  const messages = useHubStore((s) => s.messages)

  const bottomRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (tab === 'chat') {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages.length, tab])

  const handleSend = (e: React.FormEvent): void => {
    e.preventDefault()
    if (!draft.trim()) return
    hubController.sendChat(draft)
    setDraft('')
  }

  return (
    <aside className="flex h-full w-76 shrink-0 flex-col border-l border-[#1e3a5f]/70 bg-[#0f172a]">
      {/* Clean 2-Tab Switcher */}
      <div className="grid grid-cols-2 gap-1 border-b border-[#1e3a5f]/70 p-2">
        <button
          type="button"
          onClick={() => setTab('chat')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition ${
            tab === 'chat'
              ? 'bg-blue-600 text-white'
              : 'text-slate-400 hover:bg-[#162033] hover:text-white'
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5" />
          Chat
        </button>
        <button
          type="button"
          onClick={() => setTab('people')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition ${
            tab === 'people'
              ? 'bg-blue-600 text-white'
              : 'text-slate-400 hover:bg-[#162033] hover:text-white'
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          Peserta ({users.length})
          {presenter.queue.length > 0 && (
            <span className="rounded-full bg-[#a3e635] px-1.5 text-[10px] font-extrabold text-[#090d16]">
              {presenter.queue.length}
            </span>
          )}
        </button>
      </div>

      {tab === 'chat' ? (
        <>
          {/* Compact queue badge if someone is waiting */}
          {presenter.queue.length > 0 && (
            <div className="flex items-center justify-between border-b border-[#a3e635]/30 bg-[#a3e635]/10 px-3 py-2 text-[11px] text-[#bef264]">
              <span className="flex items-center gap-1.5 truncate font-semibold">
                <Hand className="h-3.5 w-3.5 shrink-0" />
                Antre: {presenter.queue.map((q) => q.username).join(', ')}
              </span>
              <button
                type="button"
                onClick={() => setTab('people')}
                className="shrink-0 font-bold underline"
              >
                Lihat
              </button>
            </div>
          )}

          {/* Chat Messages */}
          <div className="flex-1 space-y-2.5 overflow-y-auto px-3.5 py-3">
            {messages.map((msg) =>
              msg.system ? (
                <div
                  key={msg.id}
                  className="rounded-lg border border-[#1e3a5f]/60 bg-[#162033]/60 px-2.5 py-1.5 text-[11px] leading-snug text-slate-400"
                >
                  <span className="mr-1.5 font-mono text-[10px] text-blue-400">
                    {formatTime(msg.createdAt)}
                  </span>
                  {msg.text}
                </div>
              ) : (
                <div key={msg.id}>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-white">{msg.username}</span>
                    {msg.isHost && (
                      <span className="rounded bg-blue-600/30 px-1 text-[9px] font-bold text-blue-200">
                        HOST
                      </span>
                    )}
                    <span className="text-[10px] text-slate-500">{formatTime(msg.createdAt)}</span>
                  </div>
                  <p className="mt-0.5 break-words text-xs leading-relaxed text-slate-200">
                    {msg.text}
                  </p>
                </div>
              )
            )}
            <div ref={bottomRef} />
          </div>

          {/* Chat Input */}
          <form onSubmit={handleSend} className="border-t border-[#1e3a5f]/70 p-2.5">
            <div className="flex items-center gap-2 rounded-xl border border-[#1e3a5f] bg-[#090d16] px-3 py-1.5 focus-within:border-[#a3e635]">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Tulis pesan..."
                className="flex-1 bg-transparent text-xs text-white placeholder-slate-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!draft.trim()}
                className="rounded-lg bg-[#a3e635] p-1.5 text-[#090d16] hover:bg-[#bef264] disabled:opacity-35 transition"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        </>
      ) : (
        <div className="flex-1 space-y-4 overflow-y-auto p-3.5">
          {/* Active Presenter & Queue */}
          <div className="space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-blue-300">
              Panggung &amp; Antrean
            </div>

            <div className="rounded-xl border border-[#1e3a5f] bg-[#162033] p-3">
              <div className="text-[10px] uppercase text-slate-400">Sedang Presentasi</div>
              {presenter.activePresenter ? (
                <div className="mt-1 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-[#bef264]">
                      {presenter.activePresenter.username}
                    </div>
                    <div className="truncate text-[10px] text-slate-400">
                      {presenter.activePresenter.presetLabel}
                    </div>
                  </div>
                  {session?.isHost && presenter.activePresenter.userId !== session.userId && (
                    <button
                      type="button"
                      onClick={() => hubController.forceStopPresenter()}
                      className="rounded-lg border border-blue-500/40 bg-[#0f172a] p-1.5 text-blue-200 hover:border-[#a3e635] hover:text-[#bef264]"
                      title="Stop Paksa"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ) : presenter.nextUp ? (
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#bef264]">
                    Giliran: {presenter.nextUp.username}
                  </span>
                  {session?.isHost && (
                    <button
                      type="button"
                      onClick={() => hubController.skipPresenterTurn()}
                      className="rounded-lg bg-[#0f172a] p-1 text-blue-300 hover:text-white"
                      title="Lewati"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ) : (
                <div className="mt-0.5 text-xs text-slate-400">Kosong</div>
              )}
            </div>

            {presenter.queue.length > 0 && (
              <div className="rounded-xl border border-[#a3e635]/35 bg-[#a3e635]/10 p-2.5">
                <div className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase text-[#bef264]">
                  <Hand className="h-3 w-3" />
                  Antrean ({presenter.queue.length})
                </div>
                <div className="space-y-1">
                  {presenter.queue.map((item, idx) => (
                    <div
                      key={item.userId}
                      className="flex items-center justify-between rounded-lg bg-[#090d16]/50 px-2.5 py-1 text-xs"
                    >
                      <span className="truncate text-white">
                        <span className="mr-1.5 font-mono text-[10px] font-bold text-[#a3e635]">
                          #{idx + 1}
                        </span>
                        {item.username}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {formatTime(item.requestedAt)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Online Users */}
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-blue-300">
              Online ({users.length})
            </div>
            {users.map((user) => {
              const isPresenting = presenter.activePresenter?.userId === user.id
              const queueIdx = presenter.queue.findIndex((q) => q.userId === user.id)
              const lkParticipant = mediaView.participants.find((p) => p.identity === user.id)

              return (
                <div
                  key={user.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-[#162033]/70 px-2.5 py-1.5 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        lkParticipant?.isSpeaking ? 'bg-[#a3e635]' : 'bg-blue-500/60'
                      }`}
                    />
                    <span className="truncate text-slate-100">
                      {user.username}
                      {user.id === session?.userId ? ' (Kamu)' : ''}
                    </span>
                    {user.isHost && <Crown className="h-3 w-3 shrink-0 text-[#a3e635]" />}
                  </div>

                  {isPresenting ? (
                    <span className="rounded bg-[#a3e635] px-1.5 py-0.5 text-[9px] font-extrabold text-[#090d16]">
                      LIVE
                    </span>
                  ) : queueIdx >= 0 ? (
                    <span className="rounded bg-blue-600/30 px-1.5 py-0.5 text-[9px] font-bold text-blue-200">
                      #{queueIdx + 1}
                    </span>
                  ) : null}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </aside>
  )
}

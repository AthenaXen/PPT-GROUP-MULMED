import React, { useEffect, useRef, useState } from 'react'
import { Crown, Hand, MessageSquare, MonitorPlay, Send, ShieldAlert, SkipForward } from 'lucide-react'
import { useHubStore } from '../store/useHubStore'
import { hubController } from '../services/hubController'

function formatTime(ts: number): string {
  const d = new Date(ts)
  return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
}

export const ChatAndQueuePanel: React.FC = () => {
  const session = useHubStore((s) => s.session)
  const presenter = useHubStore((s) => s.presenter)
  const messages = useHubStore((s) => s.messages)

  const [draft, setDraft] = useState('')
  const bottomRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length])

  const handleSend = (e: React.FormEvent): void => {
    e.preventDefault()
    if (!draft.trim()) return
    hubController.sendChat(draft)
    setDraft('')
  }

  return (
    <aside className="flex h-full w-80 shrink-0 flex-col border-l border-[#2b2d31] bg-[#1e1f22]">
      {/* Presenter Queue Card */}
      <div className="border-b border-[#2b2d31] p-4">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#b5bac1]">
            <MonitorPlay className="h-3.5 w-3.5 text-[#99a4ff]" />
            Antrean Presentasi
          </div>
          <span className="rounded bg-[#2b2d31] px-1.5 py-0.5 text-[10px] font-semibold text-[#949ba4]">
            1 Layar Aktif
          </span>
        </div>

        <div className="space-y-2">
          {/* Active presenter */}
          <div className="rounded-lg border border-[#35373c] bg-[#16171a] px-3 py-2">
            <div className="text-[10px] font-semibold uppercase text-[#949ba4]">
              Sedang Presentasi
            </div>
            {presenter.activePresenter ? (
              <div className="mt-1 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-white">
                    {presenter.activePresenter.username}
                  </div>
                  <div className="truncate text-[10px] text-[#949ba4]">
                    {presenter.activePresenter.presetLabel}
                  </div>
                </div>
                {session?.isHost && presenter.activePresenter.userId !== session.userId && (
                  <button
                    type="button"
                    onClick={() => hubController.forceStopPresenter()}
                    className="rounded bg-rose-500/20 p-1.5 text-rose-300 hover:bg-rose-500/40 transition"
                    title="Paksa hentikan layar (Host)"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ) : presenter.nextUp ? (
              <div className="mt-1 flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-emerald-300">
                  Giliran: {presenter.nextUp.username}
                </div>
                {session?.isHost && (
                  <button
                    type="button"
                    onClick={() => hubController.skipPresenterTurn()}
                    className="rounded bg-[#2b2d31] p-1 text-[#b5bac1] hover:bg-[#35373c] hover:text-white"
                    title="Lewati giliran"
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-0.5 text-xs text-[#6d6f78]">Kosong — siapa saja bisa mulai</div>
            )}
          </div>

          {/* Queue list */}
          {presenter.queue.length > 0 && (
            <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 p-2.5">
              <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase text-amber-300">
                <Hand className="h-3 w-3" />
                Mengajukan Presentasi ({presenter.queue.length})
              </div>
              <div className="space-y-1">
                {presenter.queue.map((item, idx) => (
                  <div
                    key={item.userId}
                    className="flex items-center justify-between rounded bg-black/25 px-2 py-1 text-xs"
                  >
                    <span className="truncate text-amber-100">
                      <span className="mr-1.5 font-mono text-[10px] text-amber-400">
                        #{idx + 1}
                      </span>
                      {item.username}
                    </span>
                    <span className="text-[10px] text-amber-200/70">
                      {formatTime(item.requestedAt)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Chat header */}
      <div className="flex items-center gap-2 border-b border-[#2b2d31] px-4 py-2.5">
        <MessageSquare className="h-4 w-4 text-[#949ba4]" />
        <span className="text-xs font-bold text-white"># general</span>
      </div>

      {/* Message list */}
      <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-3">
        {messages.map((msg) =>
          msg.system ? (
            <div
              key={msg.id}
              className="rounded-lg border border-[#2b2d31] bg-[#16171a] px-2.5 py-1.5 text-[11px] leading-relaxed text-[#949ba4]"
            >
              <span className="mr-1.5 font-mono text-[10px] text-[#6d6f78]">
                {formatTime(msg.createdAt)}
              </span>
              {msg.text}
            </div>
          ) : (
            <div key={msg.id} className="group">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-white">{msg.username}</span>
                {msg.isHost && (
                  <span className="inline-flex items-center gap-0.5 rounded bg-[#5865f2]/25 px-1 py-0.2 text-[9px] font-bold text-[#99a4ff]">
                    <Crown className="h-2.5 w-2.5" /> HOST
                  </span>
                )}
                <span className="text-[10px] text-[#6d6f78]">{formatTime(msg.createdAt)}</span>
              </div>
              <p className="mt-0.5 break-words text-xs leading-relaxed text-[#dbdee1]">
                {msg.text}
              </p>
            </div>
          )
        )}
        <div ref={bottomRef} />
      </div>

      {/* Chat composer */}
      <form onSubmit={handleSend} className="border-t border-[#2b2d31] p-3">
        <div className="flex items-center gap-2 rounded-xl border border-[#35373c] bg-[#111214] px-3 py-1.5 focus-within:border-[#5865f2]">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Kirim pesan ke #general..."
            className="flex-1 bg-transparent text-xs text-white placeholder-[#6d6f78] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            className="rounded-lg bg-[#5865f2] p-1.5 text-white hover:bg-[#4752c4] disabled:opacity-40 transition"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </div>
      </form>
    </aside>
  )
}

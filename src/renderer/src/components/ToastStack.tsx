import React from 'react'
import { AlertTriangle, BellRing, CheckCircle2, Info, X } from 'lucide-react'
import { useHubStore } from '../store/useHubStore'

export const ToastStack: React.FC = () => {
  const toasts = useHubStore((s) => s.toasts)
  const dismissToast = useHubStore((s) => s.dismissToast)

  if (toasts.length === 0) return null

  return (
    <div className="pointer-events-none fixed right-4 top-14 z-50 flex w-88 max-w-[calc(100vw-2rem)] flex-col gap-2">
      {toasts.map((toast) => {
        const isHighlight = toast.kind === 'request' || toast.kind === 'turn'
        const styleClass = isHighlight
          ? 'border-[#a3e635]/60 bg-[#0f172a]/95 text-[#bef264]'
          : 'border-blue-500/50 bg-[#0f172a]/95 text-blue-100'

        const Icon =
          toast.kind === 'request'
            ? BellRing
            : toast.kind === 'turn'
              ? CheckCircle2
              : toast.kind === 'error'
                ? AlertTriangle
                : Info

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 shadow-2xl backdrop-blur-md ${styleClass}`}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold">{toast.title}</div>
              {toast.description && (
                <div className="mt-0.5 text-[11px] text-slate-300 leading-snug">
                  {toast.description}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="rounded p-0.5 text-slate-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )
      })}
    </div>
  )
}

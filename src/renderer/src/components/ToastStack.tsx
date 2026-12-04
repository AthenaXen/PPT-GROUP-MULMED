import React from 'react'
import { AlertTriangle, BellRing, CheckCircle2, Info, X } from 'lucide-react'
import { useHubStore } from '../store/useHubStore'

export const ToastStack: React.FC = () => {
  const toasts = useHubStore((s) => s.toasts)
  const dismissToast = useHubStore((s) => s.dismissToast)

  if (toasts.length === 0) return null

  return (
    <div className="pointer-events-none fixed right-4 top-4 z-50 flex w-96 max-w-[calc(100vw-2rem)] flex-col gap-2">
      {toasts.map((toast) => {
        const styleMap = {
          request: 'border-amber-500/50 bg-[#2a2315]/95 text-amber-100',
          turn: 'border-emerald-500/50 bg-[#12291e]/95 text-emerald-100',
          error: 'border-rose-500/50 bg-[#2c1519]/95 text-rose-100',
          info: 'border-[#5865f2]/50 bg-[#1c1e2e]/95 text-[#e6e8ff]'
        }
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
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 shadow-2xl backdrop-blur-md ${styleMap[toast.kind]}`}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold">{toast.title}</div>
              {toast.description && (
                <div className="mt-0.5 text-[11px] opacity-85 leading-snug">
                  {toast.description}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="rounded p-0.5 opacity-60 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )
      })}
    </div>
  )
}

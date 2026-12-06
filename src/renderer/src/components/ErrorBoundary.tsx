import React from 'react'
import { AlertTriangle, FolderOpen, RefreshCw } from 'lucide-react'

interface ErrorBoundaryState {
  hasError: boolean
  errorMessage: string
  errorStack?: string
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, errorMessage: '' }
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Terjadi error tak terduga pada tampilan.',
      errorStack: error.stack
    }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    try {
      void window.nuggas.logRendererError({
        scope: 'react-boundary',
        message: error.message,
        stack: `${error.stack || ''}\nComponentStack:${info.componentStack || ''}`
      })
    } catch {
      // ignore
    }
  }

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children
    }

    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#111214] p-6 text-[#f2f3f5]">
        <div className="w-full max-w-lg rounded-2xl border border-rose-500/30 bg-[#1e1f22] p-6 shadow-2xl">
          <div className="flex items-center gap-3 text-rose-300">
            <AlertTriangle className="h-6 w-6 shrink-0" />
            <h1 className="text-lg font-bold">Tampilan Mengalami Gangguan</h1>
          </div>
          <p className="mt-2 text-xs text-[#b5bac1]">
            Error sudah otomatis disimpan ke file log diagnostik. Kamu bisa memuat ulang tampilan
            tanpa menutup aplikasi.
          </p>
          <pre className="mt-3 max-h-40 overflow-auto rounded-lg bg-[#111214] p-3 font-mono text-[11px] text-rose-200">
            {this.state.errorMessage}
          </pre>
          <div className="mt-5 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => void window.nuggas.openLogsFolder()}
              className="flex items-center gap-1.5 rounded-lg border border-[#35373c] bg-[#2b2d31] px-3.5 py-2 text-xs font-semibold text-[#dbdee1] hover:bg-[#35373c]"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              Buka Folder Log
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="flex items-center gap-1.5 rounded-lg bg-[#5865f2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4752c4]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Muat Ulang Tampilan
            </button>
          </div>
        </div>
      </div>
    )
  }
}

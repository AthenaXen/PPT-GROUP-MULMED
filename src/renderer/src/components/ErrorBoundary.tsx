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
      <div className="flex h-screen w-screen items-center justify-center bg-[#090d16] p-6 text-white">
        <div className="w-full max-w-md rounded-2xl border border-[#1e3a5f] bg-[#0f172a] p-6 shadow-2xl">
          <div className="flex items-center gap-2.5 text-[#bef264]">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <h1 className="text-base font-bold">Tampilan Mengalami Gangguan</h1>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            Error otomatis tersimpan di log diagnostik.
          </p>
          <pre className="mt-3 max-h-36 overflow-auto rounded-lg border border-[#1e3a5f] bg-[#090d16] p-3 font-mono text-[11px] text-blue-200">
            {this.state.errorMessage}
          </pre>
          <div className="mt-5 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => void window.nuggas.openLogsFolder()}
              className="flex items-center gap-1.5 rounded-lg border border-[#1e3a5f] bg-[#162033] px-3 py-2 text-xs font-semibold text-blue-200 hover:border-blue-500"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              Folder Log
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="flex items-center gap-1.5 rounded-lg bg-[#a3e635] px-4 py-2 text-xs font-bold text-[#090d16] hover:bg-[#bef264]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Muat Ulang
            </button>
          </div>
        </div>
      </div>
    )
  }
}

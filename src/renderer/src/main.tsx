import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import './index.css'

// Forward uncaught renderer errors to main-process file log
window.addEventListener('error', (event) => {
  try {
    void window.nuggas.logRendererError({
      scope: 'window.onerror',
      message: event.message || 'Uncaught error',
      stack: event.error instanceof Error ? event.error.stack : `${event.filename}:${event.lineno}`
    })
  } catch {
    // ignore
  }
})

window.addEventListener('unhandledrejection', (event) => {
  try {
    const reason = event.reason
    void window.nuggas.logRendererError({
      scope: 'unhandledrejection',
      message: reason instanceof Error ? reason.message : String(reason),
      stack: reason instanceof Error ? reason.stack : undefined
    })
  } catch {
    // ignore
  }
})

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
)

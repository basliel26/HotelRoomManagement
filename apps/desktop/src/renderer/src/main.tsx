import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { App } from './App'
import { AuthProvider } from './context/AuthContext'
import { BranchProvider } from './context/BranchContext'
import { ThemeProvider } from './context/ThemeContext'
import '@fontsource/montserrat/400.css'
import '@fontsource/montserrat/500.css'
import '@fontsource/montserrat/600.css'
import '@fontsource/montserrat/700.css'
import './styles.css'

function ErrorBoundary({ children }: { children: React.ReactNode }) {
  const [error, setError] = React.useState<{ message: string; stack?: string } | null>(null)

  React.useEffect(() => {
    const onError = (event: ErrorEvent) => {
      setError({ message: event.message, stack: `${event.filename}:${event.lineno}:${event.colno}` })
      console.error('[WINDOW ERROR]', event.message, event.filename, event.lineno, event.colno)
    }
    const onRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason
      setError({ message: reason?.message || String(reason), stack: reason?.stack })
      console.error('[UNHANDLED REJECTION]', reason)
    }
    window.addEventListener('error', onError)
    window.addEventListener('unhandledrejection', onRejection)
    return () => {
      window.removeEventListener('error', onError)
      window.removeEventListener('unhandledrejection', onRejection)
    }
  }, [])

  if (error) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#0f1412', color: '#e7efe9', padding: 16 }}>
        <div className="card" style={{ width: 520, display: 'grid', gap: 10, color: '#e7efe9' }}>
          <h2 style={{ margin: 0, color: '#f87171' }}>Renderer error</h2>
          <pre style={{ margin: 0, color: '#9aaca3', fontSize: 12, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{error.message}\n{error.stack || ''}</pre>
          <button onClick={() => window.location.reload()} style={{ width: 'fit-content', background: '#2fb67a', color: '#072016', border: 'none', padding: '8px 12px', borderRadius: 8, fontWeight: 700, cursor: 'pointer' }}>Reload</button>
        </div>
      </div>
    )
  }

  return <>{children}</>
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HashRouter>
      <ThemeProvider>
        <AuthProvider>
          <BranchProvider>
            <ErrorBoundary>
              <App />
            </ErrorBoundary>
          </BranchProvider>
        </AuthProvider>
      </ThemeProvider>
    </HashRouter>
  </React.StrictMode>
)

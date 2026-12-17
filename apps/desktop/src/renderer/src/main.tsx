import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { App } from './App'
import { AuthProvider } from './context/AuthContext'
import { BranchProvider } from './context/BranchContext'
import { ThemeProvider } from './context/ThemeContext'
import { LocaleProvider, translateCurrent } from './context/LocaleContext'
import { toast } from 'sonner'
import '@fontsource/montserrat/400.css'
import '@fontsource/montserrat/500.css'
import '@fontsource/montserrat/600.css'
import '@fontsource/montserrat/700.css'
import './styles.css'

function ErrorBoundary({ children }: { children: React.ReactNode }) {
  const [hasError, setHasError] = React.useState(false)

  React.useEffect(() => {
    const onError = (event: ErrorEvent) => {
      setHasError(true)
      console.error('[WINDOW ERROR]', event.message, event.filename, event.lineno, event.colno)
    }
    const onRejection = (event: PromiseRejectionEvent) => {
      console.error('[UNHANDLED REJECTION]', event.reason)
      toast.error(translateCurrent('An unexpected problem occurred. Please try again. If it keeps happening, reload the app.'))
    }
    window.addEventListener('error', onError)
    window.addEventListener('unhandledrejection', onRejection)
    return () => {
      window.removeEventListener('error', onError)
      window.removeEventListener('unhandledrejection', onRejection)
    }
  }, [])

  if (hasError) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#0f1412', color: '#e7efe9', padding: 16 }}>
        <div className="card" style={{ width: 520, display: 'grid', gap: 10, color: '#e7efe9' }}>
          <h2 style={{ margin: 0, color: '#f87171' }}>{translateCurrent('Something went wrong')}</h2>
          <p style={{ margin: 0, color: '#9aaca3' }}>{translateCurrent('The app encountered a problem. Reload the page to continue. If it keeps happening, contact your administrator.')}</p>
          <button onClick={() => window.location.reload()} style={{ width: 'fit-content', background: '#2fb67a', color: '#072016', border: 'none', padding: '8px 12px', borderRadius: 8, fontWeight: 700, cursor: 'pointer' }}>{translateCurrent('Reload')}</button>
        </div>
      </div>
    )
  }

  return <>{children}</>
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HashRouter>
      <LocaleProvider>
        <ThemeProvider>
          <AuthProvider>
            <BranchProvider>
              <ErrorBoundary>
                <App />
              </ErrorBoundary>
            </BranchProvider>
          </AuthProvider>
        </ThemeProvider>
      </LocaleProvider>
    </HashRouter>
  </React.StrictMode>
)

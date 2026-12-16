import { useEffect, useRef, useState } from 'react'
import { runSync } from '../lib/sync'
import { Button, Modal } from './ui'
import { RefreshCw } from 'lucide-react'

export function SyncBar() {
  const [status, setStatus] = useState('Not synced yet')
  const [errorDetails, setErrorDetails] = useState('')
  const [errorOpen, setErrorOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const running = useRef(false)
  async function syncNow() {
    if (running.current) return
    running.current = true
    setBusy(true)
    setStatus('Syncing...')
    try {
      const r = await runSync()
      setStatus(r.error ? `Sync error: ${r.error}` : `Synced · ${r.pushed} up · ${r.pulled} down`)
      setErrorDetails(r.error || '')
      if (!r.error) window.dispatchEvent(new Event('hrm:synced'))
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error)
      setStatus(`Sync error: ${detail}`)
      setErrorDetails(detail)
    } finally {
      running.current = false
      setBusy(false)
    }
  }
  useEffect(() => {
    syncNow()
    const t = setInterval(syncNow, 30000)
    return () => clearInterval(t)
  }, [])
  return (
    <>
      <div className="flex items-center gap-2">
        {errorDetails ? (
          <button type="button" onClick={()=>setErrorOpen(true)} className="max-w-28 truncate text-[11px] font-medium text-brand-danger underline underline-offset-2 sm:max-w-48" title="View full sync error">
            Sync error
          </button>
        ) : (
          <span className="hidden max-w-48 truncate text-[11px] text-brand-muted sm:block" title={status}>{status}</span>
        )}
        <Button onClick={syncNow} disabled={busy} variant="secondary" size="sm" className="whitespace-nowrap">
          <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />{busy ? 'Syncing' : 'Sync now'}
        </Button>
      </div>
      <Modal open={errorOpen} onClose={()=>setErrorOpen(false)} title="Sync error" description="Full error details" size="md">
        <pre className="max-h-80 select-text overflow-auto whitespace-pre-wrap break-words rounded-lg bg-brand-panel2 p-3 text-xs text-brand-text">{errorDetails}</pre>
        <div className="mt-4 flex justify-end">
          <Button type="button" variant="secondary" onClick={()=>setErrorOpen(false)}>Close</Button>
        </div>
      </Modal>
    </>
  )
}

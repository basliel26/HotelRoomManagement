import { useEffect, useRef, useState } from 'react'
import { runSync } from '../lib/sync'
import { Button } from './ui'
import { RefreshCw } from 'lucide-react'

export function SyncBar() {
  const [status, setStatus] = useState('Not synced yet')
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
      if (!r.error) window.dispatchEvent(new Event('hrm:synced'))
    } catch (error) {
      setStatus(`Sync error: ${error instanceof Error ? error.message : String(error)}`)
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
    <div className="flex items-center gap-2">
      <span className={`hidden max-w-48 truncate text-[11px] sm:block ${status.startsWith('Sync error') ? 'text-brand-danger' : 'text-brand-muted'}`} title={status}>{status}</span>
      <Button onClick={syncNow} disabled={busy} variant="secondary" size="sm" className="whitespace-nowrap">
        <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />{busy ? 'Syncing' : 'Sync now'}
      </Button>
    </div>
  )
}

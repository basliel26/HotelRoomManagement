import { useEffect, useState } from 'react'
import { runSync } from '../lib/sync'
import { Button } from './ui'

type Props = { onSynced?: () => void | Promise<void> }

export function SyncBar({ onSynced }: Props) {
  const [status, setStatus] = useState('Not synced yet')
  const [busy, setBusy] = useState(false)
  async function syncNow() {
    setBusy(true)
    setStatus('Syncing...')
    const r = await runSync()
    setBusy(false)
    setStatus(r.error ? `Sync error: ${r.error}` : `Synced: pushed ${r.pushed}, pulled ${r.pulled}, ID scans ${r.scans}`)
    if (!r.error) {
      await onSynced?.()
      window.dispatchEvent(new Event('hrm:synced'))
    }
  }
  useEffect(() => {
    syncNow()
    const t = setInterval(syncNow, 30000)
    return () => clearInterval(t)
  }, [])
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-5">
      <div className="flex items-center gap-2">
        <Button onClick={syncNow} disabled={busy} variant="secondary" size="sm">
          {busy ? 'Syncing...' : 'Sync now'}
        </Button>
        <span className="text-xs text-brand-muted">{status}</span>
      </div>
    </div>
  )
}

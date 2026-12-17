import { useCallback, useEffect, useRef, useState } from 'react'
import { runSync } from '../lib/sync'
import { Button, Modal } from './ui'
import { RefreshCw } from 'lucide-react'
import { useNotifications } from './NotificationCenter'
import { userFacingError } from '../lib/userFacingError'
import { useLocale } from '../context/LocaleContext'

export function SyncBar() {
  const { t } = useLocale()
  const { setSyncError } = useNotifications()
  const [status, setStatus] = useState('Not synced yet')
  const [errorDetails, setErrorDetails] = useState('')
  const [errorOpen, setErrorOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const running = useRef(false)
  const syncNow = useCallback(async () => {
    if (running.current) return
    running.current = true
    setBusy(true)
    setStatus(t('Syncing...'))
    try {
      const r = await runSync()
      const friendlyError = r.error
        ? userFacingError(r.error, 'Some changes could not sync. They are saved on this device and will retry automatically.', 'Sync changes')
        : ''
      setStatus(friendlyError ? t('Sync needs attention') : t('Synced · {pushed} up · {pulled} down', { pushed: r.pushed, pulled: r.pulled }))
      setErrorDetails(friendlyError)
      setSyncError(friendlyError)
      if (!r.error) window.dispatchEvent(new Event('hrm:synced'))
    } catch (error) {
      const friendlyError = userFacingError(error, 'Sync is temporarily unavailable. Your changes remain saved and will retry automatically.', 'Sync changes')
      setStatus(t('Sync needs attention'))
      setErrorDetails(friendlyError)
      setSyncError(friendlyError)
    } finally {
      running.current = false
      setBusy(false)
    }
  }, [setSyncError, t])
  useEffect(() => {
    syncNow()
    const interval = setInterval(syncNow, 30000)
    const requestSync = () => { void syncNow() }
    window.addEventListener('hrm:sync-request', requestSync)
    return () => {
      clearInterval(interval)
      window.removeEventListener('hrm:sync-request', requestSync)
    }
  }, [syncNow])
  return (
    <>
      <div className="flex items-center gap-2">
        {errorDetails ? (
          <button type="button" onClick={()=>setErrorOpen(true)} className="max-w-48 break-words text-left text-[11px] font-medium leading-tight text-brand-danger underline underline-offset-2" title={t('View sync status')}>
            {t('Sync needs attention')}
          </button>
        ) : (
          <span className="hidden max-w-48 truncate text-[11px] text-brand-muted sm:block" title={status}>{status}</span>
        )}
        <Button onClick={syncNow} disabled={busy} variant="secondary" size="sm" className="whitespace-nowrap">
          <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />{t(busy ? 'Syncing' : 'Sync now')}
        </Button>
      </div>
      <Modal open={errorOpen} onClose={()=>setErrorOpen(false)} title={t('Sync needs attention')} description={t('Your changes are saved on this device.')} size="md">
        <p role="status" className="rounded-lg bg-brand-panel2 p-3 text-sm text-brand-text">{errorDetails}</p>
        <div className="mt-4 flex justify-end">
          <Button type="button" variant="secondary" onClick={()=>setErrorOpen(false)}>{t('Close')}</Button>
        </div>
      </Modal>
    </>
  )
}

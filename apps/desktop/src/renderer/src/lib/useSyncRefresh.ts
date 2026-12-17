import { useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { userFacingError } from './userFacingError'

export function useSyncRefresh(refresh: () => void | Promise<void>, onError?: (error: unknown) => void) {
  const refreshRef = useRef(refresh)
  const onErrorRef = useRef(onError)

  useEffect(() => {
    refreshRef.current = refresh
    onErrorRef.current = onError
  }, [refresh, onError])

  useEffect(() => {
    const handleSync = () => {
      Promise.resolve()
        .then(() => refreshRef.current())
        .catch(error => {
          if (onErrorRef.current) {
            onErrorRef.current(error)
            return
          }
          toast.error(userFacingError(error, 'Could not refresh after sync. Try again in a moment.', 'Sync refresh'))
        })
    }
    window.addEventListener('hrm:synced', handleSync)
    return () => window.removeEventListener('hrm:synced', handleSync)
  }, [])
}

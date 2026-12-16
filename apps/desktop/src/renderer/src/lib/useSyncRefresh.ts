import { useEffect, useRef } from 'react'

export function useSyncRefresh(refresh: () => void | Promise<void>) {
  const refreshRef = useRef(refresh)

  useEffect(() => {
    refreshRef.current = refresh
  }, [refresh])

  useEffect(() => {
    const handleSync = () => {
      void refreshRef.current()
    }
    window.addEventListener('hrm:synced', handleSync)
    return () => window.removeEventListener('hrm:synced', handleSync)
  }, [])
}

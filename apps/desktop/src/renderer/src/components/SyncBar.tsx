import { useState } from 'react'
import { runSync } from '../lib/sync'

export function SyncBar() {
  const [status, setStatus] = useState('Not synced yet')
  const [busy, setBusy] = useState(false)
  async function syncNow() {
    setBusy(true); setStatus('Syncing...')
    const r = await runSync()
    setBusy(false)
    setStatus(r.error ? ('Sync error: ' + r.error) : ('Synced: pushed ' + r.pushed + ', pulled ' + r.pulled))
  }
  return (
    <div style={{ display:'flex', gap:8, alignItems:'center', marginBottom:12 }}>
      <button onClick={syncNow} disabled={busy} style={{ background:'#1d2522', color:'#e7efe9', border:'1px solid #2a3531', padding:'6px 10px', borderRadius:6, cursor:'pointer' }}>{busy ? 'Syncing...' : 'Sync now'}</button>
      <span style={{ color:'#9aaca3', fontSize:12 }}>{status}</span>
    </div>
  )
}
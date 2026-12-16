import { useEffect, useState } from 'react'
import { db } from '../lib/db'
import { runSync } from '../lib/sync'
import { supabase, supabaseConfigured } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useBranch } from '../context/BranchContext'
import { downloadCsv, tableToCsv, nowFileStamp } from '../lib/csv'
import { Page, PageHeader, Card, Button, Input, Select, Badge } from '../components/ui'
import { SyncBar } from '../components/SyncBar'

export function SettingsPage() {
  const { profile, session, signOut } = useAuth()
  const { branchId, setBranchId, branches } = useBranch()
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
  const [diag, setDiag] = useState({
    adb: false,
    devices: [] as string[],
    companion: false,
    version: '',
    outboxPending: 0,
    scanPending: 0,
    lastSync: '',
    error: '',
    checking: false
  })
  const [syncResult, setSyncResult] = useState<any>(null)
  const [syncBusy, setSyncBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [exportError, setExportError] = useState('')
  const [exporting, setExporting] = useState(false)
  const [form, setForm] = useState({ full_name: profile?.full_name || '', new_password: '', confirm_password: '' })

  async function refreshDiagnostics() {
    setDiag(prev => ({ ...prev, checking: true }))
    setMsg('')
    setErr('')
    setExportError('')
    try {
      const [status, outbox, scans, lastSync] = await Promise.all([
        window.hrm.idCapture.status(),
        window.hrm.sync.getOutbox(200),
        window.hrm.idScan.pending(50),
        window.hrm.meta.get('last_sync_at')
      ])
      setDiag({
        adb: Boolean(status.adb),
        devices: Array.isArray(status.devices) ? status.devices : [],
        companion: Boolean(status.companion),
        version: status.version || '',
        outboxPending: Array.isArray(outbox) ? outbox.length : 0,
        scanPending: Array.isArray(scans) ? scans.length : 0,
        lastSync: lastSync || '',
        error: status.error || '',
        checking: false
      })
    } catch (e: any) {
      setDiag(prev => ({ ...prev, checking: false, error: e?.message || String(e) }))
    }
  }

  async function runSyncNow() {
    setSyncBusy(true)
    setSyncResult(null)
    setMsg('')
    setErr('')
    setExportError('')
    try {
      const r = await runSync()
      setSyncResult(r)
      if (r.error) setExportError(`Sync error: ${r.error}`)
      else setMsg(`Synced: pushed ${r.pushed}, pulled ${r.pulled}, ID scans ${r.scans}`)
      await refreshDiagnostics()
    } catch (e: any) {
      setExportError(`Sync failed: ${e?.message || String(e)}`)
    } finally {
      setSyncBusy(false)
    }
  }

  async function saveProfile() {
    setMsg('')
    setErr('')
    if (!profile) return setErr('No profile loaded.')
    if (!supabase) return setErr('Supabase not configured.')
    const name = form.full_name.trim()
    if (!name) return setErr('Full name is required.')
    try {
      const { error } = await supabase.auth.updateUser({ data: { full_name: name } })
      if (error) throw error
      await db.upsert('profiles', { ...profile, full_name: name, updated_at: new Date().toISOString() })
      setMsg('Profile name saved.')
      await refreshDiagnostics()
    } catch (e: any) {
      setErr(`Profile save failed: ${e?.message || String(e)}`)
    }
  }

  async function changePassword() {
    setMsg('')
    setErr('')
    if (!supabase) return setErr('Supabase not configured.')
    if (form.new_password.length < 6) return setErr('Password must be at least 6 characters.')
    if (form.new_password !== form.confirm_password) return setErr('Passwords do not match.')
    try {
      const { error } = await supabase.auth.updateUser({ password: form.new_password })
      if (error) throw error
      setForm({ ...form, new_password: '', confirm_password: '' })
      setMsg('Password changed. Use the new password at next sign-in.')
    } catch (e: any) {
      setErr(`Password change failed: ${e?.message || String(e)}`)
    }
  }

  async function exportData() {
    setExporting(true)
    setMsg('')
    setExportError('')
    try {
      const b = profile?.role === 'admin' ? null : (profile?.branch_id || null)
      const tables = ['branches', 'profiles', 'room_types', 'rooms', 'rentals', 'breakfast_types', 'meal_services', 'rental_payments', 'id_scan_uploads']
      let csv = `Woliso Hotel Management Export\r\nGenerated: ${new Date().toISOString()}\r\nBranch: ${b || 'all'}\r\n\r\n`
      for (const table of tables) {
        try {
          const rows = await window.hrm.db.listAll(table, b)
          let data = rows as any[]
          if (b && table === 'branches') data = data.filter((r: any) => r.branch_id === b)
          if (b && table === 'id_scan_uploads') data = data.filter((r: any) => r.branch_id === b)
          const columns = data.length ? Object.keys(data[0]) : []
          csv += tableToCsv(table.toUpperCase(), columns, data)
        } catch (e: any) {
          csv += `${table.toUpperCase()}\r\nExport error: ${e?.message || String(e)}\r\n\r\n`
        }
      }
      downloadCsv(`hrm-export-${nowFileStamp()}.csv`, csv)
      setMsg('Export downloaded.')
    } catch (e: any) {
      setExportError(`Export failed: ${e?.message || String(e)}`)
    } finally {
      setExporting(false)
    }
  }

  async function openDataFolder() {
    setMsg('')
    setExportError('')
    try {
      await window.hrm.settings.openDataFolder()
      setMsg('Local data folder opened.')
    } catch (e: any) {
      setExportError(`Open folder failed: ${e?.message || String(e)}`)
    }
  }

  async function handleSignOut() {
    setMsg('')
    setErr('')
    await signOut()
  }

  useEffect(() => {
    setForm({ full_name: profile?.full_name || '', new_password: '', confirm_password: '' })
  }, [profile?.full_name])
  useEffect(() => {
    refreshDiagnostics()
  }, [])

  return (
    <Page>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader title="Settings" description="Account settings, sync, and data tools." />
        <Badge variant="default">{profile?.role || 'unknown'}</Badge>
      </div>
      <SyncBar onSynced={refreshDiagnostics} />

      <Card className="max-w-2xl">
        <PageHeader title="Account" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
          <div className="flex flex-col gap-1"><span className="text-brand-muted">Signed in</span><span className="text-brand-text">{session?.user.email || '-'}</span></div>
          <div className="flex flex-col gap-1"><span className="text-brand-muted">Profile</span><span className="text-brand-text">{profile ? `${profile.full_name} (${profile.role})` : '-'}</span></div>
          <div className="flex flex-col gap-1"><span className="text-brand-muted">Branch</span><span className="text-brand-text">{profile?.branch_id || (profile?.role === 'admin' ? 'All branches' : 'No branch')}</span></div>
          <div className="flex flex-col gap-1"><span className="text-brand-muted">Supabase</span><span className="text-brand-text">{supabaseConfigured ? 'configured' : 'missing env'}</span></div>
        </div>
        <div className="mt-5 flex flex-col gap-1 text-sm text-brand-muted">
          <div>URL</div>
          <div className="break-all">{url || '-'}</div>
          <div>App version</div>
          <div>{window.hrm.version}</div>
        </div>

        <form onSubmit={e => { e.preventDefault(); saveProfile() }} className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-sm text-brand-muted">Full name</span>
            <Input value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} required />
          </div>
          <div className="col-span-1">
            <Button type="submit" variant="primary">Save profile name</Button>
          </div>
        </form>

        <form onSubmit={e => { e.preventDefault(); changePassword() }} className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-brand-line pt-5">
          <PageHeader title="Change login password" />
          <label className="flex flex-col gap-1 text-sm text-brand-text">
            New password
            <Input type="password" value={form.new_password} onChange={e => setForm({ ...form, new_password: e.target.value })} minLength={6} required />
          </label>
          <label className="flex flex-col gap-1 text-sm text-brand-text">
            Confirm password
            <Input type="password" value={form.confirm_password} onChange={e => setForm({ ...form, confirm_password: e.target.value })} minLength={6} required />
          </label>
          <div className="col-span-1">
            <Button type="submit" variant="primary">Change password</Button>
          </div>
          <p className="col-span-full text-xs text-brand-muted">This changes your Supabase login password immediately.</p>
        </form>

        {profile?.role === 'admin' && (
          <div className="mt-6 border-t border-brand-line pt-5">
            <PageHeader title="Active branch filter" />
            <Select value={branchId} onChange={e=>setBranchId(e.target.value)} className="w-fit max-w-xs">
              <option value="">All branches</option>
              {branches.map(b => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </Select>
          </div>
        )}
      </Card>

      <Card className="max-w-xl">
        <PageHeader title="System tools" />
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <Button onClick={refreshDiagnostics} disabled={diag.checking} variant="secondary">{diag.checking ? 'Checking...' : 'Check ADB & companion'}</Button>
          <Button onClick={runSyncNow} disabled={syncBusy} variant="primary">{syncBusy ? 'Syncing...' : 'Run sync now'}</Button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
          <div className="flex flex-col gap-1"><span className="text-brand-muted">ADB</span><span className="text-brand-text">{diag.adb ? 'available' : 'not available'}</span></div>
          <div className="flex flex-col gap-1"><span className="text-brand-muted">Devices</span><span className="text-brand-text">{diag.devices.length ? diag.devices.join(', ') : 'none'}</span></div>
          <div className="flex flex-col gap-1"><span className="text-brand-muted">Companion</span><span className="text-brand-text">{diag.companion ? 'online' : 'offline'}</span></div>
          <div className="flex flex-col gap-1"><span className="text-brand-muted">Pending outbox</span><span className="text-brand-text">{diag.outboxPending}</span></div>
          <div className="flex flex-col gap-1"><span className="text-brand-muted">Pending ID scans</span><span className="text-brand-text">{diag.scanPending}</span></div>
          <div className="flex flex-col gap-1"><span className="text-brand-muted">Last sync</span><span className="text-brand-text break-all">{diag.lastSync || '-'}</span></div>
        </div>
        {syncResult && (
          <div className="mt-3 text-xs text-brand-success">{`Last sync: pushed ${syncResult.pushed}, pulled ${syncResult.pulled}, ID scans ${syncResult.scans}${syncResult.error ? ' - error: ' + syncResult.error : ''}`}</div>
        )}
        {diag.error && <div className="mt-3 text-xs text-brand-danger">{diag.error}</div>}
        {exportError && <div className="mt-3 text-xs text-brand-danger">{exportError}</div>}
      </Card>

      <Card className="max-w-xl">
        <PageHeader title="Data & session" />
        <div className="flex flex-col sm:flex-row gap-3">
          <Button onClick={exportData} disabled={exporting} variant="secondary">{exporting ? 'Exporting...' : 'Export all local data (CSV)'}</Button>
          <Button onClick={openDataFolder} variant="secondary">Open local data folder</Button>
          <Button onClick={handleSignOut} variant="danger">Sign out</Button>
        </div>
        {profile?.role !== 'admin' && (
          <p className="mt-3 text-xs text-brand-muted">Branch-scoped view: only your branch is included where supported.</p>
        )}
        {msg && <p className="mt-3 text-xs text-brand-success">{msg}</p>}
      </Card>
    </Page>
  )
}

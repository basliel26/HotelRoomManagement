import { useEffect, useRef, useState } from 'react'
import { AlertCircle, CheckCircle2, Database, Download, FolderOpen, LockKeyhole, Moon, Palette, RefreshCw, Sun, UserRound } from 'lucide-react'
import { db } from '../lib/db'
import { supabase, supabaseConfigured } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useBranch } from '../context/BranchContext'
import { downloadCsv, tableToCsv, nowFileStamp } from '../lib/csv'
import { Page, PageHeader, Card, Button, Input, Select, Badge } from '../components/ui'
import { useSyncRefresh } from '../lib/useSyncRefresh'
import { appearanceColors, useTheme } from '../context/ThemeContext'

export function SettingsPage() {
  const { profile, session, signOut } = useAuth()
  const { branchId, setBranchId, branches } = useBranch()
  const { theme, setTheme, primaryColor, setPrimaryColor, secondaryColor, setSecondaryColor } = useTheme()
  const [activeTab, setActiveTab] = useState<'appearance' | 'account' | 'system'>('appearance')
  const [slideDirection, setSlideDirection] = useState<'left' | 'right'>('right')
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])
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
      const b = profile?.role === 'admin' ? (branchId || null) : (profile?.branch_id || null)
      const tables = ['branches', 'profiles', 'room_types', 'rooms', 'rentals', 'breakfast_types', 'meal_services', 'rental_payments', 'id_scan_uploads']
      let csv = `Woliso Hotel Management Export\r\nGenerated: ${new Date().toISOString()}\r\nBranch: ${b || 'all'}\r\n\r\n`
      for (const table of tables) {
        try {
          const rows = await window.hrm.db.listAll(table, b)
          let data = rows as any[]
          if (b && table === 'branches') data = data.filter((r: any) => r.id === b)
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
  useSyncRefresh(refreshDiagnostics)

  const branchName = branches.find(branch => branch.id === profile?.branch_id)?.name
  const tabs = [
    { id: 'appearance' as const, label: 'Appearance', icon: <Palette className="h-4 w-4" /> },
    { id: 'account' as const, label: 'Account', icon: <UserRound className="h-4 w-4" /> },
    { id: 'system' as const, label: 'System', icon: <Database className="h-4 w-4" /> }
  ]
  const activeTabIndex = tabs.findIndex(tab => tab.id === activeTab)
  function selectTab(tabId: typeof activeTab) {
    const nextIndex = tabs.findIndex(tab => tab.id === tabId)
    if (nextIndex === activeTabIndex) return
    setSlideDirection(nextIndex > activeTabIndex ? 'right' : 'left')
    setActiveTab(tabId)
  }
  function handleTabKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex = index
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length
    else if (event.key === 'ArrowLeft') nextIndex = (index + tabs.length - 1) % tabs.length
    else if (event.key === 'Home') nextIndex = 0
    else if (event.key === 'End') nextIndex = tabs.length - 1
    else return
    event.preventDefault()
    const nextTab = tabs[nextIndex]
    selectTab(nextTab.id)
    tabRefs.current[nextIndex]?.focus()
  }
  const statusValue = (ok: boolean, positive = 'Available') => (
    <span className={`inline-flex items-center gap-1.5 font-medium ${ok ? 'text-emerald-700' : 'text-brand-muted'}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${ok ? 'bg-emerald-500' : 'bg-slate-300'}`} />{ok ? positive : 'Not available'}
    </span>
  )

  return (
    <Page>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader title="Settings" description="Appearance, account, connectivity and local data." />
        <Badge variant="default">{profile?.role || 'unknown'} account</Badge>
      </div>

      {(msg || err || exportError) && (
        <div className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${err || exportError ? 'border-red-100 bg-red-50 text-brand-danger' : 'border-emerald-100 bg-emerald-50 text-emerald-800'}`}>
          {err || exportError ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
          <span>{err || exportError || msg}</span>
        </div>
      )}

      <div>
        <div role="tablist" aria-label="Settings sections" className="relative mb-5 flex border-b border-brand-line">
          {tabs.map((tab, index) => (
            <button
              key={tab.id}
              ref={element => { tabRefs.current[index] = element }}
              type="button"
              role="tab"
              id={`settings-tab-${tab.id}`}
              aria-selected={activeTab === tab.id}
              aria-controls="settings-panel"
              tabIndex={activeTab === tab.id ? 0 : -1}
              onClick={() => selectTab(tab.id)}
              onKeyDown={event => handleTabKeyDown(event, index)}
              className={`flex flex-1 items-center justify-center gap-2 whitespace-nowrap px-3 py-3 text-xs font-semibold transition-colors sm:text-sm ${activeTab === tab.id ? 'text-brand-accent' : 'text-brand-muted hover:text-brand-text'}`}
            >
              {tab.icon}{tab.label}
            </button>
          ))}
          <span
            aria-hidden="true"
            className="absolute bottom-0 left-0 h-0.5 bg-brand-accent transition-transform duration-300 ease-out motion-reduce:transition-none"
            style={{ width: `${100 / tabs.length}%`, transform: `translateX(${activeTabIndex * 100}%)` }}
          />
        </div>

        <div
          key={activeTab}
          id="settings-panel"
          role="tabpanel"
          aria-labelledby={`settings-tab-${activeTab}`}
          tabIndex={0}
          className={`settings-panel-enter settings-panel-${slideDirection} outline-none`}
        >
        {activeTab === 'appearance' && <Card>
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-panel2 text-brand-accent"><Palette className="h-5 w-5" /></div>
            <div><h2 className="font-semibold">Appearance</h2><p className="text-xs text-brand-muted">Choose your theme and app accent colors. Preferences are saved on this device.</p></div>
          </div>
          <div className="grid gap-6 lg:grid-cols-3">
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-brand-muted">Theme</h3>
              <div className="grid grid-cols-2 gap-2">
                {([
                  { value: 'light', label: 'Light', icon: <Sun className="h-4 w-4" /> },
                  { value: 'dark', label: 'Dark', icon: <Moon className="h-4 w-4" /> }
                ] as const).map(option => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={theme === option.value}
                    onClick={() => setTheme(option.value)}
                    className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors ${theme === option.value ? 'border-brand-accent bg-brand-panel2 text-brand-accent' : 'border-brand-line text-brand-muted hover:bg-brand-panel2'}`}
                  >
                    {option.icon}{option.label}
                  </button>
                ))}
              </div>
            </div>
            {([
              { label: 'Primary color', value: primaryColor, onChange: setPrimaryColor, description: 'Buttons and main actions' },
              { label: 'Secondary color', value: secondaryColor, onChange: setSecondaryColor, description: 'Selected navigation accent' }
            ] as const).map(group => (
              <div key={group.label}>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-brand-muted">{group.label}</h3>
                <p className="mb-2 mt-1 text-[11px] text-brand-muted">{group.description}</p>
                <div className="flex flex-wrap gap-2">
                  {appearanceColors.map(color => (
                    <button
                      key={color.value}
                      type="button"
                      aria-label={`${group.label}: ${color.label}`}
                      aria-pressed={group.value === color.value}
                      title={color.label}
                      onClick={() => group.onChange(color.value)}
                      className={`flex h-8 w-8 items-center justify-center rounded-full border-2 transition-transform hover:scale-110 ${group.value === color.value ? 'border-brand-text' : 'border-transparent'}`}
                    >
                      <span className="h-5 w-5 rounded-full" style={{ backgroundColor: color.swatch }} />
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-[11px] font-medium text-brand-text">{appearanceColors.find(color => color.value === group.value)?.label}</p>
              </div>
            ))}
          </div>
          <div className="mt-5 flex items-center gap-3 border-t border-brand-line pt-4 text-xs text-brand-muted">
            <span>Preview</span>
            <span className="rounded-md bg-brand-accent px-3 py-1.5 font-semibold text-white">Primary</span>
            <span className="rounded-md bg-brand-secondary/15 px-3 py-1.5 font-semibold text-brand-secondary">Secondary</span>
          </div>
        </Card>}

        {activeTab === 'account' && <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-brand-accent"><UserRound className="h-5 w-5" /></div>
            <div><h2 className="font-semibold">Account</h2><p className="text-xs text-brand-muted">Personal profile details</p></div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg bg-brand-bg p-3"><div className="text-xs text-brand-muted">Email</div><div className="mt-1 break-all text-sm font-medium">{session?.user.email || '-'}</div></div>
            <div className="rounded-lg bg-brand-bg p-3"><div className="text-xs text-brand-muted">Role</div><div className="mt-1 text-sm font-medium capitalize">{profile?.role || '-'}</div></div>
            <div className="rounded-lg bg-brand-bg p-3 sm:col-span-2"><div className="text-xs text-brand-muted">Assigned branch</div><div className="mt-1 text-sm font-medium">{profile?.role === 'admin' ? 'All branches' : branchName || 'No branch assigned'}</div></div>
          </div>
          <form onSubmit={e => { e.preventDefault(); saveProfile() }} className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="grid flex-1 gap-1.5 text-xs font-medium text-brand-muted">Display name<Input value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} required /></label>
            <Button type="submit" variant="primary">Save name</Button>
          </form>
        </Card>

        <Card>
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><LockKeyhole className="h-5 w-5" /></div>
            <div><h2 className="font-semibold">Security</h2><p className="text-xs text-brand-muted">Update your sign-in password</p></div>
          </div>
          <form onSubmit={e => { e.preventDefault(); changePassword() }} className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5 text-xs font-medium text-brand-muted">New password<Input type="password" value={form.new_password} onChange={e => setForm({ ...form, new_password: e.target.value })} minLength={6} required /></label>
            <label className="grid gap-1.5 text-xs font-medium text-brand-muted">Confirm new password<Input type="password" value={form.confirm_password} onChange={e => setForm({ ...form, confirm_password: e.target.value })} minLength={6} required /></label>
            <div className="sm:col-span-2"><Button type="submit" variant="secondary">Change password</Button></div>
          </form>
          <p className="mt-3 text-xs text-brand-muted">Your new password takes effect immediately.</p>
        </Card>
        </div>}

        {activeTab === 'system' && <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700"><Database className="h-5 w-5" /></div>
            <div><h2 className="font-semibold">System & sync</h2><p className="text-xs text-brand-muted">Connection and offline queue status</p></div>
          </div>
          <div className="mb-4 flex flex-wrap gap-2">
            <Button onClick={refreshDiagnostics} disabled={diag.checking} variant="secondary"><RefreshCw className={`mr-2 h-3.5 w-3.5 ${diag.checking ? 'animate-spin' : ''}`} />{diag.checking ? 'Checking' : 'Refresh status'}</Button>
          </div>
          <div className="grid gap-x-5 gap-y-3 text-xs sm:grid-cols-2">
            <div className="flex justify-between gap-3"><span className="text-brand-muted">Supabase</span>{statusValue(supabaseConfigured, 'Connected')}</div>
            <div className="flex justify-between gap-3"><span className="text-brand-muted">ADB</span>{statusValue(diag.adb)}</div>
            <div className="flex justify-between gap-3"><span className="text-brand-muted">Phone companion</span>{statusValue(diag.companion, 'Online')}</div>
            <div className="flex justify-between gap-3"><span className="text-brand-muted">Connected devices</span><span className="text-right font-medium">{diag.devices.length ? diag.devices.join(', ') : 'None'}</span></div>
            <div className="flex justify-between gap-3"><span className="text-brand-muted">Pending changes</span><span className="font-medium">{diag.outboxPending}</span></div>
            <div className="flex justify-between gap-3"><span className="text-brand-muted">Pending ID scans</span><span className="font-medium">{diag.scanPending}</span></div>
            <div className="flex justify-between gap-3 sm:col-span-2"><span className="text-brand-muted">Last successful sync</span><span className="break-all text-right font-medium">{diag.lastSync ? new Date(diag.lastSync).toLocaleString() : 'Not synced yet'}</span></div>
          </div>
          {diag.error && <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{diag.error}</p>}
          <div className="mt-4 border-t border-brand-line pt-3 text-xs text-brand-muted">
            <div>App version {window.hrm.version}</div>
            <div className="mt-1 break-all">{url || 'Supabase URL not configured'}</div>
          </div>
        </Card>

        <Card>
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700"><Download className="h-5 w-5" /></div>
            <div><h2 className="font-semibold">Data & workspace</h2><p className="text-xs text-brand-muted">Export and manage this device's local data</p></div>
          </div>
          {profile?.role === 'admin' && <label className="mb-4 grid max-w-sm gap-1.5 text-xs font-medium text-brand-muted">Default data view<Select value={branchId} onChange={e=>setBranchId(e.target.value)}><option value="">All branches</option>{branches.map(branch=><option key={branch.id} value={branch.id}>{branch.name}</option>)}</Select></label>}
          <p className="mb-4 text-xs leading-5 text-brand-muted">{profile?.role === 'admin' && branchId ? `Exports will include ${branches.find(branch=>branch.id===branchId)?.name || 'the selected branch'}.` : profile?.role === 'admin' ? 'Exports will include all branches.' : 'Exports are restricted to your assigned branch.'}</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={exportData} disabled={exporting} variant="secondary"><Download className="mr-2 h-3.5 w-3.5" />{exporting ? 'Preparing export' : 'Export data (CSV)'}</Button>
            <Button onClick={openDataFolder} variant="secondary"><FolderOpen className="mr-2 h-3.5 w-3.5" />Open data folder</Button>
            <Button onClick={handleSignOut} variant="danger">Sign out</Button>
          </div>
        </Card>
        </div>}
        </div>
      </div>
    </Page>
  )
}

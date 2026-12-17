import { useEffect, useState } from 'react'
import type { SyncOutboxItem } from '@hrm/domain'
import { Database, Download, FolderOpen, LockKeyhole, Palette, RefreshCw, UserRound } from 'lucide-react'
import { db } from '../lib/db'
import { supabase, supabaseConfigured } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useBranch } from '../context/BranchContext'
import { downloadCsv, tableToCsv, nowFileStamp } from '../lib/csv'
import { AppearanceSettingsPanel } from '../components/AppearanceSettingsPanel'
import { Page, PageHeader, Card, Button, Input, Select, Badge, SlidingTabs } from '../components/ui'
import { useSyncRefresh } from '../lib/useSyncRefresh'
import { toast } from 'sonner'
import { userFacingError } from '../lib/userFacingError'
import { LocalizedContent, useLocale } from '../context/LocaleContext'

export function SettingsPage({ onRequestSignOut }: { onRequestSignOut: () => void }) {
  const { t, language } = useLocale()
  const { profile, session } = useAuth()
  const { branchId, setBranchId, branches } = useBranch()
  const [activeTab, setActiveTab] = useState<'appearance' | 'account' | 'system'>('appearance')
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
  const [diag, setDiag] = useState({
    adb: false,
    devices: [] as string[],
    companion: false,
    version: '',
    outboxPending: 0,
    failedOutbox: [] as SyncOutboxItem[],
    scanPending: 0,
    lastSync: '',
    error: '',
    checking: false
  })
  const [exporting, setExporting] = useState(false)
  const [form, setForm] = useState({ full_name: profile?.full_name || '', new_password: '', confirm_password: '' })

  async function refreshDiagnostics() {
    setDiag(prev => ({ ...prev, checking: true }))
    try {
      const [status, outbox, failed, scans, lastSync] = await Promise.all([
        window.hrm.idCapture.status(),
        window.hrm.sync.getOutbox(200),
        window.hrm.sync.getFailed(200),
        window.hrm.idScan.pending(50),
        window.hrm.meta.get('last_sync_at')
      ])
      setDiag({
        adb: Boolean(status.adb),
        devices: Array.isArray(status.devices) ? status.devices : [],
        companion: Boolean(status.companion),
        version: status.version || '',
        outboxPending: Array.isArray(outbox) ? outbox.length : 0,
        failedOutbox: Array.isArray(failed) ? failed : [],
        scanPending: Array.isArray(scans) ? scans.length : 0,
        lastSync: lastSync || '',
        error: status.error
          ? userFacingError(status.error, 'Phone camera status is unavailable. Check the device connection and try again.', 'Check phone camera status')
          : '',
        checking: false
      })
    } catch (e) {
      setDiag(prev => ({
        ...prev,
        checking: false,
        error: userFacingError(e, 'Could not load system status. Try refreshing in a moment.', 'Load system status')
      }))
    }
  }

  async function retryOutbox(ids: number[] = []) {
    try {
      await window.hrm.sync.retry(ids)
      toast.success(t(ids.length ? 'Queued change will be retried on the next sync.' : 'Queued changes will be retried on the next sync.'))
      window.dispatchEvent(new Event('hrm:sync-request'))
      await refreshDiagnostics()
    } catch (e) {
      toast.error(userFacingError(e, 'Could not retry queued changes. Try again in a moment.', 'Retry queued changes'))
    }
  }

  async function saveProfile() {
    if (!profile) return toast.error(t('Your account details are not available. Sign out and sign in again.'))
    if (!supabase) return toast.error(t('Online account services are unavailable. Contact an administrator.'))
    const name = form.full_name.trim()
    if (!name) return toast.error(t('Full name is required.'))
    try {
      const { error } = await supabase.auth.updateUser({ data: { full_name: name } })
      if (error) throw error
      await db.upsert('profiles', { ...profile, full_name: name, updated_at: new Date().toISOString() })
      toast.success(t('Profile name saved.'))
      await refreshDiagnostics()
    } catch (e) {
      toast.error(userFacingError(e, 'Could not save your profile name. Check your connection and try again.', 'Save profile name'))
    }
  }

  async function changePassword() {
    if (!supabase) return toast.error(t('Online account services are unavailable. Contact an administrator.'))
    if (form.new_password.length < 6) return toast.error(t('Password must be at least 6 characters.'))
    if (form.new_password !== form.confirm_password) return toast.error(t('Passwords do not match.'))
    try {
      const { error } = await supabase.auth.updateUser({ password: form.new_password })
      if (error) throw error
      setForm({ ...form, new_password: '', confirm_password: '' })
      toast.success(t('Password changed. Use the new password at next sign-in.'))
    } catch (e) {
      toast.error(userFacingError(e, 'Could not change your password. Check your connection and try again.', 'Change password'))
    }
  }

  async function exportData() {
    setExporting(true)
    try {
      const b = profile?.role === 'admin' ? (branchId || null) : (profile?.branch_id || null)
      const tables = ['branches', 'profiles', 'room_types', 'rooms', 'rentals', 'breakfast_types', 'meal_services', 'rental_payments', 'id_scan_uploads'] as const
      let csv = `Woliso Hotel Management Export\r\nGenerated: ${new Date().toISOString()}\r\nBranch: ${b || 'all'}\r\n\r\n`
      for (const table of tables) {
        try {
          const rows = await window.hrm.db.listAll(table, b)
          let data = rows
          if (b && table === 'branches') data = data.filter(r => r.id === b)
          if (b && table === 'id_scan_uploads') data = data.filter(r => 'branch_id' in r && r.branch_id === b)
          const columns = data.length ? Object.keys(data[0]) : []
          csv += tableToCsv(table.toUpperCase(), columns, data)
        } catch (e) {
          csv += `${table.toUpperCase()}\r\nCould not export this section.\r\n\r\n`
          userFacingError(e, 'Could not export one section of the data.', `Export ${table}`)
        }
      }
      downloadCsv(`hrm-export-${nowFileStamp()}.csv`, csv)
      toast.success(t('Export downloaded.'))
    } catch (e) {
      toast.error(userFacingError(e, 'Could not create the data export. Try again in a moment.', 'Export data'))
    } finally {
      setExporting(false)
    }
  }

  async function openDataFolder() {
    try {
      await window.hrm.settings.openDataFolder()
      toast.success(t('Local data folder opened.'))
    } catch (e) {
      toast.error(userFacingError(e, 'Could not open the local data folder. Try again or contact your administrator.', 'Open data folder'))
    }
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
    { id: 'appearance' as const, label: t('Appearance'), icon: <Palette className="h-4 w-4" /> },
    { id: 'account' as const, label: t('Account'), icon: <UserRound className="h-4 w-4" /> },
    { id: 'system' as const, label: t('System'), icon: <Database className="h-4 w-4" /> }
  ]
  function selectTab(tabId: typeof activeTab) {
    setActiveTab(tabId)
  }
  const statusValue = (ok: boolean, positive = 'Available') => (
    <span className={`inline-flex items-center gap-1.5 font-medium ${ok ? 'text-emerald-700' : 'text-brand-muted'}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${ok ? 'bg-emerald-500' : 'bg-slate-300'}`} />{ok ? t(positive) : t('Not available')}
    </span>
  )

  return (
    <LocalizedContent><Page>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader title={t('Settings')} description={t('Appearance, account, connectivity and local data.')} className="sm:hidden" />
        <Badge variant="default">{t(profile?.role === 'admin' ? 'Administrator' : 'Receptionist')} {t('account')}</Badge>
      </div>

      <SlidingTabs tabs={tabs} activeTab={activeTab} onChange={selectTab} ariaLabel="Settings sections" idPrefix="settings">
        {activeTab === 'appearance' && <AppearanceSettingsPanel />}

        {activeTab === 'account' && <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-brand-accent"><UserRound className="h-5 w-5" /></div>
            <div><h2 className="font-semibold">{t('Account')}</h2><p className="text-xs text-brand-muted">{t('Personal profile details')}</p></div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg bg-brand-bg p-3"><div className="text-xs text-brand-muted">{t('Email')}</div><div className="mt-1 break-all text-sm font-medium">{session?.user.email || '-'}</div></div>
            <div className="rounded-lg bg-brand-bg p-3"><div className="text-xs text-brand-muted">{t('Role')}</div><div className="mt-1 text-sm font-medium capitalize">{t(profile?.role === 'admin' ? 'Administrator' : 'Receptionist')}</div></div>
            <div className="rounded-lg bg-brand-bg p-3 sm:col-span-2"><div className="text-xs text-brand-muted">{t('Assigned branch')}</div><div className="mt-1 text-sm font-medium">{profile?.role === 'admin' ? t('All branches') : branchName || t('No branch assigned')}</div></div>
          </div>
          <form onSubmit={e => { e.preventDefault(); saveProfile() }} className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="grid flex-1 gap-1.5 text-xs font-medium text-brand-muted">{t('Display name')}<Input value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} required /></label>
            <Button type="submit" variant="primary">{t('Save name')}</Button>
          </form>
        </Card>

        <Card>
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><LockKeyhole className="h-5 w-5" /></div>
            <div><h2 className="font-semibold">{t('Security')}</h2><p className="text-xs text-brand-muted">{t('Update your sign-in password')}</p></div>
          </div>
          <form onSubmit={e => { e.preventDefault(); changePassword() }} className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5 text-xs font-medium text-brand-muted">{t('New password')}<Input type="password" value={form.new_password} onChange={e => setForm({ ...form, new_password: e.target.value })} minLength={6} required /></label>
            <label className="grid gap-1.5 text-xs font-medium text-brand-muted">{t('Confirm new password')}<Input type="password" value={form.confirm_password} onChange={e => setForm({ ...form, confirm_password: e.target.value })} minLength={6} required /></label>
            <div className="sm:col-span-2"><Button type="submit" variant="secondary">{t('Change password')}</Button></div>
          </form>
          <p className="mt-3 text-xs text-brand-muted">{t('Your new password takes effect immediately.')}</p>
        </Card>
        </div>}

        {activeTab === 'system' && <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700"><Database className="h-5 w-5" /></div>
            <div><h2 className="font-semibold">{t('System & sync')}</h2><p className="text-xs text-brand-muted">{t('Connection and offline queue status')}</p></div>
          </div>
          <div className="mb-4 flex flex-wrap gap-2">
            <Button onClick={refreshDiagnostics} disabled={diag.checking} variant="secondary"><RefreshCw className={`mr-2 h-3.5 w-3.5 ${diag.checking ? 'animate-spin' : ''}`} />{t(diag.checking ? 'Checking' : 'Refresh status')}</Button>
          </div>
          <div className="grid gap-x-5 gap-y-3 text-xs sm:grid-cols-2">
            <div className="flex justify-between gap-3"><span className="text-brand-muted">{t('Supabase')}</span>{statusValue(supabaseConfigured, 'Connected')}</div>
            <div className="flex justify-between gap-3"><span className="text-brand-muted">{t('ADB')}</span>{statusValue(diag.adb)}</div>
            <div className="flex justify-between gap-3"><span className="text-brand-muted">{t('Phone companion')}</span>{statusValue(diag.companion, 'Online')}</div>
            <div className="flex justify-between gap-3"><span className="text-brand-muted">{t('Connected devices')}</span><span className="text-right font-medium">{diag.devices.length ? diag.devices.join(', ') : t('None')}</span></div>
            <div className="flex justify-between gap-3"><span className="text-brand-muted">{t('Pending changes')}</span><span className="font-medium">{diag.outboxPending}</span></div>
            <div className="flex justify-between gap-3"><span className="text-brand-muted">{t('Persistent failures')}</span><span className="font-medium">{diag.failedOutbox.length}</span></div>
            <div className="flex justify-between gap-3"><span className="text-brand-muted">{t('Pending ID scans')}</span><span className="font-medium">{diag.scanPending}</span></div>
            <div className="flex justify-between gap-3 sm:col-span-2"><span className="text-brand-muted">{t('Last successful sync')}</span><span className="break-all text-right font-medium">{diag.lastSync ? new Date(diag.lastSync).toLocaleString(language === 'am' ? 'am-ET' : language === 'om' ? 'om-ET' : 'en-US') : t('Not synced yet')}</span></div>
          </div>
          {diag.failedOutbox.length > 0 && (
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-amber-900">{t('Changes needing attention')}</h3>
                <Button variant="secondary" size="sm" onClick={() => { void retryOutbox() }}>{t('Retry all')}</Button>
              </div>
              <p className="mt-1 text-xs leading-5 text-amber-800">{t('These changes stay on this device. We retry them with longer gaps, and nothing is discarded.')}</p>
              <ul className="mt-3 divide-y divide-amber-200">
                {diag.failedOutbox.map(item => (
                  <li key={item.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-xs">
                    <span className="min-w-0 flex-1 break-all font-medium text-amber-900">{t('{table} · {record}', { table: item.table_name, record: item.record_id })}</span>
                    <span className="text-amber-800">{t('{count} failed attempts', { count: item.retry_count })}</span>
                    <span className="text-amber-800">{item.next_attempt_at ? t('Next try {time}', { time: new Date(item.next_attempt_at).toLocaleString(language === 'am' ? 'am-ET' : language === 'om' ? 'om-ET' : 'en-US') }) : t('Ready to retry')}</span>
                    <Button variant="secondary" size="sm" onClick={() => { void retryOutbox([item.id]) }}>{t('Retry now')}</Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {diag.error && <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{diag.error}</p>}
          <div className="mt-4 border-t border-brand-line pt-3 text-xs text-brand-muted">
            <div>{t('App version')} {window.hrm.version}</div>
            <div className="mt-1 break-all">{url || t('Supabase URL not configured')}</div>
          </div>
        </Card>

        <Card>
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700"><Download className="h-5 w-5" /></div>
            <div><h2 className="font-semibold">{t('Data & workspace')}</h2><p className="text-xs text-brand-muted">{t('Export and manage this device’s local data')}</p></div>
          </div>
          {profile?.role === 'admin' && <label className="mb-4 grid max-w-sm gap-1.5 text-xs font-medium text-brand-muted">{t('Default data view')}<Select value={branchId} onChange={e=>setBranchId(e.target.value)}><option value="">{t('All branches')}</option>{branches.map(branch=><option key={branch.id} value={branch.id}>{branch.name}</option>)}</Select></label>}
          <p className="mb-4 text-xs leading-5 text-brand-muted">{profile?.role === 'admin' && branchId ? t('Exports will include {branch}.', { branch: branches.find(branch=>branch.id===branchId)?.name || t('the selected branch') }) : profile?.role === 'admin' ? t('Exports will include all branches.') : t('Exports are restricted to your assigned branch.')}</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={exportData} disabled={exporting} variant="secondary"><Download className="mr-2 h-3.5 w-3.5" />{t(exporting ? 'Preparing export' : 'Export data (CSV)')}</Button>
            <Button onClick={openDataFolder} variant="secondary"><FolderOpen className="mr-2 h-3.5 w-3.5" />{t('Open data folder')}</Button>
            <Button onClick={onRequestSignOut} variant="danger">{t('Sign out')}</Button>
          </div>
        </Card>
        </div>}
      </SlidingTabs>
    </Page></LocalizedContent>
  )
}

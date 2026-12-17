import { useEffect, useMemo, useState } from 'react'
import { Pencil, Plus, Search, Trash2, UserPlus } from 'lucide-react'
import { db, syncApi } from '../lib/db'
import { useSyncRefresh } from '../lib/useSyncRefresh'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { Page, PageHeader, Card, Button, Input, Select, Badge, Modal, ConfirmDialog, OverflowMenu, Pagination } from '../components/ui'
import { toast } from 'sonner'
import { usePagination } from '../lib/usePagination'
import { userFacingError } from '../lib/userFacingError'
import { LocalizedContent, useLocale } from '../context/LocaleContext'

type Profile = { id:string; username:string; full_name:string; role:'admin'|'receptionist'; branch_id:string|null; deleted_at?:string|null }
type Branch = { id:string; name:string }
type UserForm = { email:string; username:string; full_name:string; role:'admin'|'receptionist'; branch_id:string; password:string }
const emptyForm: UserForm = { email:'', username:'', full_name:'', role:'receptionist', branch_id:'', password:'' }

export function UsersPage() {
  const { profile } = useAuth()
  const { t } = useLocale()
  const [users, setUsers] = useState<Profile[]>([])
  const [branches, setBranches] = useState<Branch[]>([])
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Profile | null>(null)
  const [form, setForm] = useState<UserForm>({ ...emptyForm })

  async function load() {
    setUsers(await db.list('profiles'))
    setBranches(await db.list('branches'))
  }
  useEffect(()=>{ load() }, [profile?.id])
  useSyncRefresh(load)
  const filteredUsers = useMemo(() => users.filter(user =>
    `${user.full_name} ${user.username} ${user.role}`.toLowerCase().includes(search.toLowerCase())
  ), [users, search])
  const pagination = usePagination(filteredUsers, search)

  if (profile?.role !== 'admin') return <div className="page px-4 sm:px-6 lg:px-8 space-y-6"><Card>{t('Admin only.')}</Card></div>

  async function submitUser(e:React.FormEvent) {
    e.preventDefault(); setMsg('')
    if (editingId) return updateUser()
    if (!supabase) return toast.error(t('Online account services are unavailable. Contact an administrator.'))
    if (form.password.length < 6) return toast.error(t('Password must be at least 6 characters.'))
    if (form.role === 'receptionist' && !form.branch_id) return toast.error(t('Receptionists need a branch.'))
    setBusy(true)
    let data: { email?: string } | null
    try {
      const result = await supabase.functions.invoke('create-user', {
        body: {
          email: form.email.trim(),
          username: form.username.trim(),
          full_name: form.full_name.trim(),
          role: form.role,
          branch_id: form.role === 'receptionist' ? form.branch_id : null,
          password: form.password
        }
      })
      if (result.error) {
        toast.error(userFacingError(result.error, 'Could not create the staff account. Check the details and try again.', 'Create staff account'))
        return
      }
      data = result.data
    } catch (error) {
      toast.error(userFacingError(error, 'Could not create the staff account. Check your connection and try again.', 'Create staff account'))
      return
    } finally {
      setBusy(false)
    }
    const email = data?.email || form.email
    const pwd = form.password
    setForm({ ...emptyForm })
    setOpen(false)
    setMsg(t('User created. Give credentials: {email} / {password} (then sync to download profile).', { email, password: pwd }))
    toast.success(t('Staff account created. Credentials are shown on the page.'))
    try {
      await load()
    } catch (error) {
      toast.warning(t(userFacingError(error, 'The account was created, but the staff list could not refresh. Try refreshing the page.', 'Refresh staff list')))
    }
  }

  function startCreate() {
    setEditingId(null)
    setForm({ ...emptyForm })
    setMsg('')
    setOpen(true)
  }

  function startEdit(user:Profile) {
    setEditingId(user.id)
    setForm({ ...emptyForm, username:user.username, full_name:user.full_name, role:user.role, branch_id:user.branch_id || '' })
    setMsg('')
    setOpen(true)
  }

  async function updateUser() {
    const user = users.find(item => item.id === editingId)
    if (!user) return toast.error(t('This staff account is no longer available. Refresh the list and try again.'))
    const username = form.username.trim().toLowerCase()
    if (!username) return toast.error(t('Username is required.'))
    if (users.some(item => item.id !== user.id && item.username.trim().toLowerCase() === username)) return toast.error(t('That username is already in use.'))
    if (form.role === 'receptionist' && !form.branch_id) return toast.error(t('Receptionists need a branch.'))
    if (form.role === 'receptionist' && !branches.some(branch => branch.id === form.branch_id)) return toast.error(t('Select a valid branch.'))
    setBusy(true)
    try {
      await db.upsert('profiles', {
        ...user,
        username,
        full_name:form.full_name.trim(),
        role:form.role,
        branch_id:form.role === 'receptionist' ? form.branch_id : null,
        updated_at:new Date().toISOString()
      })
      setEditingId(null)
      setOpen(false)
      await load()
      toast.success(t('User updated (queued for sync).'))
    } catch (error) {
      toast.error(userFacingError(error, 'Could not update this staff account. Check the details and try again.', 'Update staff account'))
    } finally {
      setBusy(false)
    }
  }

  async function deleteUser(user:Profile) {
    if (!supabase) throw new Error('Online account services are unavailable.')
    const { data, error } = await supabase.functions.invoke('delete-user', { body: { user_id:user.id } })
    if (error) {
      throw error
    }
    const deletedAt = data?.deleted_at || new Date().toISOString()
    await syncApi.applyRemote('profiles', { ...user, deleted_at:deletedAt, updated_at:deletedAt })
    await load()
    toast.success(t('Staff account removed. Sign-in is blocked and existing records are retained.'))
  }

  return (
    <LocalizedContent><Page>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader title="Users" description="Manage staff accounts and branch access." className="sm:hidden" />
        <Button onClick={startCreate} variant="primary"><Plus className="mr-2 h-4 w-4" />{t('Add staff member')}</Button>
      </div>
      {msg && <div className="card">{msg}</div>}
      <Card className="p-0 overflow-visible">
        <div className="flex items-center border-b border-brand-line px-5 py-4">
          <div className="relative w-full max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
            <Input value={search} onChange={event=>setSearch(event.target.value)} placeholder={t('Search staff')} aria-label={t('Search staff')} className="pl-10" />
          </div>
          <span className="ml-auto text-xs font-medium text-brand-muted">{t('{count} users', { count: users.length })}</span>
        </div>
        <div className="divide-y divide-brand-line">
          {pagination.pageItems.map(u => (
            <div key={u.id} className="flex items-center gap-4 px-5 py-5 hover:bg-brand-bg/60">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-brand-accent"><UserPlus className="h-5 w-5" /></div>
              <div className="min-w-0 flex-1"><div className="font-semibold text-brand-text">{u.full_name || u.username}</div><div className="mt-1 text-sm text-brand-muted">{u.username} • {branches.find(b=>b.id===u.branch_id)?.name || (u.role==='admin' ? t('All branches') : t('No branch'))}</div></div>
              <Badge variant="default">{t(u.role)}</Badge>
              <Button size="sm" variant="secondary" onClick={()=>startEdit(u)}><Pencil className="mr-1.5 h-3.5 w-3.5" />{t('Edit')}</Button>
              {u.id !== profile?.id && (
                <OverflowMenu
                  label={t('More actions for {name}', { name: u.full_name || u.username })}
                  actions={[
                    { label:t('Remove staff account'), icon:<Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />, onSelect:()=>setDeleteTarget(u), destructive:true }
                  ]}
                />
              )}
            </div>
          ))}
          {!filteredUsers.length && <div className="px-5 py-14 text-center text-sm text-brand-muted">{t('No users match your search.')}</div>}
        </div>
        <Pagination
          page={pagination.page}
          pageSize={pagination.pageSize}
          total={pagination.total}
          onPageChange={pagination.setPage}
          onPageSizeChange={pagination.setPageSize}
        />
      </Card>

      <Modal open={open} onClose={()=>{ if (!busy) { setOpen(false); setEditingId(null) } }} title={editingId ? 'Edit staff member' : 'Add staff member'} description={editingId ? 'Update staff profile details and branch access.' : 'Create a sign-in account and assign its hotel role.'} size="lg">
          <form onSubmit={submitUser} className="grid gap-4">
            {!editingId && <Input placeholder={t('Email')} aria-label={t('Email')} type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} required />}
            <Input placeholder={t('Username')} aria-label={t('Username')} value={form.username} onChange={e=>setForm({...form,username:e.target.value})} required />
            <Input placeholder={t('Full name')} aria-label={t('Full name')} value={form.full_name} onChange={e=>setForm({...form,full_name:e.target.value})} />
            {!editingId && <Input placeholder={t('Password (min 6 chars)')} aria-label={t('Password (min 6 chars)')} type="text" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} required minLength={6} />}
            <Select aria-label={t('Role')} value={form.role} onChange={e=>setForm({...form,role:e.target.value as UserForm['role']})}>
              <option value="receptionist">{t('Receptionist')}</option>
              <option value="admin">{t('Admin')}</option>
            </Select>
            {form.role === 'receptionist' && (
              <Select aria-label={t('Assigned branch')} value={form.branch_id} onChange={e=>setForm({...form,branch_id:e.target.value})} required>
                <option value="">{t('Select branch')}</option>
                {branches.map(b =><option key={b.id} value={b.id}>{b.name}</option>)}
              </Select>
            )}
            <div className="flex justify-end gap-3 border-t border-brand-line pt-5">
              <Button type="button" variant="secondary" onClick={()=>{ if (!busy) { setOpen(false); setEditingId(null) } }}>{t('Cancel')}</Button>
              <Button disabled={busy} variant="primary">{t(busy ? (editingId ? 'Saving...' : 'Creating...') : (editingId ? 'Save changes' : 'Create user'))}</Button>
            </div>
          </form>
      </Modal>
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={()=>setDeleteTarget(null)}
        onConfirm={()=>deleteTarget ? deleteUser(deleteTarget) : Promise.resolve()}
        title="Remove staff account?"
        description={deleteTarget ? t('{name} will no longer be able to sign in. Existing reservations and records will be retained. This cannot be undone from the app.', { name: deleteTarget.full_name || deleteTarget.username }) : ''}
        confirmLabel={t('Remove account')}
        confirmingLabel={t('Removing...')}
      />
    </Page></LocalizedContent>
  )
}

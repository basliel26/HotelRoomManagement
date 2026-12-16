import { useEffect, useState } from 'react'
import { Plus, Search, Trash2, UserPlus } from 'lucide-react'
import { db, syncApi } from '../lib/db'
import { useSyncRefresh } from '../lib/useSyncRefresh'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { Page, PageHeader, Card, Button, Input, Select, Badge, Modal, ConfirmDialog } from '../components/ui'

type Profile = { id:string; username:string; full_name:string; role:'admin'|'receptionist'; branch_id:string|null; deleted_at?:string|null }
type Branch = { id:string; name:string }
type UserForm = { email:string; username:string; full_name:string; role:'admin'|'receptionist'; branch_id:string; password:string }
const emptyForm: UserForm = { email:'', username:'', full_name:'', role:'receptionist', branch_id:'', password:'' }

export function UsersPage() {
  const { profile } = useAuth()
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
    setUsers(await db.list('profiles') as any[])
    setBranches(await db.list('branches') as any[])
  }
  useEffect(()=>{ load() }, [profile?.id])
  useSyncRefresh(load)

  if (profile?.role !== 'admin') return <div className="page px-4 sm:px-6 lg:px-8 space-y-6"><Card>Admin only.</Card></div>

  async function submitUser(e:React.FormEvent) {
    e.preventDefault(); setMsg('')
    if (editingId) return updateUser()
    if (!supabase) return setMsg('Supabase not configured.')
    if (form.password.length < 6) return setMsg('Password must be at least 6 characters.')
    if (form.role === 'receptionist' && !form.branch_id) return setMsg('Receptionists need a branch.')
    setBusy(true)
    const { data, error } = await supabase.functions.invoke('create-user', {
      body: {
        email: form.email.trim(),
        username: form.username.trim(),
        full_name: form.full_name.trim(),
        role: form.role,
        branch_id: form.role === 'receptionist' ? form.branch_id : null,
        password: form.password
      }
    })
    setBusy(false)
    if (error) {
      let detail = error.message
      try {
        const context: any = (error as any).context
        if (context?.json) detail = (await context.json()).error || detail
      } catch {}
      return setMsg('Create failed: ' + detail)
    }
    const email = data?.email || form.email
    const pwd = form.password
    setForm({ ...emptyForm })
    setOpen(false)
    await load()
    setMsg(`User created. Give credentials: ${email} / ${pwd} (then sync to download profile).`)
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
    if (!user) return setMsg('User no longer exists. Refresh the list and try again.')
    const username = form.username.trim().toLowerCase()
    if (!username) return setMsg('Username is required.')
    if (users.some(item => item.id !== user.id && item.username.trim().toLowerCase() === username)) return setMsg('That username is already in use.')
    if (form.role === 'receptionist' && !form.branch_id) return setMsg('Receptionists need a branch.')
    if (form.role === 'receptionist' && !branches.some(branch => branch.id === form.branch_id)) return setMsg('Select a valid branch.')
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
      setMsg('User updated (queued for sync).')
    } catch (error:any) {
      setMsg('Update failed: ' + (error?.message || String(error)))
    } finally {
      setBusy(false)
    }
  }

  async function deleteUser(user:Profile) {
    if (!supabase) throw new Error('Supabase is not configured.')
    const { data, error } = await supabase.functions.invoke('delete-user', { body: { user_id:user.id } })
    if (error) {
      let detail = error.message
      try {
        const context: any = (error as any).context
        if (context?.json) detail = (await context.json()).error || detail
      } catch {}
      throw new Error('Account removal failed: ' + detail)
    }
    const deletedAt = data?.deleted_at || new Date().toISOString()
    await syncApi.applyRemote('profiles', { ...user, deleted_at:deletedAt, updated_at:deletedAt })
    await load()
    setMsg('Staff account removed. Sign-in is blocked and existing records are retained.')
  }

  return (
    <Page>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader title="Users" description="Manage staff accounts and branch access." />
        <Button onClick={startCreate} variant="primary"><Plus className="mr-2 h-4 w-4" />Add staff member</Button>
      </div>
      {msg && <div className="card">{msg}</div>}
      <Card className="p-0 overflow-hidden">
        <div className="flex items-center border-b border-brand-line px-5 py-4">
          <div className="relative w-full max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
            <Input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search staff" className="pl-10" />
          </div>
          <span className="ml-auto text-xs font-medium text-brand-muted">{users.length} users</span>
        </div>
        <div className="divide-y divide-brand-line">
          {users.filter(u => `${u.full_name} ${u.username} ${u.role}`.toLowerCase().includes(search.toLowerCase())).map(u => (
            <div key={u.id} className="flex items-center gap-4 px-5 py-5 hover:bg-brand-bg/60">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-brand-accent"><UserPlus className="h-5 w-5" /></div>
              <div className="min-w-0 flex-1"><div className="font-semibold text-brand-text">{u.full_name || u.username}</div><div className="mt-1 text-sm text-brand-muted">{u.username} • {branches.find(b=>b.id===u.branch_id)?.name || (u.role==='admin' ? 'All branches' : 'No branch')}</div></div>
              <Badge variant="default">{u.role}</Badge>
              <Button size="sm" variant="secondary" onClick={()=>startEdit(u)}>Edit</Button>
              {u.id !== profile?.id && <Button size="sm" variant="danger" onClick={()=>setDeleteTarget(u)} aria-label={`Remove ${u.full_name || u.username}`}><Trash2 className="mr-1 h-3.5 w-3.5" />Remove</Button>}
            </div>
          ))}
          {!users.filter(u => `${u.full_name} ${u.username} ${u.role}`.toLowerCase().includes(search.toLowerCase())).length && <div className="px-5 py-14 text-center text-sm text-brand-muted">No users match your search.</div>}
        </div>
      </Card>

      <Modal open={open} onClose={()=>{ if (!busy) { setOpen(false); setEditingId(null) } }} title={editingId ? 'Edit staff member' : 'Add staff member'} description={editingId ? 'Update staff profile details and branch access.' : 'Create a sign-in account and assign its hotel role.'} size="lg">
          <form onSubmit={submitUser} className="grid gap-4">
            {!editingId && <Input placeholder="Email" type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} required />}
            <Input placeholder="Username" value={form.username} onChange={e=>setForm({...form,username:e.target.value})} required />
            <Input placeholder="Full name" value={form.full_name} onChange={e=>setForm({...form,full_name:e.target.value})} />
            {!editingId && <Input placeholder="Password (min 6 chars)" type="text" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} required minLength={6} />}
            <Select value={form.role} onChange={e=>setForm({...form,role:e.target.value as UserForm['role']})}>
              <option value="receptionist">Receptionist</option>
              <option value="admin">Admin</option>
            </Select>
            {form.role === 'receptionist' && (
              <Select value={form.branch_id} onChange={e=>setForm({...form,branch_id:e.target.value})} required>
                <option value="">Select branch</option>
                {branches.map(b =><option key={b.id} value={b.id}>{b.name}</option>)}
              </Select>
            )}
            <div className="flex justify-end gap-3 border-t border-brand-line pt-5">
              <Button type="button" variant="secondary" onClick={()=>{ if (!busy) { setOpen(false); setEditingId(null) } }}>Cancel</Button>
              <Button disabled={busy} variant="primary">{busy ? (editingId ? 'Saving...' : 'Creating...') : (editingId ? 'Save changes' : 'Create user')}</Button>
            </div>
          </form>
      </Modal>
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={()=>setDeleteTarget(null)}
        onConfirm={()=>deleteTarget ? deleteUser(deleteTarget) : Promise.resolve()}
        title="Remove staff account?"
        description={deleteTarget ? `${deleteTarget.full_name || deleteTarget.username} will no longer be able to sign in. Existing reservations and records will be retained. This cannot be undone from the app.` : ''}
        confirmLabel="Remove account"
        confirmingLabel="Removing..."
      />
    </Page>
  )
}

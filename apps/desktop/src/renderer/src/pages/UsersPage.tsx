import { useEffect, useState } from 'react'
import { Plus, Search, UserPlus } from 'lucide-react'
import { db } from '../lib/db'
import { useSyncRefresh } from '../lib/useSyncRefresh'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { Page, PageHeader, Card, Button, Input, Select, Badge, Modal } from '../components/ui'

type Profile = { id:string; username:string; full_name:string; role:'admin'|'receptionist'; branch_id:string|null }
type Branch = { id:string; name:string }

export function UsersPage() {
  const { profile } = useAuth()
  const [users, setUsers] = useState<Profile[]>([])
  const [branches, setBranches] = useState<Branch[]>([])
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [form, setForm] = useState({ email:'', username:'', full_name:'', role:'receptionist', branch_id:'', password:'' })

  async function load() {
    setUsers(await db.list('profiles') as any[])
    setBranches(await db.list('branches') as any[])
  }
  useEffect(()=>{ load() }, [profile?.id])
  useSyncRefresh(load)

  if (profile?.role !== 'admin') return <div className="page px-4 sm:px-6 lg:px-8 space-y-6"><Card>Admin only.</Card></div>

  async function createUser(e:React.FormEvent) {
    e.preventDefault(); setMsg('')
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
    setForm({ email:'', username:'', full_name:'', role:'receptionist', branch_id:'', password:'' })
    setOpen(false)
    await load()
    setMsg(`User created. Give credentials: ${email} / ${pwd} (then sync to download profile).`)
  }
  async function edit(u:Profile) {
    const role = (prompt('Role (admin/receptionist)', u.role) || u.role).trim() as 'admin'|'receptionist'
    if (role !== 'admin' && role !== 'receptionist') return setMsg('Invalid role.')
    const branch_id = role === 'receptionist' ? (prompt('Branch ID (required for receptionist)', u.branch_id || (branches[0]?.id || '')) || '').trim() : null
    if (role === 'receptionist' && !branch_id) return setMsg('Receptionists need a branch.')
    await db.upsert('profiles', { ...u, role, branch_id })
    await load(); setMsg('Profile updated (queued for sync).')
  }

  return (
    <Page>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader title="Users" description="Manage staff accounts and branch access." />
        <Button onClick={()=>setOpen(true)} variant="primary"><Plus className="mr-2 h-4 w-4" />Add staff member</Button>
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
              <Button size="sm" variant="secondary" onClick={()=>edit(u)}>Edit</Button>
            </div>
          ))}
          {!users.filter(u => `${u.full_name} ${u.username} ${u.role}`.toLowerCase().includes(search.toLowerCase())).length && <div className="px-5 py-14 text-center text-sm text-brand-muted">No users match your search.</div>}
        </div>
      </Card>

      <Modal open={open} onClose={()=>setOpen(false)} title="Add staff member" description="Create a sign-in account and assign its hotel role." size="lg">
          <form onSubmit={createUser} className="grid gap-4">
            <Input placeholder="Email" type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} required />
            <Input placeholder="Username" value={form.username} onChange={e=>setForm({...form,username:e.target.value})} required />
            <Input placeholder="Full name" value={form.full_name} onChange={e=>setForm({...form,full_name:e.target.value})} />
            <Input placeholder="Password (min 6 chars)" type="text" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} required minLength={6} />
            <Select value={form.role} onChange={e=>setForm({...form,role:e.target.value})}>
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
              <Button type="button" variant="secondary" onClick={()=>setOpen(false)}>Cancel</Button>
              <Button disabled={busy} variant="primary">{busy ? 'Creating...' : 'Create user'}</Button>
            </div>
          </form>
      </Modal>
    </Page>
  )
}

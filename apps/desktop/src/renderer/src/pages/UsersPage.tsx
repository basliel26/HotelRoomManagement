import { useEffect, useState } from 'react'
import { db } from '../lib/db'
import { SyncBar } from '../components/SyncBar'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { Page, PageHeader, Card, Button, Input, Select, Badge } from '../components/ui'

type Profile = { id:string; username:string; full_name:string; role:'admin'|'receptionist'; branch_id:string|null }
type Branch = { id:string; name:string }

export function UsersPage() {
  const { profile } = useAuth()
  const [users, setUsers] = useState<Profile[]>([])
  const [branches, setBranches] = useState<Branch[]>([])
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ email:'', username:'', full_name:'', role:'receptionist', branch_id:'', password:'' })

  async function load() {
    setUsers(await db.list('profiles') as any[])
    setBranches(await db.list('branches') as any[])
  }
  useEffect(()=>{ load() }, [profile?.id])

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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader title="Users" description="Create staff accounts and assign role/branch. Give them the credentials to sign in." />
      </div>
      <SyncBar onSynced={load} />
      {msg && <div className="card">{msg}</div>}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <PageHeader title="Create user" />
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
            <Button disabled={busy} variant="primary">{busy ? 'Creating...' : 'Create user'}</Button>
          </form>
        </Card>
        <Card>
          <PageHeader title="Profiles" description={`(${users.length})`} />
          {users.map(u => (
            <div key={u.id} className="flex items-center justify-between gap-3 border-b border-brand-line pb-3 last:border-0">
              <div>
                <div className="text-brand-text">{u.full_name || u.username}</div>
                <div className="text-xs text-brand-muted">{u.username} • {branches.find(b=>b.id===u.branch_id)?.name || (u.role==='admin' ? 'All branches' : 'No branch')}</div>
              </div>
              <div className="flex gap-3">
                <Badge variant="default">{u.role}</Badge>
                <Button size="sm" onClick={()=>edit(u)}>Edit</Button>
              </div>
            </div>
          ))}
          {!users.length && <div className="text-brand-muted">No profiles synced yet.</div>}
        </Card>
      </div>
    </Page>
  )
}

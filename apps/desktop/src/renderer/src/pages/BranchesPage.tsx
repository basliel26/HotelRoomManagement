import { useEffect, useState } from 'react'
import { db } from '../lib/db'
import { SyncBar } from '../components/SyncBar'
import { useAuth } from '../context/AuthContext'
import { Page, PageHeader, Card, Button, Input } from '../components/ui'

type Branch = { id:string; name:string; location:string; phone:string }

export function BranchesPage() {
  const { profile } = useAuth()
  const [items, setItems] = useState<Branch[]>([])
  const [name, setName] = useState('')
  const [location, setLocation] = useState('')
  const [phone, setPhone] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  async function load(){ setItems(await db.list('branches') as any[]) }
  useEffect(()=>{ load() }, [])
  if (profile?.role !== 'admin') return <div className="page px-4 sm:px-6 lg:px-8 space-y-6"><Card>Admin only.</Card></div>

  function startEdit(b: Branch) {
    setEditingId(b.id); setName(b.name); setLocation(b.location || ''); setPhone(b.phone || ''); setMsg('')
  }
  function clear() { setEditingId(null); setName(''); setLocation(''); setPhone('') }

  async function save(e:React.FormEvent){
    e.preventDefault(); setMsg('')
    const n = name.trim()
    if (!n) return setMsg('Branch name is required.')
    const dup = items.find(b => b.name.trim().toLowerCase() === n.toLowerCase() && b.id !== editingId)
    if (dup) return setMsg('A branch with this name already exists.')
    try {
      await db.upsert('branches', { ...(editingId ? { id: editingId } : {}), name:n, location:location.trim(), phone:phone.trim() })
      clear(); await load(); setMsg(editingId ? 'Branch updated (queued for sync).' : 'Branch saved (queued for sync).')
    } catch (err: any) {
      setMsg('Save failed: ' + (err?.message || String(err)))
    }
  }

  async function remove(b: Branch) {
    setMsg('')
    const [rooms, types, rentals] = await Promise.all([
      db.list('rooms', b.id) as Promise<any[]>,
      db.list('room_types', b.id) as Promise<any[]>,
      db.list('rentals', b.id) as Promise<any[]>,
    ])
    if (rooms.length || types.length || rentals.length) return setMsg('Cannot delete branch with rooms, room types, or rentals.')
    if (!confirm(`Delete branch "${b.name}"?`)) return
    await db.remove('branches', b.id)
    if (editingId === b.id) clear()
    await load(); setMsg('Branch deleted (queued for sync).')
  }

  return (
    <Page>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader title="Branches" description="Manage hotel branches. Create a branch before adding room types, rooms, and staff." />
      </div>
      <SyncBar onSynced={load} />
      {msg && <div className="card">{msg}</div>}
      <Card className="max-w-xl">
        <form onSubmit={save} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input placeholder="Branch name" value={name} onChange={e=>setName(e.target.value)} required />
          <Input placeholder="Location" value={location} onChange={e=>setLocation(e.target.value)} />
          <Input placeholder="Phone" value={phone} onChange={e=>setPhone(e.target.value)} />
          <div className="col-span-1 flex gap-3">
            <Button type="submit" variant="primary">{editingId ? 'Update branch' : 'Add branch'}</Button>
            {editingId && <Button type="button" variant="secondary" onClick={clear}>Cancel</Button>}
          </div>
        </form>
        {items.map(b => (
          <div key={b.id} className="flex items-center justify-between gap-3 border-b border-brand-line pb-3 last:border-0">
            <div>
              <div className="text-brand-text">{b.name}</div>
              <div className="text-xs text-brand-muted">{[b.location, b.phone].filter(Boolean).join(' • ') || 'No details'}</div>
            </div>
            <div className="flex gap-3">
              <Button variant="secondary" size="sm" onClick={()=>startEdit(b)}>Edit</Button>
              <Button variant="danger" size="sm" onClick={()=>remove(b)}>Delete</Button>
            </div>
          </div>
        ))}
        {!items.length && <div className="text-brand-muted">No branches yet. Add one before rooms/rentals.</div>}
      </Card>
    </Page>
  )
}

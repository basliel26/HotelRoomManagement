import { useEffect, useMemo, useState } from 'react'
import { Building2, Plus, Search } from 'lucide-react'
import { db } from '../lib/db'
import { useSyncRefresh } from '../lib/useSyncRefresh'
import { useAuth } from '../context/AuthContext'
import { Page, PageHeader, Card, Button, Input, Modal, ConfirmDialog } from '../components/ui'

type Branch = { id:string; name:string; location:string; phone:string }

export function BranchesPage() {
  const { profile } = useAuth()
  const [items, setItems] = useState<Branch[]>([])
  const [name, setName] = useState('')
  const [location, setLocation] = useState('')
  const [phone, setPhone] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<Branch | null>(null)
  async function load(){ setItems(await db.list('branches') as any[]) }
  useEffect(()=>{ load() }, [])
  useSyncRefresh(load)
  if (profile?.role !== 'admin') return <div className="page px-4 sm:px-6 lg:px-8 space-y-6"><Card>Admin only.</Card></div>

  function startCreate() {
    clear()
    setOpen(true)
  }
  function startEdit(b: Branch) {
    setEditingId(b.id); setName(b.name); setLocation(b.location || ''); setPhone(b.phone || ''); setMsg(''); setOpen(true)
  }
  function clear() { setEditingId(null); setName(''); setLocation(''); setPhone('') }

  async function save(e:React.FormEvent){
    e.preventDefault(); setMsg('')
    const n = name.trim()
    if (!n) return setMsg('Branch name is required.')
    const dup = items.find(b => b.name.trim().toLowerCase() === n.toLowerCase() && b.id !== editingId)
    if (dup) return setMsg('A branch with this name already exists.')
    try {
      const wasEditing = Boolean(editingId)
      await db.upsert('branches', { ...(editingId ? { id: editingId } : {}), name:n, location:location.trim(), phone:phone.trim() })
      clear(); setOpen(false); await load(); setMsg(wasEditing ? 'Branch updated (queued for sync).' : 'Branch saved (queued for sync).')
    } catch (err: any) {
      setMsg('Save failed: ' + (err?.message || String(err)))
    }
  }

  async function removeBranch(b: Branch) {
    const [rooms, types, rentals] = await Promise.all([
      db.list('rooms', b.id) as Promise<any[]>,
      db.list('room_types', b.id) as Promise<any[]>,
      db.list('rentals', b.id) as Promise<any[]>,
    ])
    if (rooms.length || types.length || rentals.length) throw new Error('Cannot delete this branch while it has rooms, room types, or rentals.')
    await db.remove('branches', b.id)
    if (editingId === b.id) clear()
    await load(); setMsg('Branch deleted (queued for sync).')
  }

  const filtered = useMemo(() => items.filter(item =>
    `${item.name} ${item.location} ${item.phone}`.toLowerCase().includes(search.toLowerCase())
  ), [items, search])

  return (
    <Page>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader title="Branches" description="Manage locations and property information." />
        <Button onClick={startCreate} variant="primary"><Plus className="mr-2 h-4 w-4" />Add branch</Button>
      </div>
      {msg && <div className="rounded-xl border border-brand-line bg-white px-4 py-3 text-sm text-brand-muted shadow-sm">{msg}</div>}

      <Card className="p-0 overflow-hidden">
        <div className="flex items-center border-b border-brand-line px-5 py-4">
          <div className="relative w-full max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
            <Input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search branches" className="pl-10" />
          </div>
          <span className="ml-auto text-xs font-medium text-brand-muted">{filtered.length} branches</span>
        </div>
        <div className="divide-y divide-brand-line">
          {filtered.map(branch => (
            <div key={branch.id} className="flex items-center gap-4 px-5 py-5 transition-colors hover:bg-brand-bg/60">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-brand-accent"><Building2 className="h-5 w-5" /></div>
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-brand-text">{branch.name}</div>
                <div className="mt-1 text-sm text-brand-muted">{[branch.location, branch.phone].filter(Boolean).join(' • ') || 'No location or phone added'}</div>
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={()=>startEdit(branch)}>Edit</Button>
                <Button variant="danger" size="sm" onClick={()=>setDeleteTarget(branch)}>Delete</Button>
              </div>
            </div>
          ))}
          {!filtered.length && <div className="px-5 py-14 text-center text-sm text-brand-muted">{search ? 'No branches match your search.' : 'No branches yet.'}</div>}
        </div>
      </Card>

      <Modal open={open} onClose={()=>{ setOpen(false); clear() }} title={editingId ? 'Edit branch' : 'Add branch'} description="Branch details are used for rooms, staff and reports.">
        <form onSubmit={save} className="grid gap-5">
          <div className="grid gap-2"><label className="text-sm font-medium">Branch name</label><Input value={name} onChange={event=>setName(event.target.value)} placeholder="Woliso Main" required /></div>
          <div className="grid gap-2"><label className="text-sm font-medium">Location</label><Input value={location} onChange={event=>setLocation(event.target.value)} placeholder="City or address" /></div>
          <div className="grid gap-2"><label className="text-sm font-medium">Phone</label><Input value={phone} onChange={event=>setPhone(event.target.value)} placeholder="Phone number" /></div>
          {msg && msg.toLowerCase().includes('failed') && <div className="text-sm text-brand-danger">{msg}</div>}
          <div className="flex justify-end gap-3 border-t border-brand-line pt-5">
            <Button type="button" variant="secondary" onClick={()=>{ setOpen(false); clear() }}>Cancel</Button>
            <Button type="submit" variant="primary">{editingId ? 'Save changes' : 'Create branch'}</Button>
          </div>
        </form>
      </Modal>
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={()=>setDeleteTarget(null)}
        onConfirm={()=>deleteTarget ? removeBranch(deleteTarget) : Promise.resolve()}
        title="Delete branch?"
        description={deleteTarget ? `Delete "${deleteTarget.name}"? This action cannot be undone.` : ''}
        confirmLabel="Delete branch"
        confirmingLabel="Deleting..."
      />
    </Page>
  )
}

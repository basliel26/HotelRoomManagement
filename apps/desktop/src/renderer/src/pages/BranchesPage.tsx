import { useEffect, useMemo, useState } from 'react'
import { Building2, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { db } from '../lib/db'
import { useSyncRefresh } from '../lib/useSyncRefresh'
import { useAuth } from '../context/AuthContext'
import { Page, PageHeader, Card, Button, Input, Modal, ConfirmDialog, OverflowMenu, Pagination } from '../components/ui'
import { toast } from 'sonner'
import { usePagination } from '../lib/usePagination'
import { userFacingError } from '../lib/userFacingError'
import { LocalizedContent, useLocale } from '../context/LocaleContext'

type Branch = { id:string; name:string; location:string; phone:string }

export function BranchesPage() {
  const { profile } = useAuth()
  const { t } = useLocale()
  const [items, setItems] = useState<Branch[]>([])
  const [name, setName] = useState('')
  const [location, setLocation] = useState('')
  const [phone, setPhone] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<Branch | null>(null)
  const [loadError, setLoadError] = useState('')
  async function load(){
    try {
      const rows = await db.list('branches')
      setItems(rows)
      setLoadError('')
    } catch (error) {
      setLoadError(userFacingError(error, 'Could not load branches. Try again in a moment.', 'Load branches'))
    }
  }
  useEffect(()=>{ void load() }, [])
  useSyncRefresh(load)

  function startCreate() {
    clear()
    setOpen(true)
  }
  function startEdit(b: Branch) {
    setEditingId(b.id); setName(b.name); setLocation(b.location || ''); setPhone(b.phone || ''); setOpen(true)
  }
  function clear() { setEditingId(null); setName(''); setLocation(''); setPhone('') }

  async function save(e:React.FormEvent){
    e.preventDefault()
    const n = name.trim()
    if (!n) return toast.error(t('Branch name is required.'))
    const dup = items.find(b => b.name.trim().toLowerCase() === n.toLowerCase() && b.id !== editingId)
    if (dup) return toast.error(t('A branch with this name already exists.'))
    try {
      const wasEditing = Boolean(editingId)
      await db.upsert('branches', { ...(editingId ? { id: editingId } : {}), name:n, location:location.trim(), phone:phone.trim() })
      clear(); setOpen(false); await load(); toast.success(t(wasEditing ? 'Branch updated (queued for sync).' : 'Branch saved (queued for sync).'))
    } catch (error) {
      toast.error(userFacingError(error, 'Could not save this branch. Check your connection and try again.', 'Save branch'))
    }
  }

  async function removeBranch(b: Branch) {
    const [rooms, types, rentals] = await Promise.all([
      db.list('rooms', b.id),
      db.list('room_types', b.id),
      db.list('rentals', b.id),
    ])
    if (rooms.length || types.length || rentals.length) throw new Error('Cannot delete this branch while it has rooms, room types, or rentals.')
    await db.remove('branches', b.id)
    if (editingId === b.id) clear()
    await load(); toast.success(t('Branch deleted (queued for sync).'))
  }

  const filtered = useMemo(() => items.filter(item =>
    `${item.name} ${item.location} ${item.phone}`.toLowerCase().includes(search.toLowerCase())
  ), [items, search])
  const pagination = usePagination(filtered, search)
  if (profile?.role !== 'admin') return <div className="page px-4 sm:px-6 lg:px-8 space-y-6"><Card>{t('Admin only.')}</Card></div>

  return (
    <LocalizedContent><Page>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader title="Branches" description="Manage locations and property information." className="sm:hidden" />
        <Button onClick={startCreate} variant="primary"><Plus className="mr-2 h-4 w-4" />{t('Add branch')}</Button>
      </div>
      <Card className="p-0 overflow-visible">
        {loadError && (
          <div role="alert" className="flex flex-wrap items-center gap-3 border-b border-brand-line bg-brand-dangerBg px-5 py-3 text-sm text-brand-danger">
            <span className="flex-1">{loadError}</span>
            <Button variant="secondary" size="sm" onClick={() => { void load() }}>{t('Retry')}</Button>
          </div>
        )}
        <div className="flex items-center border-b border-brand-line px-5 py-4">
          <div className="relative w-full max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
            <Input value={search} onChange={event => setSearch(event.target.value)} placeholder={t('Search branches')} aria-label={t('Search branches')} className="pl-10" />
          </div>
          <span className="ml-auto text-xs font-medium text-brand-muted">{t('{count} branches', { count: filtered.length })}</span>
        </div>
        <div className="divide-y divide-brand-line">
          {pagination.pageItems.map(branch => (
            <div key={branch.id} className="flex items-center gap-4 px-5 py-5 transition-colors hover:bg-brand-bg/60">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-brand-accent"><Building2 className="h-5 w-5" /></div>
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-brand-text">{branch.name}</div>
                <div className="mt-1 text-sm text-brand-muted">{[branch.location, branch.phone].filter(Boolean).join(' • ') || t('No location or phone added')}</div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={()=>startEdit(branch)}><Pencil className="mr-1.5 h-3.5 w-3.5" />{t('Edit')}</Button>
                <OverflowMenu
                  label={t('More actions for {name}', { name: branch.name })}
                  actions={[
                    { label:t('Delete branch'), icon:<Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />, onSelect:()=>setDeleteTarget(branch), destructive:true }
                  ]}
                />
              </div>
            </div>
          ))}
          {!filtered.length && !loadError && <div className="px-5 py-14 text-center text-sm text-brand-muted">{t(search ? 'No branches match your search.' : 'No branches yet.')}</div>}
        </div>
        <Pagination
          page={pagination.page}
          pageSize={pagination.pageSize}
          total={pagination.total}
          onPageChange={pagination.setPage}
          onPageSizeChange={pagination.setPageSize}
        />
      </Card>

      <Modal open={open} onClose={()=>{ setOpen(false); clear() }} title={editingId ? 'Edit branch' : 'Add branch'} description="Branch details are used for rooms, staff and reports.">
        <form onSubmit={save} className="grid gap-5">
          <div className="grid gap-2"><label htmlFor="branch-name" className="text-sm font-medium">{t('Branch name')}</label><Input id="branch-name" value={name} onChange={event=>setName(event.target.value)} placeholder={t('Woliso Main')} required /></div>
          <div className="grid gap-2"><label htmlFor="branch-location" className="text-sm font-medium">{t('Location')}</label><Input id="branch-location" value={location} onChange={event=>setLocation(event.target.value)} placeholder={t('City or address')} /></div>
          <div className="grid gap-2"><label htmlFor="branch-phone" className="text-sm font-medium">{t('Phone')}</label><Input id="branch-phone" value={phone} onChange={event=>setPhone(event.target.value)} placeholder={t('Phone number')} /></div>
          <div className="flex justify-end gap-3 border-t border-brand-line pt-5">
            <Button type="button" variant="secondary" onClick={()=>{ setOpen(false); clear() }}>{t('Cancel')}</Button>
            <Button type="submit" variant="primary">{t(editingId ? 'Save changes' : 'Create branch')}</Button>
          </div>
        </form>
      </Modal>
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={()=>setDeleteTarget(null)}
        onConfirm={()=>deleteTarget ? removeBranch(deleteTarget) : Promise.resolve()}
        title="Delete branch?"
        description={deleteTarget ? t('Delete "{name}"? This action cannot be undone.', { name: deleteTarget.name }) : ''}
        confirmLabel={t('Delete branch')}
        confirmingLabel={t('Deleting...')}
      />
    </Page></LocalizedContent>
  )
}

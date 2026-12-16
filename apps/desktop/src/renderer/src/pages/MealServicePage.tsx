import { useEffect, useMemo, useState } from 'react'
import { BarChart3, Coffee, History as HistoryIcon, ListChecks, Plus, Utensils } from 'lucide-react'
import { db } from '../lib/db'
import { useSyncRefresh } from '../lib/useSyncRefresh'
import { useAuth } from '../context/AuthContext'
import { useBranch } from '../context/BranchContext'
import { BranchPicker } from '../components/BranchPicker'
import { printRentalReceipt } from '../lib/receipt'
import { Page, PageHeader, Card, Button, Input, Select, StatCard, Textarea, Modal, ConfirmDialog, SlidingTabs } from '../components/ui'

type BreakfastType = { id:string; name:string; price:number; branch_id:string; is_active:number; deleted_at?:string | null }
type Rental = { id:string; customer_name:string; room_id:string; branch_id:string; status:string; expected_check_out:string }
type Meal = { id:string; rental_id:string; service_date:string; item_name:string; item_price:number; delivery_method:string; notes:string; deleted_at?:string | null }
const mealTabs = [
  { id:'today', label:'Today', icon:<Coffee className="h-4 w-4" /> },
  { id:'menu', label:'Menu', icon:<ListChecks className="h-4 w-4" /> },
  { id:'history', label:'History', icon:<HistoryIcon className="h-4 w-4" /> },
  { id:'overview', label:'Overview', icon:<BarChart3 className="h-4 w-4" /> }
] as const
type DeleteTarget = { kind:'type'; item:BreakfastType } | { kind:'meal'; item:Meal }

const emptyType = { id:'', name:'', price:'150', is_active:1 }
const emptyMeal = { id:'', rental_id:'', breakfast_type_id:'', service_date:new Date().toISOString().slice(0,10), delivery_method:'restaurant', notes:'' }

export function MealServicePage() {
  const { profile } = useAuth()
  const { branchId } = useBranch()
  const [types, setTypes] = useState<BreakfastType[]>([])
  const [rentals, setRentals] = useState<Rental[]>([])
  const [activeRentals, setActiveRentals] = useState<Rental[]>([])
  const [meals, setMeals] = useState<Meal[]>([])
  const [rooms, setRooms] = useState<any[]>([])
  const [typeForm, setTypeForm] = useState({ ...emptyType })
  const [form, setForm] = useState({ ...emptyMeal })
  const [historyRental, setHistoryRental] = useState('')
  const [activeTab, setActiveTab] = useState<'today'|'menu'|'history'|'overview'>('today')
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [typeOpen, setTypeOpen] = useState(false)
  const [mealOpen, setMealOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null)

  async function load() {
    const b = profile?.role === 'admin' ? (branchId || null) : (profile?.branch_id || null)
    const [allTypes, rms, allRentals, allMeals] = await Promise.all([
      db.listAll('breakfast_types', b),
      db.list('rooms', b),
      db.list('rentals', b),
      db.listAll('meal_services', b)
    ])
    const liveTypes = (allTypes as any[]).filter(t => !t.deleted_at)
    const liveMeals = (allMeals as any[]).filter(m => !m.deleted_at)
    const allR = allRentals as any[]
    setTypes(liveTypes as any[])
    setRooms(rms as any[])
    setRentals(allR as any[])
    setActiveRentals(allR.filter(r => r.status === 'active') as any[])
    setMeals(liveMeals as any[])
  }
  useEffect(()=>{ load() }, [profile?.id, branchId])
  useSyncRefresh(load)

  const rentalById = useMemo(() => new Map(rentals.map(r => [r.id, r] as const)), [rentals])
  const roomById = useMemo(() => new Map(rooms.map(r => [r.id, r] as const)), [rooms])
  const today = new Date().toISOString().slice(0,10)
  const todayMeals = meals.filter(m => m.service_date === today)
  const historyMeals = meals
    .filter(m => !historyRental || m.rental_id === historyRental)
    .sort((a,b)=>String(b.service_date||'').localeCompare(String(a.service_date||'')))
  const breakfastTotal = meals.reduce((s,m)=>s+Number(m.item_price||0),0)
  const visibleTabs = mealTabs.filter(tab => tab.id !== 'menu' || profile?.role === 'admin')

  function clearMessages() { setMsg(''); setError('') }
  function branchForMutation() {
    const bid = profile?.role === 'admin' ? branchId : profile?.branch_id
    if (!bid) setError('Select a branch first.')
    return bid
  }

  async function saveType(e: React.FormEvent) {
    e.preventDefault(); clearMessages()
    if (profile?.role !== 'admin') return setError('Admin only.')
    const bid = branchForMutation()
    if (!bid) return
    const name = typeForm.name.trim()
    const price = Number(typeForm.price)
    if (!name) return setError('Item name is required.')
    if (!Number.isFinite(price) || price < 0) return setError('Price must be 0 or more.')
    const duplicate = types.find(t => t.name.toLowerCase() === name.toLowerCase() && t.id !== typeForm.id)
    if (duplicate) return setError('A breakfast item with that name already exists.')
    try {
      await db.upsert('breakfast_types', {
        id: typeForm.id || undefined,
        name,
        price,
        branch_id: bid,
        is_active: typeForm.is_active,
        deleted_at: null
      })
      setTypeForm({ ...emptyType }); setTypeOpen(false); await load(); setMsg('Breakfast item saved (queued).')
    } catch (err:any) { setError('Save failed: ' + (err?.message || String(err))) }
  }
  async function toggleType(t: BreakfastType) {
    clearMessages()
    if (profile?.role !== 'admin') return setError('Admin only.')
    try {
      await db.upsert('breakfast_types', { id:t.id, name:t.name, price:t.price, branch_id:t.branch_id, is_active:t.is_active ? 0 : 1 })
      await load(); setMsg(t.is_active ? 'Item deactivated (queued).' : 'Item activated (queued).')
    } catch (err:any) { setError('Update failed: ' + (err?.message || String(err))) }
  }
  async function confirmDelete() {
    if (!deleteTarget) return
    if (deleteTarget.kind === 'type') {
      if (profile?.role !== 'admin') throw new Error('Admin only.')
      await db.remove('breakfast_types', deleteTarget.item.id)
      if (typeForm.id === deleteTarget.item.id) setTypeForm({ ...emptyType })
      await load(); setMsg('Breakfast item removed (queued).')
      return
    }
    await db.remove('meal_services', deleteTarget.item.id)
    if (form.id === deleteTarget.item.id) setForm({ ...emptyMeal })
    await load(); setMsg('Meal removed (queued).')
  }

  async function saveMeal(e: React.FormEvent) {
    e.preventDefault(); clearMessages()
    const type = types.find(t=>t.id===form.breakfast_type_id)
    const rental = rentals.find(r=>r.id===form.rental_id)
    if (!type) return setError('Select a breakfast item.')
    if (!rental) return setError('Select a rental.')
    const bid = rental.branch_id || branchForMutation()
    if (!bid) return
    if (profile?.role !== 'admin' && profile?.branch_id && rental.branch_id !== profile.branch_id) return setError('You can only record meals for your branch.')
    if (!form.service_date) return setError('Service date is required.')
    const duplicate = meals.find(m => m.rental_id === form.rental_id && m.service_date === form.service_date && m.id !== form.id)
    if (duplicate) return setError('A meal is already recorded for this rental on that date. Edit it instead.')
    try {
      await db.upsert('meal_services', {
        id: form.id || undefined,
        rental_id: rental.id,
        branch_id: rental.branch_id,
        meal_type: 'breakfast',
        breakfast_type_id: type.id,
        item_name: type.name,
        item_price: type.price,
        service_date: form.service_date,
        delivery_method: form.delivery_method,
        served_by: profile?.id || null,
        served_at: new Date().toISOString(),
        notes: form.notes,
        deleted_at: null
      })
      setForm({ ...emptyMeal, service_date: form.service_date }); await load(); setMsg(form.id ? 'Meal updated (queued).' : 'Meal recorded (queued).')
      setMealOpen(false)
    } catch (err:any) { setError('Save failed: ' + (err?.message || String(err))) }
  }
  function editMeal(m: Meal) {
    clearMessages()
    setForm({ id:m.id, rental_id:m.rental_id, breakfast_type_id:'', service_date:m.service_date, delivery_method:m.delivery_method, notes:m.notes || '' })
    const match = types.find(t => t.name === m.item_name)
    if (match) setForm(f => ({ ...f, breakfast_type_id: match.id }))
    else setTypeForm({ ...emptyType, name:m.item_name, price:String(m.item_price || 0), is_active:0 })
    setMealOpen(true)
  }
  return (
    <Page>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader title="Breakfast Service" description="Manage breakfast items and guest meal charges." />
        <div className="flex flex-wrap items-center gap-3">
          <BranchPicker />
          {profile?.role === 'admin' && activeTab === 'menu' && <Button variant="secondary" onClick={()=>{ setTypeForm({...emptyType}); setTypeOpen(true) }}><Plus className="mr-2 h-4 w-4" />Add menu item</Button>}
          <Button variant="primary" onClick={()=>{ setForm({...emptyMeal}); setMealOpen(true) }}><Utensils className="mr-2 h-4 w-4" />Record meal</Button>
        </div>
      </div>
      {msg && <div className="card">{msg}</div>}
      {error && <div className="card text-brand-danger">{error}</div>}

      <SlidingTabs tabs={visibleTabs} activeTab={activeTab} onChange={setActiveTab} ariaLabel="Breakfast sections" idPrefix="breakfast">
        {activeTab === 'today' && (
          <Card>
            <PageHeader title="Today's services" description={`${todayMeals.length} meals recorded today`} />
            <div className="mt-4 divide-y divide-brand-line">
              {todayMeals.map(m => {
                const rental = rentalById.get(m.rental_id)
                const room = roomById.get(rental?.room_id)
                return (
                  <div key={m.id} className="flex items-center justify-between gap-3 py-3">
                    <span>{rental?.customer_name || 'Rental'} • Room {room?.room_number || '?'}</span>
                    <span className="text-brand-muted">{m.item_name} • ETB {Number(m.item_price||0).toFixed(2)}</span>
                  </div>
                )
              })}
              {!todayMeals.length && <div className="p-3 text-brand-muted">No meals recorded today.</div>}
            </div>
          </Card>
        )}

        {activeTab === 'menu' && profile?.role === 'admin' && (
          <Card>
            <PageHeader title="Breakfast Menu" description={`${types.length} configured items`} />
            <div className="mt-4 divide-y divide-brand-line">
              {types.map(t => (
                <div key={t.id} className="flex items-center justify-between gap-3 py-4">
                  <div>
                    <span className="font-semibold">{t.name}</span>
                    {!t.is_active && <span className="ml-2 text-xs text-brand-danger">(inactive)</span>}
                    <div className="mt-1 text-sm text-brand-muted">ETB {Number(t.price||0).toFixed(2)}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="secondary" size="sm" onClick={()=>{ setTypeForm({ id:t.id, name:t.name, price:String(t.price), is_active:t.is_active }); setTypeOpen(true) }}>Edit</Button>
                    <Button variant={t.is_active ? 'secondary' : 'success'} size="sm" onClick={()=>toggleType(t)}>{t.is_active ? 'Deactivate' : 'Activate'}</Button>
                    <Button variant="danger" size="sm" onClick={()=>{ clearMessages(); setDeleteTarget({ kind:'type', item:t }) }}>Remove</Button>
                  </div>
                </div>
              ))}
              {!types.length && <div className="py-3 text-brand-muted">No breakfast items yet.</div>}
            </div>
          </Card>
        )}

        {activeTab === 'history' && (
          <Card>
            <PageHeader title="Meal history" description={`${historyMeals.length} meal records`} />
            <Select value={historyRental} onChange={e=>setHistoryRental(e.target.value)} className="mb-4 mt-4 w-fit max-w-xs">
              <option value="">All rentals</option>
              {rentals.map(r => <option key={r.id} value={r.id}>{r.customer_name}</option>)}
            </Select>
            <div className="divide-y divide-brand-line">
              {historyMeals.map(m => {
                const rental = rentalById.get(m.rental_id)
                const room = roomById.get(rental?.room_id)
                return (
                  <div key={m.id} className="flex flex-col gap-2 p-3 last:border-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>{m.service_date} • {rental?.customer_name || 'Rental'} • Room {room?.room_number || '?'}</span>
                      <span className="text-brand-muted text-sm">{m.delivery_method === 'room' ? 'Room delivery' : 'Restaurant'}{m.notes ? ' • ' + m.notes : ''}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-brand-muted">ETB {Number(m.item_price||0).toFixed(2)}</span>
                      <div className="flex gap-2">
                        <Button size="sm" variant="secondary" onClick={()=>editMeal(m)}>Edit</Button>
                        <Button size="sm" variant="danger" onClick={()=>{ clearMessages(); setDeleteTarget({ kind:'meal', item:m }) }}>Remove</Button>
                      </div>
                    </div>
                  </div>
                )
              })}
              {!historyMeals.length && <div className="p-3 text-brand-muted">No meal records found.</div>}
            </div>
          </Card>
        )}

        {activeTab === 'overview' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <StatCard label="Meals today" value={String(todayMeals.length)} />
              <StatCard label="Meal records" value={String(meals.length)} />
              <StatCard label="Breakfast charges" value={'ETB ' + breakfastTotal.toFixed(2)} />
            </div>
            <Card>
              <PageHeader title="Meal overview" description="Use Record meal to add a new service charge." />
              <div className="mt-5 rounded-xl border border-brand-line bg-brand-panel2 p-5">
                <div className="text-sm text-brand-muted">Quick total</div>
                <div className="mt-2 text-3xl font-bold text-brand-text">ETB {breakfastTotal.toFixed(2)}</div>
              </div>
            </Card>
          </div>
        )}
      </SlidingTabs>

      <Modal open={typeOpen} onClose={()=>{ setTypeOpen(false); setTypeForm({...emptyType}) }} title={typeForm.id ? 'Edit breakfast item' : 'Add breakfast item'} description="The item is available to active guests in this branch." size="sm">
        <form onSubmit={saveType} className="grid gap-5">
          <div className="grid gap-2"><label className="text-sm font-medium">Item name</label><Input value={typeForm.name} onChange={e=>setTypeForm({...typeForm,name:e.target.value})} required /></div>
          <div className="grid gap-2"><label className="text-sm font-medium">Price</label><Input value={typeForm.price} onChange={e=>setTypeForm({...typeForm,price:e.target.value})} type="number" min="0" required /></div>
          <label className="flex items-center gap-2 text-sm text-brand-muted"><input type="checkbox" checked={!!typeForm.is_active} onChange={e=>setTypeForm({...typeForm,is_active:e.target.checked ? 1 : 0})} />Active</label>
          <div className="flex justify-end gap-3 border-t border-brand-line pt-5"><Button type="button" variant="secondary" onClick={()=>{ setTypeOpen(false); setTypeForm({...emptyType}) }}>Cancel</Button><Button type="submit" variant="primary">{typeForm.id ? 'Save changes' : 'Create item'}</Button></div>
        </form>
      </Modal>

      <Modal open={mealOpen} onClose={()=>{ setMealOpen(false); setForm({...emptyMeal}) }} title={form.id ? 'Edit meal' : 'Record meal'} description="Add or update a breakfast charge for a guest." size="lg">
          <form onSubmit={saveMeal} className="grid gap-4">
            <Select
              value={form.rental_id}
              onChange={e=>setForm({...form,rental_id:e.target.value})}
              required
            >
              <option value="">Select rental</option>
              {(form.id ? rentals : activeRentals).map(r => (
                <option key={r.id} value={r.id}>{r.customer_name}{r.status !== 'active' ? ` (${r.status})` : ''}</option>
              ))}
            </Select>
            <Select
              value={form.breakfast_type_id}
              onChange={e=>setForm({...form,breakfast_type_id:e.target.value})}
              required
            >
              <option value="">Select breakfast item</option>
              {types.filter(t => t.is_active || t.id === form.breakfast_type_id).map(t => (
                <option key={t.id} value={t.id}>{t.name} — ETB {Number(t.price||0).toFixed(2)}</option>
              ))}
            </Select>
            {!types.some(t => t.id === form.breakfast_type_id) && typeForm.name && <div className="text-brand-danger text-sm">Selected historical item is inactive. Save it in the menu first.</div>}
            <div className="flex flex-col gap-1">
              <span className="text-sm text-brand-muted">Service date</span>
              <Input type="date" value={form.service_date} onChange={e=>setForm({...form,service_date:e.target.value})} />
            </div>
            <Select value={form.delivery_method} onChange={e=>setForm({...form,delivery_method:e.target.value})}>
              <option value="restaurant">Restaurant</option>
              <option value="room">Room delivery</option>
            </Select>
            <Textarea placeholder="Notes" value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} />
            <div className="flex justify-end gap-3 border-t border-brand-line pt-5">
              <Button type="button" variant="secondary" onClick={()=>{ setMealOpen(false); setForm({...emptyMeal}) }}>Cancel</Button>
              <Button type="submit" variant="primary">{form.id ? 'Save changes' : 'Record meal'}</Button>
            </div>
          </form>
      </Modal>
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={()=>setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title={deleteTarget?.kind === 'type' ? 'Remove breakfast item?' : 'Remove meal record?'}
        description={deleteTarget?.kind === 'type'
          ? `Remove "${deleteTarget.item.name}" from the breakfast menu?`
          : deleteTarget?.kind === 'meal'
            ? `Remove the meal record for ${deleteTarget.item.item_name} on ${deleteTarget.item.service_date}?`
            : ''}
        confirmLabel="Remove"
        confirmingLabel="Removing..."
      />
    </Page>
  )
}

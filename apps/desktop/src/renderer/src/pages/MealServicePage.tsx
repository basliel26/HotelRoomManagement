import { useEffect, useMemo, useState } from 'react'
import { db } from '../lib/db'
import { SyncBar } from '../components/SyncBar'
import { useAuth } from '../context/AuthContext'
import { useBranch } from '../context/BranchContext'
import { BranchPicker } from '../components/BranchPicker'
import { printRentalReceipt } from '../lib/receipt'
import { Page, PageHeader, Card, Button, Input, Select, Badge, StatCard, Textarea } from '../components/ui'

type BreakfastType = { id:string; name:string; price:number; branch_id:string; is_active:number; deleted_at?:string | null }
type Rental = { id:string; customer_name:string; room_id:string; branch_id:string; status:string; expected_check_out:string }
type Meal = { id:string; rental_id:string; service_date:string; item_name:string; item_price:number; delivery_method:string; notes:string; deleted_at?:string | null }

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
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')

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

  const rentalById = useMemo(() => new Map(rentals.map(r => [r.id, r] as const)), [rentals])
  const roomById = useMemo(() => new Map(rooms.map(r => [r.id, r] as const)), [rooms])
  const today = new Date().toISOString().slice(0,10)
  const todayMeals = meals.filter(m => m.service_date === today)
  const historyMeals = meals
    .filter(m => !historyRental || m.rental_id === historyRental)
    .sort((a,b)=>String(b.service_date||'').localeCompare(String(a.service_date||'')))
  const breakfastTotal = meals.reduce((s,m)=>s+Number(m.item_price||0),0)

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
      setTypeForm({ ...emptyType }); await load(); setMsg('Breakfast item saved (queued).')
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
  async function removeType(t: BreakfastType) {
    clearMessages()
    if (profile?.role !== 'admin') return setError('Admin only.')
    if (!confirm(`Remove "${t.name}" from the breakfast menu?`)) return
    try {
      await db.remove('breakfast_types', t.id)
      if (typeForm.id === t.id) setTypeForm({ ...emptyType })
      await load(); setMsg('Breakfast item removed (queued).')
    } catch (err:any) { setError('Remove failed: ' + (err?.message || String(err))) }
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
    } catch (err:any) { setError('Save failed: ' + (err?.message || String(err))) }
  }
  function editMeal(m: Meal) {
    clearMessages()
    setForm({ id:m.id, rental_id:m.rental_id, breakfast_type_id:'', service_date:m.service_date, delivery_method:m.delivery_method, notes:m.notes || '' })
    const match = types.find(t => t.name === m.item_name)
    if (match) setForm(f => ({ ...f, breakfast_type_id: match.id }))
    else setTypeForm({ ...emptyType, name:m.item_name, price:String(m.item_price || 0), is_active:0 })
  }
  async function removeMeal(m: Meal) {
    clearMessages()
    if (!confirm('Remove this meal record?')) return
    try {
      await db.remove('meal_services', m.id)
      if (form.id === m.id) setForm({ ...emptyMeal })
      await load(); setMsg('Meal removed (queued).')
    } catch (err:any) { setError('Remove failed: ' + (err?.message || String(err))) }
  }

  return (
    <Page>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader title="Breakfast Service" description="Manage breakfast items, record served meals, and review charges." />
        <BranchPicker />
      </div>
      <SyncBar onSynced={load} />
      {msg && <div className="card">{msg}</div>}
      {error && <div className="card text-brand-danger">{error}</div>}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Meals today" value={String(todayMeals.length)} />
        <StatCard label="Meal records" value={String(meals.length)} />
        <StatCard label="Breakfast charges" value={'ETB ' + breakfastTotal.toFixed(2)} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="flex flex-col gap-6">
          {profile?.role === 'admin' && (
            <Card>
              <PageHeader title="Breakfast Menu" />
              <form onSubmit={saveType} className="grid gap-3">
                <Input value={typeForm.name} onChange={e=>setTypeForm({...typeForm,name:e.target.value})} placeholder="Item name" required />
                <Input value={typeForm.price} onChange={e=>setTypeForm({...typeForm,price:e.target.value})} type="number" min="0" placeholder="Price" required />
                <label className="flex items-center gap-2 text-sm text-brand-muted">
                  <input type="checkbox" checked={!!typeForm.is_active} onChange={e=>setTypeForm({...typeForm,is_active:e.target.checked ? 1 : 0})} />
                  Active
                </label>
                <div className="flex gap-3">
                  <Button type="submit" variant="primary">{typeForm.id ? 'Update item' : 'Add item'}</Button>
                  {typeForm.id && <Button type="button" variant="secondary" onClick={()=>setTypeForm({...emptyType})}>Cancel</Button>}
                </div>
              </form>
              {types.map(t => (
                <div key={t.id} className="flex items-center justify-between gap-3 border-b border-brand-line pb-3 last:border-0">
                  <span>{t.name}{!t.is_active && <span className="text-brand-danger ml-2">(inactive)</span>}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-brand-muted">ETB {Number(t.price||0).toFixed(2)}</span>
                    <Button variant="secondary" size="sm" onClick={()=>setTypeForm({ id:t.id, name:t.name, price:String(t.price), is_active:t.is_active })}>Edit</Button>
                    <Button variant={t.is_active ? 'secondary' : 'success'} size="sm" onClick={()=>toggleType(t)}>{t.is_active ? 'Deactivate' : 'Activate'}</Button>
                    <Button variant="danger" size="sm" onClick={()=>removeType(t)}>Remove</Button>
                  </div>
                </div>
              ))}
              {!types.length && <div className="text-brand-muted">No breakfast items yet.</div>}
            </Card>
          )}

          <Card>
            <PageHeader title="Today's services" />
            {todayMeals.map(m => {
              const rental = rentalById.get(m.rental_id)
              const room = roomById.get(rental?.room_id)
              return (
                <div key={m.id} className="flex items-center justify-between gap-3 border-b border-brand-line pb-2 last:border-0">
                  <span>{rental?.customer_name || 'Rental'} • Room {room?.room_number || '?'}</span>
                  <span className="text-brand-muted">{m.item_name} • ETB {Number(m.item_price||0).toFixed(2)}</span>
                </div>
              )
            })}
            {!todayMeals.length && <div className="p-3 text-brand-muted">No meals recorded today.</div>}
          </Card>

          <Card>
            <PageHeader title="Meal history" />
            <Select value={historyRental} onChange={e=>setHistoryRental(e.target.value)} className="mb-4 w-fit max-w-xs">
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
                        <Button size="sm" variant="danger" onClick={()=>removeMeal(m)}>Remove</Button>
                      </div>
                    </div>
                  </div>
                )
              })}
              {!historyMeals.length && <div className="p-3 text-brand-muted">No meal records found.</div>}
            </div>
          </Card>
        </div>

        <Card>
          <PageHeader title={form.id ? 'Edit meal' : 'Serve breakfast'} />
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
            <div className="flex gap-3">
              <Button type="submit" variant="primary">{form.id ? 'Update meal' : 'Record meal'}</Button>
              {form.id && <Button type="button" variant="secondary" onClick={()=>setForm({ ...emptyMeal })}>Cancel</Button>}
            </div>
          </form>
        </Card>
      </div>
    </Page>
  )
}

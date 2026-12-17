import { useCallback, useEffect, useMemo, useState } from 'react'
import { BarChart3, Coffee, History as HistoryIcon, ListChecks, Plus, Utensils } from 'lucide-react'
import { db } from '../lib/db'
import { createLocalId } from '../lib/id'
import { useSyncRefresh } from '../lib/useSyncRefresh'
import { useAuth } from '../context/AuthContext'
import { useBranch } from '../context/BranchContext'
import { BranchPicker } from '../components/BranchPicker'
import { BreakfastMealDialogs } from '../components/BreakfastMealDialogs'
import { BreakfastOrderDialogs, type BreakfastMealForm, type BreakfastTypeForm } from '../components/BreakfastOrderDialogs'
import { BreakfastMenuPanel, MealHistoryPanel, MealOverviewPanel, TodayMealsPanel } from '../components/MealServiceTabPanels'
import { printBreakfastVoucher } from '../lib/receipt'
import { Page, PageHeader, Button, ConfirmDialog, SlidingTabs } from '../components/ui'
import { toast } from 'sonner'
import { usePagination } from '../lib/usePagination'
import { userFacingError } from '../lib/userFacingError'
import { LocalizedContent, useLocale } from '../context/LocaleContext'
import type { BreakfastType, MealService as Meal, Rental, Room } from '@hrm/domain'

const mealTabs = [
  { id:'today', label:'Today', icon:<Coffee className="h-4 w-4" /> },
  { id:'menu', label:'Menu', icon:<ListChecks className="h-4 w-4" /> },
  { id:'history', label:'History', icon:<HistoryIcon className="h-4 w-4" /> },
  { id:'overview', label:'Overview', icon:<BarChart3 className="h-4 w-4" /> }
] as const
type DeleteTarget = { kind:'type'; item:BreakfastType } | { kind:'meal'; item:Meal }

const emptyType: BreakfastTypeForm = { id:'', name:'', price:'150', is_active:1 }
const emptyMeal: BreakfastMealForm = { id:'', rental_id:'', breakfast_type_id:'', service_date:new Date().toISOString().slice(0,10), delivery_method:'room', notes:'', is_complimentary:true }

export function MealServicePage() {
  const { profile } = useAuth()
  const { t } = useLocale()
  const { branchId } = useBranch()
  const [types, setTypes] = useState<BreakfastType[]>([])
  const [rentals, setRentals] = useState<Rental[]>([])
  const [activeRentals, setActiveRentals] = useState<Rental[]>([])
  const [meals, setMeals] = useState<Meal[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [typeForm, setTypeForm] = useState<BreakfastTypeForm>({ ...emptyType })
  const [form, setForm] = useState<BreakfastMealForm>({ ...emptyMeal })
  const [historyRental, setHistoryRental] = useState('')
  const [activeTab, setActiveTab] = useState<'today'|'menu'|'history'|'overview'>('today')
  const [error, setError] = useState('')
  const [typeOpen, setTypeOpen] = useState(false)
  const [mealOpen, setMealOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null)
  const [detailMeal, setDetailMeal] = useState<Meal | null>(null)
  const [pickupTarget, setPickupTarget] = useState<Meal | null>(null)
  const [waiterName, setWaiterName] = useState('')
  const [voucherPrinted, setVoucherPrinted] = useState(false)
  const [pickupSaving, setPickupSaving] = useState(false)

  const load = useCallback(async () => {
    const b = profile?.role === 'admin' ? (branchId || null) : (profile?.branch_id || null)
    const [allTypes, rms, allRentals, allMeals] = await Promise.all([
      db.listAll('breakfast_types', b),
      db.list('rooms', b),
      db.list('rentals', b),
      db.listAll('meal_services', b)
    ])
    const liveTypes = allTypes.filter(t => !t.deleted_at)
    const liveMeals = allMeals.filter(m => !m.deleted_at)
    setTypes(liveTypes)
    setRooms(rms)
    setRentals(allRentals)
    setActiveRentals(allRentals.filter(r => r.status === 'active'))
    setMeals(liveMeals)
  }, [profile?.branch_id, profile?.role, branchId])
  useEffect(()=>{ load() }, [profile?.id, load])
  useSyncRefresh(load)

  const rentalById = useMemo(() => new Map(rentals.map(r => [r.id, r] as const)), [rentals])
  const roomById = useMemo(() => new Map(rooms.map(r => [r.id, r] as const)), [rooms])
  const today = new Date().toISOString().slice(0,10)
  const todayMeals = meals.filter(m => m.service_date === today)
  const historyMeals = meals
    .filter(m => !historyRental || m.rental_id === historyRental)
    .sort((a,b)=>String(b.service_date||'').localeCompare(String(a.service_date||'')))
  const todayPagination = usePagination(todayMeals, `${branchId || profile?.branch_id || ''}|${today}`)
  const menuPagination = usePagination(types, `${branchId || profile?.branch_id || ''}`)
  const historyPagination = usePagination(historyMeals, `${branchId || profile?.branch_id || ''}|${historyRental}`)
  const breakfastTotal = meals.reduce((s,m)=>s+Number(m.item_price||0),0)
  const visibleTabs = mealTabs.filter(tab => tab.id !== 'menu' || profile?.role === 'admin')

  function clearMessages() { setError('') }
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
      setTypeForm({ ...emptyType }); setTypeOpen(false); await load(); toast.success(t('Breakfast item saved (queued).'))
    } catch (err) { setError(userFacingError(err, 'Could not save this breakfast item. Check the details and try again.', 'Save breakfast item')) }
  }
  async function toggleType(item: BreakfastType) {
    clearMessages()
    if (profile?.role !== 'admin') return setError('Admin only.')
    try {
      await db.upsert('breakfast_types', { id:item.id, name:item.name, price:item.price, branch_id:item.branch_id, is_active:item.is_active ? 0 : 1 })
      await load(); toast.success(t(item.is_active ? 'Item deactivated (queued).' : 'Item activated (queued).'))
    } catch (err) { setError(userFacingError(err, 'Could not update this breakfast item. Try again in a moment.', 'Update breakfast item')) }
  }
  async function confirmDelete() {
    if (!deleteTarget) return
    if (deleteTarget.kind === 'type') {
      if (profile?.role !== 'admin') throw new Error('Admin only.')
      await db.remove('breakfast_types', deleteTarget.item.id)
      if (typeForm.id === deleteTarget.item.id) setTypeForm({ ...emptyType })
      await load(); toast.success(t('Breakfast item removed (queued).'))
      return
    }
    if (deleteTarget.item.pickup_status === 'picked_up') throw new Error('Picked-up breakfast records cannot be removed.')
    await db.remove('meal_services', deleteTarget.item.id)
    if (form.id === deleteTarget.item.id) setForm({ ...emptyMeal })
    await load(); toast.success(t('Meal removed (queued).'))
  }

  async function saveMeal(e: React.FormEvent) {
    e.preventDefault(); clearMessages()
    const type = types.find(t=>t.id===form.breakfast_type_id)
    const rental = rentals.find(r=>r.id===form.rental_id)
    if (!type) return setError('Select a breakfast item.')
    if (!rental) return setError('Select a rental.')
    if (!rental.room_id) return setError('The selected rental has no room assigned. Update the rental before recording breakfast.')
    const bid = rental.branch_id || branchForMutation()
    if (!bid) return
    if (profile?.role !== 'admin' && profile?.branch_id && rental.branch_id !== profile.branch_id) return setError('You can only record meals for your branch.')
    if (!form.service_date) return setError('Service date is required.')
    const existing = meals.find(meal => meal.id === form.id)
    if (existing?.pickup_status === 'picked_up') return setError('Picked-up breakfast records cannot be changed.')
    const duplicateComplimentary = form.is_complimentary && meals.find(meal =>
      meal.service_date === form.service_date &&
      meal.room_id === rental.room_id &&
      Boolean(meal.is_complimentary) &&
      meal.id !== form.id
    )
    if (duplicateComplimentary) return setError('This room already has its complimentary breakfast for that day.')
    try {
      await db.upsert('meal_services', {
        id: form.id || createLocalId(),
        rental_id: rental.id,
        branch_id: rental.branch_id,
        meal_type: 'breakfast',
        room_id: rental.room_id,
        breakfast_type_id: type.id,
        item_name: type.name,
        item_price: form.is_complimentary ? 0 : type.price,
        is_complimentary: form.is_complimentary,
        service_date: form.service_date,
        delivery_method: form.delivery_method,
        served_by: profile?.id || null,
        served_at: existing?.served_at || new Date().toISOString(),
        notes: form.notes,
        pickup_status: existing?.pickup_status || 'pending',
        picked_up_by: existing?.picked_up_by || '',
        picked_up_at: existing?.picked_up_at || null,
        deleted_at: null
      })
      setForm({ ...emptyMeal, service_date: form.service_date }); await load(); toast.success(t(form.id ? 'Meal updated (queued).' : 'Breakfast order recorded. Issue a voucher when the waiter arrives.'))
      setMealOpen(false)
    } catch (err) { setError(userFacingError(err, 'Could not record this breakfast order. Check the selected reservation and try again.', 'Record breakfast order')) }
  }
  function editMeal(m: Meal) {
    clearMessages()
    if (m.pickup_status === 'picked_up') return setError('Picked-up breakfast records cannot be changed.')
    setForm({ id:m.id, rental_id:m.rental_id, breakfast_type_id:'', service_date:m.service_date, delivery_method:m.delivery_method, notes:m.notes || '', is_complimentary:Boolean(m.is_complimentary) })
    const match = types.find(t => t.name === m.item_name)
    if (match) setForm(f => ({ ...f, breakfast_type_id: match.id }))
    else setTypeForm({ ...emptyType, name:m.item_name, price:String(m.item_price || 0), is_active:0 })
    setMealOpen(true)
  }
  function beginPickup(meal: Meal) {
    clearMessages()
    setPickupTarget(meal)
    setWaiterName('')
    setVoucherPrinted(false)
  }
  function printPickupVoucher() {
    if (!pickupTarget) return
    const collector = waiterName.trim()
    if (!collector) return setError('Enter the waiter name or staff ID before printing.')
    const rental = rentalById.get(pickupTarget.rental_id)
    if (!rental) return setError('The guest reservation could not be found.')
    const room = roomById.get(rental.room_id)
    const opened = printBreakfastVoucher({
      voucherNumber: `BF-${pickupTarget.id.toUpperCase()}`,
      guestName: rental.customer_name,
      roomNumber: room?.room_number || '?',
      itemName: pickupTarget.item_name,
      serviceDate: pickupTarget.service_date,
      waiterName: collector,
      issuedBy: profile?.full_name || profile?.username || 'Reception',
      issuedAt: new Date().toLocaleString(),
      complimentary: Boolean(pickupTarget.is_complimentary),
      amount: Number(pickupTarget.item_price || 0)
    })
    if (!opened) return setError('The voucher print window was blocked. Allow pop-ups and try again.')
    setVoucherPrinted(true)
    setError('')
  }
  async function confirmPickup() {
    if (!pickupTarget) return
    const collector = waiterName.trim()
    if (!collector) return setError('Waiter name or staff ID is required.')
    if (!voucherPrinted) return setError('Print the breakfast voucher before confirming handover.')
    setPickupSaving(true)
    try {
      await db.upsert('meal_services', {
        ...pickupTarget,
        pickup_status: 'picked_up',
        picked_up_by: collector,
        picked_up_at: new Date().toISOString()
      })
      await load()
      setPickupTarget(null)
      setWaiterName('')
      setVoucherPrinted(false)
      toast.success(t('Breakfast voucher {id} issued to {name}.', { id: pickupTarget.id.slice(0, 8).toUpperCase(), name: collector }))
    } catch (err) {
      setError(userFacingError(err, 'Could not confirm this breakfast pickup. Try again in a moment.', 'Confirm breakfast pickup'))
    } finally {
      setPickupSaving(false)
    }
  }
  return (
    <LocalizedContent><Page>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader title="Breakfast Service" description="Manage breakfast items and guest meal charges." className="sm:hidden" />
        <div className="flex flex-wrap items-center gap-3">
          <BranchPicker />
          {profile?.role === 'admin' && activeTab === 'menu' && <Button variant="secondary" onClick={()=>{ setTypeForm({...emptyType}); setTypeOpen(true) }}><Plus className="mr-2 h-4 w-4" />Add menu item</Button>}
          <Button variant="primary" onClick={()=>{ setForm({...emptyMeal}); setMealOpen(true) }}><Utensils className="mr-2 h-4 w-4" />Record meal</Button>
        </div>
      </div>
      {error && <div className="card text-brand-danger">{error}</div>}

      <SlidingTabs tabs={visibleTabs} activeTab={activeTab} onChange={setActiveTab} ariaLabel="Breakfast sections" idPrefix="breakfast">
        {activeTab === 'today' && (
          <TodayMealsPanel
            meals={todayMeals}
            lookups={{ rentalById, roomById }}
            pagination={todayPagination}
            onDetails={setDetailMeal}
            onIssueVoucher={beginPickup}
          />
        )}

        {activeTab === 'menu' && profile?.role === 'admin' && (
          <BreakfastMenuPanel
            types={types}
            pagination={menuPagination}
            onEdit={type => {
              setTypeForm({ id: type.id, name: type.name, price: String(type.price), is_active: Number(Boolean(type.is_active)) })
              setTypeOpen(true)
            }}
            onToggle={toggleType}
            onDelete={type => {
              clearMessages()
              setDeleteTarget({ kind: 'type', item: type })
            }}
          />
        )}

        {activeTab === 'history' && (
          <MealHistoryPanel
            meals={historyMeals}
            rentals={rentals}
            lookups={{ rentalById, roomById }}
            historyRental={historyRental}
            pagination={historyPagination}
            onHistoryRentalChange={setHistoryRental}
            onDetails={setDetailMeal}
            onIssueVoucher={beginPickup}
            onEdit={editMeal}
            onDelete={meal => {
              clearMessages()
              setDeleteTarget({ kind: 'meal', item: meal })
            }}
          />
        )}

        {activeTab === 'overview' && (
          <MealOverviewPanel todayCount={todayMeals.length} mealCount={meals.length} breakfastTotal={breakfastTotal} />
        )}
      </SlidingTabs>

      <BreakfastOrderDialogs
        typeOpen={typeOpen}
        typeForm={typeForm}
        mealOpen={mealOpen}
        mealForm={form}
        breakfastTypes={types}
        rentals={rentals}
        activeRentals={activeRentals}
        onTypeFormChange={setTypeForm}
        onMealFormChange={setForm}
        onTypeClose={() => { setTypeOpen(false); setTypeForm({ ...emptyType }) }}
        onMealClose={() => { setMealOpen(false); setForm({ ...emptyMeal }) }}
        onTypeSubmit={saveType}
        onMealSubmit={saveMeal}
      />
      <BreakfastMealDialogs
        detailMeal={detailMeal}
        detailRental={detailMeal ? rentalById.get(detailMeal.rental_id) : undefined}
        detailRoom={detailMeal ? roomById.get(rentalById.get(detailMeal.rental_id)?.room_id || '') : undefined}
        pickupTarget={pickupTarget}
        pickupRental={pickupTarget ? rentalById.get(pickupTarget.rental_id) : undefined}
        pickupRoom={pickupTarget ? roomById.get(rentalById.get(pickupTarget.rental_id)?.room_id || '') : undefined}
        waiterName={waiterName}
        voucherPrinted={voucherPrinted}
        pickupSaving={pickupSaving}
        error={error}
        onDetailClose={() => setDetailMeal(null)}
        onPickupClose={() => {
          if (pickupSaving) return
          setPickupTarget(null); setWaiterName(''); setVoucherPrinted(false)
        }}
        onWaiterNameChange={name => { setWaiterName(name); setVoucherPrinted(false) }}
        onPrintVoucher={printPickupVoucher}
        onConfirmPickup={confirmPickup}
      />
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
    </Page></LocalizedContent>
  )
}

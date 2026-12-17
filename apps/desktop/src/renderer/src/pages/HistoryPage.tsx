import { useCallback, useEffect, useMemo, useState } from 'react'
import { BarChart3, CreditCard, History, Plus } from 'lucide-react'
import { db } from '../lib/db'
import { createLocalId } from '../lib/id'
import type { Branch, MealService, PaymentMethod, Rental, RentalPayment, Room } from '@hrm/domain'
import { useSyncRefresh } from '../lib/useSyncRefresh'
import { useAuth } from '../context/AuthContext'
import { useBranch } from '../context/BranchContext'
import { BranchPicker } from '../components/BranchPicker'
import { RentalDetailsModal } from '../components/RentalDetailsModal'
import { PaymentLedgerPanel, RentalHistoryPanel, RevenuePanel } from '../components/HistoryTabPanels'
import { printRentalReceipt } from '../lib/receipt'
import { buildEffectivePayments, buildRevenueBuckets, inDateRange, offsetDateKey, summarizeRevenue, todayKey } from '../lib/revenue'
import { csvCell, downloadCsv } from '../lib/csv'
import { Page, PageHeader, Card, Button, Input, Select, Modal, SlidingTabs } from '../components/ui'
import { toast } from 'sonner'
import { usePagination } from '../lib/usePagination'
import { userFacingError } from '../lib/userFacingError'
import { LocalizedContent, useLocale } from '../context/LocaleContext'

const historyTabs = [
  { id:'rentals', label:'Rentals', icon:<History className="h-4 w-4" /> },
  { id:'payments', label:'Payments', icon:<CreditCard className="h-4 w-4" /> },
  { id:'revenue', label:'Revenue', icon:<BarChart3 className="h-4 w-4" /> }
] as const

function asDateTime(value: string) {
  return value.includes('T') ? value.replace('T', ' ') + ':00' : value
}

export function HistoryPage() {
  const { t } = useLocale()
  const { profile } = useAuth()
  const { branchId } = useBranch()
  const visibleHistoryTabs = profile?.role === 'admin'
    ? historyTabs
    : historyTabs.filter(tab => tab.id !== 'revenue')
  const [rentals, setRentals] = useState<Rental[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [branches, setBranches] = useState<Branch[]>([])
  const [payments, setPayments] = useState<RentalPayment[]>([])
  const [mealServices, setMealServices] = useState<MealService[]>([])
  const [activeTab, setActiveTab] = useState<'rentals'|'payments'|'revenue'>('rentals')
  const [status, setStatus] = useState('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [paymentForm, setPaymentForm] = useState<{ rental_id:string; amount:string; payment_method:PaymentMethod; paid_at:string; note:string }>({ rental_id:'', amount:'', payment_method:'cash', paid_at:new Date().toISOString().slice(0,16), note:'' })
  const [paymentError, setPaymentError] = useState('')
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [detailRental, setDetailRental] = useState<Rental | null>(null)

  const load = useCallback(async () => {
    const b = profile?.role === 'admin' ? (branchId || null) : (profile?.branch_id || null)
    const [rms, rts, brs, pays, meals] = await Promise.all([
      db.list('rooms', b),
      db.list('rentals', b),
      db.list('branches'),
      db.list('rental_payments', b),
      db.list('meal_services', b)
    ])
    setRooms(rms)
    setRentals(rts)
    setBranches(brs)
    setPayments(pays)
    setMealServices(meals)
  }, [profile?.branch_id, profile?.role, branchId])
  useEffect(()=>{ load() }, [profile?.id, load])
  useSyncRefresh(load)

  const rentalById = useMemo(() => new Map(rentals.map(r => [r.id, r] as const)), [rentals])
  const roomById = useMemo(() => new Map(rooms.map(r => [r.id, r] as const)), [rooms])
  const branchById = useMemo(() => new Map(branches.map(b => [b.id, b] as const)), [branches])

  const effectivePayments = useMemo(() => buildEffectivePayments(rentals, payments), [rentals, payments])

  const revenue = useMemo(() => summarizeRevenue({
    rentals,
    effectivePayments,
    meals: mealServices,
    from: fromDate,
    to: toDate
  }), [rentals, effectivePayments, mealServices, fromDate, toDate])
  const trendTo = toDate || todayKey()
  const earliestRevenueDate = [
    ...revenue.countedPayments.map(payment => String(payment.paid_at || '').slice(0, 10)),
    ...revenue.countedMeals.map(meal => String(meal.service_date || '').slice(0, 10))
  ].filter(Boolean).sort()[0]
  const trendFrom = fromDate || (toDate ? earliestRevenueDate || trendTo : offsetDateKey(trendTo, -29))
  const trendDescription = fromDate || toDate
    ? t('By day or month · {from} to {to}', { from: trendFrom, to: trendTo })
    : t('Daily totals · last 30 days ({from} to {to})', { from: trendFrom, to: trendTo })
  const revenueTrend = useMemo(() => buildRevenueBuckets({
    payments: revenue.countedPayments,
    meals: revenue.countedMeals,
    from: trendFrom,
    to: trendTo
  }), [revenue.countedPayments, revenue.countedMeals, trendFrom, trendTo])

  const filtered = useMemo(() => rentals
    .filter(r => (status === 'all' || r.status === status) && inDateRange(r.check_in, fromDate, toDate))
    .sort((a,b)=>String(b.check_in||'').localeCompare(String(a.check_in||'')))
  , [rentals, status, fromDate, toDate])

  const ledger = useMemo(() => effectivePayments
    .filter(p => {
      const rental = rentalById.get(p.rental_id)
      return (status === 'all' || rental?.status === status) && inDateRange(p.paid_at, fromDate, toDate)
    })
    .sort((a,b)=>String(b.paid_at||'').localeCompare(String(a.paid_at||'')))
  , [effectivePayments, status, fromDate, toDate, rentalById])
  const paginationScope = `${branchId || ''}|${profile?.branch_id || ''}|${status}|${fromDate}|${toDate}`
  const rentalsPagination = usePagination(filtered, paginationScope)
  const ledgerPagination = usePagination(ledger, paginationScope)

  async function receipt(r:Rental) {
    try { await printRentalReceipt(r) }
    catch (error) { toast.error(userFacingError(error, 'Could not prepare the receipt. Try printing again.', 'Print rental receipt')) }
  }
  function label(id: string) {
    const room = roomById.get(id)
    const rental = rentalById.get(id)
    if (room) return t('Room {number}', { number: room.room_number })
    return rental?.customer_name || id
  }
  function exportRentals() {
    const rows: unknown[][] = [['Check-in','Guest','Phone','Room','Branch','Expected checkout','Actual checkout','Status','Total (ETB)','Payment method','Notes']]
    for (const r of filtered) rows.push([
      r.check_in, r.customer_name, r.customer_phone, roomById.get(r.room_id)?.room_number || '',
      branchById.get(r.branch_id)?.name || '', r.expected_check_out, r.actual_check_out || '', r.status,
      Number(r.total_amount||0).toFixed(2), r.payment_method, r.notes
    ])
    downloadCsv('hrm-rentals.csv', rows.map(row => row.map(csvCell).join(',')).join('\r\n'))
  }
  function exportPayments() {
    const rows: unknown[][] = [['Paid at','Guest','Room','Type','Method','Amount (ETB)','Status','Note']]
    for (const p of ledger) {
      const rental = rentalById.get(p.rental_id)
      rows.push([p.paid_at, rental?.customer_name || '', rental ? roomById.get(rental.room_id)?.room_number || '' : '',
        p.payment_type, p.payment_method, Number(p.amount||0).toFixed(2), rental?.status || '', p.note])
    }
    downloadCsv('hrm-payments.csv', rows.map(row => row.map(csvCell).join(',')).join('\r\n'))
  }
  async function recordPayment(e: React.FormEvent) {
    e.preventDefault(); setPaymentError('')
    const rental = rentalById.get(paymentForm.rental_id)
    const amount = Number(paymentForm.amount)
    if (!rental) { setPaymentError('Select a rental.'); return }
    if (!Number.isFinite(amount) || amount <= 0) { setPaymentError('Amount must be greater than 0.'); return }
    if (!paymentForm.paid_at) { setPaymentError('Payment date is required.'); return }
    try {
      await db.upsert('rental_payments', {
        id: createLocalId(),
        rental_id: rental.id,
        branch_id: rental.branch_id,
        receptionist_id: profile?.id || null,
        payment_type: 'top_up',
        amount,
        payment_method: paymentForm.payment_method,
        paid_at: asDateTime(paymentForm.paid_at),
        note: paymentForm.note.trim() || 'Additional payment'
      })
      setPaymentForm({ rental_id:'', amount:'', payment_method:'cash', paid_at:new Date().toISOString().slice(0,16), note:'' })
      setPaymentOpen(false)
      await load(); toast.success(t('Payment recorded (queued).'))
    } catch (err) { setPaymentError(userFacingError(err, 'Could not record this payment. Check the details and try again.', 'Record payment')) }
  }

  return (
    <LocalizedContent><Page>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader title="History & Revenue" description="Rental history, payments, extensions, and revenue reports." className="sm:hidden" />
        <div className="flex items-center gap-3"><BranchPicker /><Button onClick={()=>setPaymentOpen(true)} variant="primary"><Plus className="mr-2 h-4 w-4" />Record payment</Button></div>
      </div>
      <Card>
        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
            <span className="text-sm text-brand-muted">From</span>
            <Input type="date" value={fromDate} onChange={e=>setFromDate(e.target.value)} className="w-auto max-w-xs" />
            <span className="text-sm text-brand-muted">To</span>
            <Input type="date" value={toDate} onChange={e=>setToDate(e.target.value)} className="w-auto max-w-xs" />
            <span className="text-sm text-brand-muted">Status</span>
            <Select value={status} onChange={e=>setStatus(e.target.value)} className="w-auto max-w-xs">
              <option value="all">All</option>
              <option value="active">Active</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </Select>
          </div>
          <div className="flex gap-3 w-full sm:w-auto mt-3 sm:mt-0 sm:ml-auto">
            <Button variant="secondary" onClick={exportRentals}>Export rentals CSV</Button>
            <Button variant="secondary" onClick={exportPayments}>Export payments CSV</Button>
          </div>
        </div>
      </Card>

      <SlidingTabs tabs={visibleHistoryTabs} activeTab={activeTab} onChange={setActiveTab} ariaLabel="History sections" idPrefix="history">
        {activeTab === 'revenue' && profile?.role === 'admin' && (
          <RevenuePanel summary={revenue} points={revenueTrend} description={trendDescription} />
        )}

        {activeTab === 'rentals' && (
          <RentalHistoryPanel
            count={filtered.length}
            roomById={roomById}
            pagination={rentalsPagination}
            onExport={exportRentals}
            onDetails={setDetailRental}
            onReceipt={receipt}
          />
        )}

        {activeTab === 'payments' && (
          <PaymentLedgerPanel
            count={ledger.length}
            pagination={ledgerPagination}
            rentalById={rentalById}
            label={label}
            onExport={exportPayments}
          />
        )}
      </SlidingTabs>

      <Modal open={paymentOpen} onClose={()=>setPaymentOpen(false)} title="Record payment" description="Add an additional payment to a guest ledger." size="lg">
        <form onSubmit={recordPayment} className="grid gap-4">
          <Select
            value={paymentForm.rental_id}
            onChange={e=>setPaymentForm({...paymentForm,rental_id:e.target.value})}
            required
          >
            <option value="">Select rental</option>
            {rentals.filter(r=>r.status!=='cancelled').map(r => (
              <option key={r.id} value={r.id}>{r.customer_name} — {roomById.get(r.room_id)?.room_number || '?'}</option>
            ))}
          </Select>
          <Input
            placeholder="Amount"
            type="number"
            min="0"
            step="0.01"
            value={paymentForm.amount}
            onChange={e=>setPaymentForm({...paymentForm,amount:e.target.value})}
            required
          />
          <Select value={paymentForm.payment_method} onChange={e=>setPaymentForm({...paymentForm,payment_method:e.target.value as PaymentMethod})}>
            <option value="cash">Cash</option>
            <option value="transfer">Transfer</option>
          </Select>
          <Input
            type="datetime-local"
            value={paymentForm.paid_at}
            onChange={e=>setPaymentForm({...paymentForm,paid_at:e.target.value})}
            required
          />
          <Input
            placeholder="Note (optional)"
            value={paymentForm.note}
            onChange={e=>setPaymentForm({...paymentForm,note:e.target.value})}
          />
          <div className="flex justify-end gap-3 border-t border-brand-line pt-5">
            <Button type="button" variant="secondary" onClick={()=>setPaymentOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Record payment</Button>
          </div>
        </form>
        {paymentError && <div className="mt-3 text-xs text-brand-danger">{paymentError}</div>}
      </Modal>
      <RentalDetailsModal
        rental={detailRental}
        roomNumber={detailRental ? roomById.get(detailRental.room_id)?.room_number : undefined}
        onClose={()=>setDetailRental(null)}
      />
    </Page></LocalizedContent>
  )
}

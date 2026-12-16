import { useEffect, useMemo, useState } from 'react'
import { BarChart3, CreditCard, History, Plus } from 'lucide-react'
import { db } from '../lib/db'
import { useSyncRefresh } from '../lib/useSyncRefresh'
import { useAuth } from '../context/AuthContext'
import { useBranch } from '../context/BranchContext'
import { BranchPicker } from '../components/BranchPicker'
import { printRentalReceipt } from '../lib/receipt'
import { buildEffectivePayments, inDateRange, summarizeRevenue } from '../lib/revenue'
import { Page, PageHeader, Card, Button, Input, Select, Badge, StatCard, Modal, SlidingTabs } from '../components/ui'

type Rental = any
type Payment = any
const historyTabs = [
  { id:'rentals', label:'Rentals', icon:<History className="h-4 w-4" /> },
  { id:'payments', label:'Payments', icon:<CreditCard className="h-4 w-4" /> },
  { id:'revenue', label:'Revenue', icon:<BarChart3 className="h-4 w-4" /> }
] as const

function newId() {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`
}
function csvCell(value: any) {
  const s = value === null || value === undefined ? '' : String(value)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
function downloadCsv(filename: string, rows: any[][]) {
  const csv = rows.map(row => row.map(csvCell).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
function asDateTime(value: string) {
  return value.includes('T') ? value.replace('T', ' ') + ':00' : value
}

export function HistoryPage() {
  const { profile } = useAuth()
  const { branchId } = useBranch()
  const [rentals, setRentals] = useState<Rental[]>([])
  const [rooms, setRooms] = useState<any[]>([])
  const [branches, setBranches] = useState<any[]>([])
  const [payments, setPayments] = useState<Payment[]>([])
  const [mealServices, setMealServices] = useState<any[]>([])
  const [activeTab, setActiveTab] = useState<'rentals'|'payments'|'revenue'>('rentals')
  const [status, setStatus] = useState('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [msg, setMsg] = useState('')
  const [paymentForm, setPaymentForm] = useState({ rental_id:'', amount:'', payment_method:'cash', paid_at:new Date().toISOString().slice(0,16), note:'' })
  const [paymentError, setPaymentError] = useState('')
  const [paymentOpen, setPaymentOpen] = useState(false)

  async function load() {
    const b = profile?.role === 'admin' ? (branchId || null) : (profile?.branch_id || null)
    const [rms, rts, brs, pays, meals] = await Promise.all([
      db.list('rooms', b),
      db.list('rentals', b),
      db.list('branches'),
      db.list('rental_payments', b),
      db.list('meal_services', b)
    ])
    setRooms(rms as any[])
    setRentals(rts as any[])
    setBranches(brs as any[])
    setPayments(pays as any[])
    setMealServices(meals as any[])
  }
  useEffect(()=>{ load() }, [profile?.id, branchId])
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
  const { roomTotal, mealTotal, checkInTotal, extensionTotal, topUpTotal, cash, transfer } = revenue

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

  async function receipt(r:any) { await printRentalReceipt(r) }
  function label(id: string) {
    const room = roomById.get(id)
    const rental = rentalById.get(id)
    if (room) return `Room ${room.room_number}`
    return rental?.customer_name || id
  }
  function exportRentals() {
    const rows: any[][] = [['Check-in','Guest','Phone','Room','Branch','Expected checkout','Actual checkout','Status','Total (ETB)','Payment method','Notes']]
    for (const r of filtered) rows.push([
      r.check_in, r.customer_name, r.customer_phone, roomById.get(r.room_id)?.room_number || '',
      branchById.get(r.branch_id)?.name || '', r.expected_check_out, r.actual_check_out || '', r.status,
      Number(r.total_amount||0).toFixed(2), r.payment_method, r.notes
    ])
    downloadCsv('hrm-rentals.csv', rows)
  }
  function exportPayments() {
    const rows: any[][] = [['Paid at','Guest','Room','Type','Method','Amount (ETB)','Status','Note']]
    for (const p of ledger) {
      const rental = rentalById.get(p.rental_id)
      rows.push([p.paid_at, rental?.customer_name || '', roomById.get(rental?.room_id)?.room_number || '',
        p.payment_type, p.payment_method, Number(p.amount||0).toFixed(2), rental?.status || '', p.note])
    }
    downloadCsv('hrm-payments.csv', rows)
  }
  async function recordPayment(e: React.FormEvent) {
    e.preventDefault(); setMsg(''); setPaymentError('')
    const rental = rentalById.get(paymentForm.rental_id)
    const amount = Number(paymentForm.amount)
    if (!rental) { setPaymentError('Select a rental.'); return }
    if (!Number.isFinite(amount) || amount <= 0) { setPaymentError('Amount must be greater than 0.'); return }
    if (!paymentForm.paid_at) { setPaymentError('Payment date is required.'); return }
    try {
      await db.upsert('rental_payments', {
        id: newId(),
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
      await load(); setMsg('Payment recorded (queued).')
    } catch (err:any) { setPaymentError('Record payment failed: ' + (err?.message || String(err))) }
  }

  return (
    <Page>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader title="History & Revenue" description="Rental history, payments, extensions, and revenue reports." />
        <div className="flex items-center gap-3"><BranchPicker /><Button onClick={()=>setPaymentOpen(true)} variant="primary"><Plus className="mr-2 h-4 w-4" />Record payment</Button></div>
      </div>
      {msg && <Card>{msg}</Card>}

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

      <SlidingTabs tabs={historyTabs} activeTab={activeTab} onChange={setActiveTab} ariaLabel="History sections" idPrefix="history">
        {activeTab === 'revenue' && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard label="Total revenue" value={'ETB ' + revenue.total.toFixed(2)} />
            <StatCard label="Room payments" value={'ETB ' + roomTotal.toFixed(2)} />
            <StatCard label="Meal revenue" value={'ETB ' + mealTotal.toFixed(2)} />
            <StatCard label="Check-in payments" value={'ETB ' + checkInTotal.toFixed(2)} />
            <StatCard label="Extensions" value={'ETB ' + (extensionTotal + topUpTotal).toFixed(2)} />
            <StatCard label="Cash / Transfer" value={'ETB ' + cash.toFixed(2) + ' / ' + transfer.toFixed(2)} />
          </div>
        )}

        {activeTab === 'rentals' && (
          <Card>
            <div className="mb-3 flex items-center justify-between gap-3">
              <PageHeader title="Rentals" description={`(${filtered.length})`} />
              <Button variant="secondary" onClick={exportRentals}>Export rentals CSV</Button>
            </div>
            <div className="divide-y divide-brand-line">
              {filtered.map((r:any)=> {
                const room = roomById.get(r.room_id)
                return (
                  <div key={r.id} className="flex flex-col gap-2 p-3 last:border-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-brand-text">{r.customer_name}</span>
                      <span className="text-brand-muted">Room {room?.room_number || '?'}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-sm text-brand-muted">
                      <span>In: {(r.check_in||'').replace('T',' ')}</span>
                      <span>Out: {(r.actual_check_out||r.expected_check_out||'').replace('T',' ')}</span>
                      <span>ETB {Number(r.total_amount||0).toFixed(2)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <Badge variant={r.status==='cancelled' ? 'danger' : r.status==='active' ? 'success' : 'default'}>{r.status}</Badge>
                      <Button size="sm" onClick={()=>receipt(r)}>Receipt</Button>
                    </div>
                  </div>
                )
              })}
              {!filtered.length && <div className="p-3 text-brand-muted">No rentals found.</div>}
            </div>
          </Card>
        )}

        {activeTab === 'payments' && (
          <Card>
            <div className="mb-3 flex items-center justify-between gap-3">
              <PageHeader title="Payment & extension ledger" description={`(${ledger.length})`} />
              <Button variant="secondary" onClick={exportPayments}>Export payments CSV</Button>
            </div>
            <div className="divide-y divide-brand-line">
              {ledger.map((p:Payment)=> {
                const rental = rentalById.get(p.rental_id)
                return (
                  <div key={p.id} className="flex flex-col gap-2 p-3 last:border-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-brand-muted text-sm">{String(p.paid_at||'').replace('T',' ').slice(0,16)}</span>
                      <span className="text-brand-text">{rental?.customer_name || label(p.rental_id)}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-sm text-brand-muted">
                      <span>{p.payment_type}</span>
                      <span>{p.payment_method}</span>
                      <span>ETB {Number(p.amount||0).toFixed(2)}</span>
                    </div>
                    <span className="text-brand-muted text-sm">{p.note || '-'}</span>
                  </div>
                )
              })}
              {!ledger.length && <div className="p-3 text-brand-muted">No payments found.</div>}
            </div>
          </Card>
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
          <Select value={paymentForm.payment_method} onChange={e=>setPaymentForm({...paymentForm,payment_method:e.target.value})}>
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
    </Page>
  )
}

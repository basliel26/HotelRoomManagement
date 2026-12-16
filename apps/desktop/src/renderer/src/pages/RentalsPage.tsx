import { useEffect, useMemo, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import { db } from '../lib/db'
import { useSyncRefresh } from '../lib/useSyncRefresh'
import { useAuth } from '../context/AuthContext'
import { useBranch } from '../context/BranchContext'
import { BranchPicker } from '../components/BranchPicker'
import { calcTotal, nightsBetween } from '@hrm/domain'
import { printRentalReceipt } from '../lib/receipt'
import { idCaptureApi, idScanQueueApi, getIdScanUrl, uploadIdScan, type CapturedIdScan, type IdScanSide } from '../lib/idScans'
import { Page, PageHeader, Card, Button, Input, Select, Textarea, Dialog, Modal, ConfirmDialog } from '../components/ui'

type Room = { id:string; room_number:string; room_type_id:string; branch_id:string }
type RoomType = { id:string; name:string; base_price:number }
type Rental = any
type CaptureStatus = { adb:boolean; version:string; devices:string[]; companion:boolean; error:string | null }

function newDraftId() {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`
}
function parseLocal(value: string) {
  if (!value) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}
function startOfDay(d: Date) { const x = new Date(d); x.setHours(0,0,0,0); return x }
function sameDay(a: Date, b: Date) { return a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate() }
function formatDateTime(value: string) {
  const d = parseLocal(value); if (!d) return ''
  const pad = (n:number)=>String(n).padStart(2,'0')
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function RentalsPage() {
  const { profile } = useAuth()
  const { branchId } = useBranch()
  const [rooms, setRooms] = useState<Room[]>([])
  const [types, setTypes] = useState<RoomType[]>([])
  const [rentals, setRentals] = useState<Rental[]>([])
  const [createOpen, setCreateOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [branches, setBranches] = useState<any[]>([])
  const [msg, setMsg] = useState('')
  const [cancelTarget, setCancelTarget] = useState<Rental | null>(null)
  const [form, setForm] = useState({ room_id:'', customer_name:'', customer_phone:'', customer_id_number:'', check_in:'', expected_check_out:'', daily_rate:'', payment_method:'cash', notes:'' })
  const [formErrors, setFormErrors] = useState<Record<string,string>>({})
  const [extendFor, setExtendFor] = useState<Rental | null>(null)
  const [extendForm, setExtendForm] = useState({ new_check_out:'', additional_payment:'0', payment_method:'cash' })
  const [extendError, setExtendError] = useState('')
  const [scanRental, setScanRental] = useState<Rental | null>(null)
  const [scanUrls, setScanUrls] = useState<Record<IdScanSide, string | null>>({ front:null, back:null })
  const [busyScan, setBusyScan] = useState(false)
  const [draftId, setDraftId] = useState(newDraftId)
  const [captures, setCaptures] = useState<Record<IdScanSide, CapturedIdScan | null>>({ front:null, back:null })
  const [captureBusy, setCaptureBusy] = useState<IdScanSide | null>(null)
  const [captureStatus, setCaptureStatus] = useState<CaptureStatus | null>(null)

  async function refreshCaptureStatus() {
    try { setCaptureStatus(await idCaptureApi.status() as CaptureStatus) }
    catch { setCaptureStatus({ adb:false, version:'', devices:[], companion:false, error:'Unable to check phone camera status.' }) }
  }
  useEffect(()=>{ refreshCaptureStatus() }, [])

  async function captureFor(side: IdScanSide) {
    setMsg(''); setCaptureBusy(side)
    try {
      const captured = await idCaptureApi.capture(side, draftId) as CapturedIdScan
      setCaptures(prev => ({ ...prev, [side]: captured }))
      setMsg(`${side === 'front' ? 'Front' : 'Back'} ID captured. It will upload on the next sync after check-in.`)
    } catch (err:any) {
      setMsg('Phone capture failed: ' + (err?.message || String(err)))
      await refreshCaptureStatus()
    } finally { setCaptureBusy(null) }
  }

  async function autoCheckoutOverdue(list: any[]) {
    const now = new Date()
    if (now.getHours() < 12) return false
    const overdue = list.filter(r => r.status === 'active' && r.expected_check_out && new Date(r.expected_check_out) <= now)
    for (const r of overdue) {
      await db.upsert('rentals', { ...r, status: 'completed', actual_check_out: r.expected_check_out, notes: (r.notes || '') + (r.notes ? ' ' : '') + '[auto-checkout]' })
    }
    return overdue.length > 0
  }

  async function load() {
    const b = profile?.role === 'admin' ? (branchId || null) : (profile?.branch_id || null)
    const [rms, tps, rts, brs] = await Promise.all([
      db.list('rooms', b), db.list('room_types', b), db.list('rentals', b), db.list('branches')
    ])
    const changed = await autoCheckoutOverdue(rts as any[])
    if (changed) {
      const rts2 = await db.list('rentals', b)
      setRooms(rms as any); setTypes(tps as any); setRentals(rts2 as any); setBranches(brs as any[])
      return
    }
    setRooms(rms as any); setTypes(tps as any); setRentals(rts as any); setBranches(brs as any[])
  }
  useEffect(()=>{ load() }, [profile?.id, branchId])
  useSyncRefresh(load)

  const active = useMemo(()=>rentals.filter((r:any)=>r.status==='active'), [rentals])
  const filteredActive = useMemo(() => active.filter((r:any) =>
    `${r.customer_name} ${r.customer_phone} ${rooms.find(room => room.id === r.room_id)?.room_number || ''}`.toLowerCase().includes(search.toLowerCase())
  ), [active, rooms, search])
  const occupied = new Set(active.map((r:any)=>r.room_id))
  const availableRooms = rooms.filter(r => !occupied.has(r.id))

  function onRoomChange(roomId:string) {
    const room = rooms.find(r=>r.id===roomId)
    const type = types.find(t=>t.id===room?.room_type_id)
    setForm(f => ({...f, room_id: roomId, daily_rate: f.daily_rate || (type ? String(type.base_price) : '')}))
  }

  const today = new Date().toISOString().slice(0,16)
  const total = (form.daily_rate && form.check_in && form.expected_check_out)
    ? calcTotal(Number(form.daily_rate), form.check_in, form.expected_check_out) : 0

  function validateCreate() {
    const errs: Record<string,string> = {}
    const room = rooms.find(r=>r.id===form.room_id)
    const bid = room?.branch_id || branchId || profile?.branch_id || ''
    if (!profile) errs.form = 'Not signed in.'
    if (!form.room_id || !room) errs.room_id = 'Select an available room.'
    if (!bid) errs.room_id = 'Branch is required.'
    if (profile?.role !== 'admin' && bid && profile?.branch_id && bid !== profile.branch_id) errs.room_id = 'You can only create rentals for your branch.'
    if (room && active.some((r:any)=>r.room_id === room.id)) errs.room_id = 'This room already has an active rental.'
    if (!form.customer_name.trim()) errs.customer_name = 'Guest name is required.'
    const checkIn = parseLocal(form.check_in)
    const expected = parseLocal(form.expected_check_out)
    const now = new Date()
    if (!form.check_in) errs.check_in = 'Check-in date/time is required.'
    else if (!checkIn) errs.check_in = 'Check-in date/time is invalid.'
    else {
      const day = startOfDay(checkIn)
      const todayStart = startOfDay(now)
      const maxFuture = new Date(todayStart); maxFuture.setDate(maxFuture.getDate() + 30)
      if (day < todayStart && !sameDay(checkIn, now)) errs.check_in = 'Check-in cannot be in the past (except today).'
      if (day > maxFuture) errs.check_in = 'Check-in cannot be more than 30 days in the future.'
    }
    if (!form.expected_check_out) errs.expected_check_out = 'Expected checkout date/time is required.'
    else if (!expected) errs.expected_check_out = 'Expected checkout date/time is invalid.'
    if (checkIn && expected) {
      if (expected <= checkIn) errs.expected_check_out = 'Expected checkout must be after check-in.'
      const nights = nightsBetween(checkIn.toISOString(), expected.toISOString())
      if (nights > 60) errs.expected_check_out = 'Stay cannot exceed 60 nights.'
    }
    const daily = Number(form.daily_rate)
    if (form.daily_rate === '') errs.daily_rate = 'Daily rate is required.'
    else if (!Number.isFinite(daily) || daily < 0) errs.daily_rate = 'Daily rate must be 0 or more.'
    if (!['cash','transfer'].includes(form.payment_method)) errs.payment_method = 'Select a valid payment method.'
    return { errs, room, checkIn, expected, daily }
  }

  async function createRental(e:React.FormEvent) {
    e.preventDefault(); setMsg(''); setFormErrors({})
    const { errs, room, checkIn, expected, daily } = validateCreate()
    if (Object.keys(errs).length) { setFormErrors(errs); setMsg('Please fix the highlighted fields.'); return }
    if (!profile || !room || !checkIn || !expected) return
    const bid = room.branch_id || branchId || profile.branch_id || ''
    const checkInStr = form.check_in.replace('T',' ') + ':00'
    const expectedStr = form.expected_check_out.replace('T',' ') + ':00'
    const totalAmt = calcTotal(daily, checkInStr, expectedStr)
    const payload = {
      id: draftId,
      room_id: room.id,
      receptionist_id: profile.id,
      branch_id: bid,
      customer_name: form.customer_name.trim(),
      customer_phone: form.customer_phone.trim(),
      customer_id_number: form.customer_id_number.trim(),
      customer_id_scan_front: '',
      customer_id_scan_back: '',
      check_in: checkInStr,
      expected_check_out: expectedStr,
      actual_check_out: null,
      daily_rate: daily,
      total_amount: totalAmt,
      payment_method: form.payment_method,
      status: 'active',
      notes: form.notes
    }
    try {
      await db.upsert('rentals', payload)
      if (totalAmt > 0) {
        await db.upsert('rental_payments', {
          id: newDraftId(),
          rental_id: draftId,
          branch_id: bid,
          receptionist_id: profile.id,
          payment_type: 'check_in',
          amount: totalAmt,
          payment_method: form.payment_method,
          paid_at: checkInStr,
          note: 'Check-in payment'
        })
      }
      const sides: IdScanSide[] = ['front','back']
      let queued = 0
      for (const side of sides) {
        const captured = captures[side]
        if (!captured) continue
        await idScanQueueApi.queue(bid, draftId, side, captured.localPath)
        queued++
      }
      setForm({ room_id:'', customer_name:'', customer_phone:'', customer_id_number:'', check_in:'', expected_check_out:'', daily_rate:'', payment_method:'cash', notes:'' })
      setFormErrors({})
      setDraftId(newDraftId())
      setCaptures({ front:null, back:null })
      setCreateOpen(false)
      await load(); setMsg('Checked in (queued). ' + nightsBetween(checkInStr, expectedStr) + ' night(s), ETB ' + totalAmt + '.' + (queued ? ` ${queued} ID scan(s) queued for upload.` : ''))
    } catch (err:any) { setMsg('Check-in failed: ' + (err?.message || String(err))) }
  }

  async function checkout(r:any) {
    try {
      await db.upsert('rentals', { ...r, status:'completed', actual_check_out: new Date().toISOString() })
      await load(); setMsg('Checked out (queued).')
    } catch (err:any) { setMsg('Checkout failed: ' + (err?.message || String(err))) }
  }
  async function confirmCancel() {
    if (!cancelTarget) return
    try {
      await db.upsert('rentals', { ...cancelTarget, status:'cancelled', actual_check_out: new Date().toISOString() })
      await load(); setMsg('Rental cancelled (queued).')
    } catch (err:any) {
      throw new Error('Cancel failed: ' + (err?.message || String(err)))
    }
  }
  function openExtend(r:any) {
    setExtendFor(r)
    setExtendError('')
    setExtendForm({ new_check_out: r.expected_check_out?.slice(0,16) || today, additional_payment:'0', payment_method:r.payment_method || 'cash' })
  }
  function validateExtend() {
    if (!extendFor) return 'No rental selected.'
    const next = parseLocal(extendForm.new_check_out)
    const current = parseLocal(extendFor.expected_check_out)
    if (!extendForm.new_check_out) return 'New checkout date/time is required.'
    if (!next) return 'New checkout date/time is invalid.'
    if (!current) return 'Current checkout date is invalid.'
    if (next <= current) return `New checkout must be after current checkout (${formatDateTime(extendFor.expected_check_out)}).`
    const nights = nightsBetween(extendFor.check_in, extendForm.new_check_out.replace('T',' ') + ':00')
    if (nights > 60) return 'Total stay cannot exceed 60 nights.'
    const additional = Number(extendForm.additional_payment || 0)
    if (!Number.isFinite(additional) || additional < 0) return 'Additional payment must be 0 or more.'
    if (!['cash','transfer'].includes(extendForm.payment_method)) return 'Select a valid payment method.'
    return ''
  }
  async function saveExtend() {
    if (!extendFor) return
    const err = validateExtend()
    if (err) { setExtendError(err); return }
    const nextDate = extendForm.new_check_out.replace('T',' ') + ':00'
    const additional = Number(extendForm.additional_payment || 0)
    try {
      await db.upsert('rentals', { ...extendFor, expected_check_out: nextDate, total_amount: Number(extendFor.total_amount||0)+additional, payment_method: extendForm.payment_method })
      if (additional > 0) {
        await db.upsert('rental_payments', {
          id: newDraftId(),
          rental_id: extendFor.id,
          branch_id: extendFor.branch_id,
          receptionist_id: profile?.id || null,
          payment_type: 'extension',
          amount: additional,
          payment_method: extendForm.payment_method,
          paid_at: new Date().toISOString(),
          note: `Extended to ${nextDate}`
        })
      }
      setExtendFor(null); setExtendError(''); await load(); setMsg('Stay extended (queued).')
    } catch (err:any) { setExtendError('Extend failed: ' + (err?.message || String(err))) }
  }
  async function receipt(r:any) { await printRentalReceipt(r) }
  async function openScans(r:any) {
    setScanRental(r)
    setScanUrls({
      front: await getIdScanUrl(r.customer_id_scan_front),
      back: await getIdScanUrl(r.customer_id_scan_back)
    })
  }
  async function uploadScan(r:any, side:IdScanSide, e:React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setBusyScan(true); setMsg('')
    try {
      const path = await uploadIdScan(r.branch_id, r.id, side, file)
      await db.upsert('rentals', { ...r, [side === 'front' ? 'customer_id_scan_front' : 'customer_id_scan_back']: path })
      const url = await getIdScanUrl(path)
      setScanUrls(prev => ({ ...prev, [side]: url }))
      await load(); setMsg('ID scan uploaded.')
    } catch (err:any) { setMsg('ID upload failed: ' + (err.message || String(err))) }
    setBusyScan(false)
    e.target.value = ''
  }

  return (
    <Page>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader title="Reservations" description="Check-in, checkout, extend and manage guest stays." />
        <div className="flex items-center gap-3"><BranchPicker /><Button onClick={()=>setCreateOpen(true)} variant="primary"><Plus className="mr-2 h-4 w-4" />New check-in</Button></div>
      </div>
      {msg && <Card>{msg}</Card>}
      <div className="grid grid-cols-1 gap-6">
        <Modal open={createOpen} onClose={()=>setCreateOpen(false)} title="New check-in" description="Register the guest and assign an available room." size="lg">
            <form onSubmit={createRental} className="grid gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-sm text-brand-muted">Room</span>
                <Select
                  value={form.room_id}
                  onChange={e=>{ onRoomChange(e.target.value); setFormErrors(p=>({...p,room_id:''})) }}
                  required
                  className={`border-brand-line ${formErrors.room_id ? 'border-red-500' : ''} focus:border-brand-accent focus:ring-1 focus:ring-brand-accent`}
                >
                  <option value="">Select available room</option>
                  {availableRooms.map(r => <option key={r.id} value={r.id}>Room {r.room_number}</option>)}
                </Select>
                {formErrors.room_id && <p className="text-xs text-red-400">{formErrors.room_id}</p>}
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-sm text-brand-muted">Guest name</span>
                <Input
                  placeholder="Guest name"
                  value={form.customer_name}
                  onChange={e=>{ setForm({...form,customer_name:e.target.value}); setFormErrors(p=>({...p,customer_name:''})) }}
                  required
                  className={`border-brand-line ${formErrors.customer_name ? 'border-red-500' : ''} focus:border-brand-accent focus:ring-1 focus:ring-brand-accent`}
                />
                {formErrors.customer_name && <p className="text-xs text-red-400">{formErrors.customer_name}</p>}
              </div>
              <Input placeholder="Phone" value={form.customer_phone} onChange={e=>setForm({...form,customer_phone:e.target.value})} />
              <Input placeholder="ID number (optional)" value={form.customer_id_number} onChange={e=>setForm({...form,customer_id_number:e.target.value})} />
              <div className="p-3 border border-brand-line rounded-lg bg-brand-panel2">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-xs text-brand-muted">Phone camera ID scans</span>
                  <span className={`text-xs font-medium ${captureStatus?.companion ? 'text-green-400' : 'text-red-400'}`}>
                    {captureStatus?.companion ? 'Companion ready' : (captureStatus?.error || 'Companion app not connected')}
                  </span>
                </div>
                <div className="flex gap-3 mb-3">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={!captureStatus?.companion || captureBusy !== null}
                    onClick={()=>captureFor('front')}
                  >
                    {captureBusy === 'front' ? 'Capturing...' : 'Capture front'}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={!captureStatus?.companion || captureBusy !== null}
                    onClick={()=>captureFor('back')}
                  >
                    {captureBusy === 'back' ? 'Capturing...' : 'Capture back'}
                  </Button>
                  <Button type="button" variant="secondary" size="sm" onClick={refreshCaptureStatus}>Refresh</Button>
                </div>
                {(captures.front || captures.back) && (
                  <div className="flex gap-3 flex-wrap mb-3">
                    {captures.front && <img src={captures.front.dataUrl} alt="Front ID preview" className="w-24 h-16 object-cover border border-brand-line rounded" />}
                    {captures.back && <img src={captures.back.dataUrl} alt="Back ID preview" className="w-24 h-16 object-cover border border-brand-line rounded" />}
                  </div>
                )}
                <p className="text-xs text-brand-muted">Connect phone via USB, enable ADB debugging, and open the companion app to enable capture.</p>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-sm text-brand-muted">Check-in</span>
                <Input
                  type="datetime-local"
                  value={form.check_in}
                  onChange={e=>{ setForm({...form,check_in:e.target.value}); setFormErrors(p=>({...p,check_in:''})) }}
                  required
                  className={`border-brand-line ${formErrors.check_in ? 'border-red-500' : ''} focus:border-brand-accent focus:ring-1 focus:ring-brand-accent`}
                />
                {formErrors.check_in && <p className="text-xs text-red-400">{formErrors.check_in}</p>}
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-sm text-brand-muted">Expected checkout</span>
                <Input
                  type="datetime-local"
                  value={form.expected_check_out}
                  onChange={e=>{ setForm({...form,expected_check_out:e.target.value}); setFormErrors(p=>({...p,expected_check_out:''})) }}
                  required
                  className={`border-brand-line ${formErrors.expected_check_out ? 'border-red-500' : ''} focus:border-brand-accent focus:ring-1 focus:ring-brand-accent`}
                />
                {formErrors.expected_check_out && <p className="text-xs text-red-400">{formErrors.expected_check_out}</p>}
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-sm text-brand-muted">Daily rate</span>
                <Input
                  placeholder="Daily rate"
                  type="number"
                  min="0"
                  value={form.daily_rate}
                  onChange={e=>{ setForm({...form,daily_rate:e.target.value}); setFormErrors(p=>({...p,daily_rate:''})) }}
                  required
                  className={`border-brand-line ${formErrors.daily_rate ? 'border-red-500' : ''} focus:border-brand-accent focus:ring-1 focus:ring-brand-accent`}
                />
                {formErrors.daily_rate && <p className="text-xs text-red-400">{formErrors.daily_rate}</p>}
              </div>
              <Select value={form.payment_method} onChange={e=>setForm({...form,payment_method:e.target.value})}>
                <option value="cash">Cash</option>
                <option value="transfer">Transfer</option>
              </Select>
              <Textarea placeholder="Notes" value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} />
              <p className="text-sm text-brand-muted">Total: ETB {total}</p>
              <div className="flex justify-end gap-3 border-t border-brand-line pt-5">
                <Button type="button" variant="secondary" onClick={()=>setCreateOpen(false)}>Cancel</Button>
                <Button type="submit" variant="primary">Check in guest</Button>
              </div>
            </form>
        </Modal>
        <div>
          <Card className="p-0 overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-brand-line px-5 py-4 sm:flex-row sm:items-center">
              <PageHeader title="Active rentals" description={`${filteredActive.length} active guests`} />
              <div className="relative w-full max-w-md sm:ml-auto">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
                <Input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search guest or room" className="pl-10" />
              </div>
            </div>
            <div className="divide-y divide-brand-line">
              {filteredActive.map((r:any) => {
                const room = rooms.find(x=>x.id===r.room_id)
                return (
                  <div key={r.id} className="flex flex-col gap-3 px-5 py-5 hover:bg-brand-bg/60 lg:flex-row lg:items-center">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-sm font-bold text-brand-accent">{room?.room_number || '?'}</div>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-brand-text">{r.customer_name}</div>
                      <div className="mt-1 text-sm text-brand-muted">Room {room?.room_number || '?'} • In {(r.check_in||'').replace('T',' ').slice(0,16)} • Out {(r.expected_check_out||'').replace('T',' ').slice(0,16)}</div>
                    </div>
                    <div className="text-sm font-semibold text-brand-text">ETB {Number(r.total_amount||0).toFixed(2)}</div>
                    <div className="flex gap-2 flex-wrap">
                      <Button size="sm" variant="primary" onClick={()=>checkout(r)}>Checkout</Button>
                      <Button size="sm" variant="secondary" onClick={()=>openExtend(r)}>Extend</Button>
                      <Button size="sm" variant="secondary" onClick={()=>openScans(r)}>ID scan</Button>
                      <Button size="sm" variant="secondary" onClick={()=>receipt(r)}>Receipt</Button>
                      <Button size="sm" variant="danger" onClick={()=>setCancelTarget(r)}>Cancel</Button>
                    </div>
                  </div>
                )
              })}
              {!filteredActive.length && <div className="p-10 text-center text-sm text-brand-muted">{search ? 'No active guests match your search.' : 'No active rentals.'}</div>}
            </div>
          </Card>
        </div>
      </div>

      {extendFor && (
        <Dialog open={!!extendFor} onClose={()=>setExtendFor(null)}>
          <PageHeader title="Extend stay" />
          <div className="text-sm text-brand-muted mb-3">{extendFor?.customer_name}</div>
          <div className="text-sm text-brand-muted mb-3">Current checkout: {formatDateTime(extendFor?.expected_check_out) || '-'}</div>
          <div className="flex flex-col gap-1">
            <span className="text-sm text-brand-muted">New checkout</span>
            <Input
              type="datetime-local"
              value={extendForm.new_check_out}
              onChange={e=>{ setExtendForm({...extendForm,new_check_out:e.target.value}); setExtendError('') }}
              className={`border-brand-line ${extendError ? 'border-red-500' : ''} focus:border-brand-accent focus:ring-1 focus:ring-brand-accent`}
            />
            {extendError && <p className="text-xs text-red-400">{extendError}</p>}
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-sm text-brand-muted">Additional payment</span>
            <Input type="number" min="0" value={extendForm.additional_payment} onChange={e=>setExtendForm({...extendForm,additional_payment:e.target.value})} />
          </div>
          <Select value={extendForm.payment_method} onChange={e=>setExtendForm({...extendForm,payment_method:e.target.value})}>
            <option value="cash">Cash</option>
            <option value="transfer">Transfer</option>
          </Select>
          <div className="flex gap-3 justify-end mt-4">
            <Button type="button" variant="primary" onClick={saveExtend}>Save extension</Button>
          </div>
        </Dialog>
      )}

      {scanRental && (
        <Dialog open={!!scanRental} onClose={()=>setScanRental(null)}>
          <PageHeader title="ID scans" />
          <div className="text-sm text-brand-muted mb-4">{scanRental?.customer_name}</div>
          {['front','back'].map((side) => {
            const url = scanUrls[side as IdScanSide]
            return (
              <div key={side} className="flex flex-col gap-2 mb-3 last:mb-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-brand-muted">{side === 'front' ? 'Front' : 'Back'}</span>
                </div>
                <input
                  type="file"
                  accept="image/*"
                  onChange={e=>uploadScan(scanRental!, side as IdScanSide, e)}
                  disabled={busyScan}
                  className="block w-full text-sm text-brand-muted file:mr-4 file:py-2 file:px-4 file:rounded-button file:border-0 file:text-brand-text file:bg-brand-accent hover:file:bg-brand-accent2 disabled:opacity-50"
                />
                {url && (
                  <div className="flex items-center gap-3">
                    <a href={url} target="_blank" rel="noopener noreferrer" className="text-brand-accent underline text-sm">View {side === 'front' ? 'front' : 'back'}</a>
                    <Button size="sm" variant="secondary" onClick={()=>window.open(url, '_blank')} disabled={busyScan}>Open</Button>
                  </div>
                )}
              </div>
            )
          })}
        </Dialog>
      )}
      <ConfirmDialog
        open={!!cancelTarget}
        onClose={()=>setCancelTarget(null)}
        onConfirm={confirmCancel}
        title="Cancel reservation?"
        description={cancelTarget ? `Cancel the reservation for ${cancelTarget.customer_name}? The room will become available again.` : ''}
        confirmLabel="Cancel reservation"
        confirmingLabel="Cancelling..."
      />
    </Page>
  )
}

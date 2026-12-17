import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CalendarDays, Eye, FileText, Plus, Search, XCircle } from 'lucide-react'
import { db } from '../lib/db'
import { createLocalId } from '../lib/id'
import { useSyncRefresh } from '../lib/useSyncRefresh'
import { useAuth } from '../context/AuthContext'
import { useBranch } from '../context/BranchContext'
import { BranchPicker } from '../components/BranchPicker'
import { RentalCheckInDialog, type RentalCaptureStatus, type RentalFormValues } from '../components/RentalCheckInDialog'
import { RentalDetailsModal } from '../components/RentalDetailsModal'
import { RentalExtensionDialog, type RentalExtensionForm } from '../components/RentalExtensionDialog'
import { RentalScansDialog } from '../components/RentalScansDialog'
import { calcTotal, nightsBetween } from '@hrm/domain'
import type { Rental, Room, RoomType } from '@hrm/domain'
import { printRentalReceipt } from '../lib/receipt'
import { idCaptureApi, idScanQueueApi, getIdScanUrl, uploadIdScan, type CapturedIdScan, type IdScanSide } from '../lib/idScans'
import { Page, PageHeader, Card, Button, Input, ConfirmDialog, OverflowMenu, Pagination } from '../components/ui'
import { toast } from 'sonner'
import { usePagination } from '../lib/usePagination'
import { userFacingError } from '../lib/userFacingError'
import { LocalizedContent, useLocale } from '../context/LocaleContext'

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
  const { t } = useLocale()
  const { branchId } = useBranch()
  const [searchParams, setSearchParams] = useSearchParams()
  const [rooms, setRooms] = useState<Room[]>([])
  const [types, setTypes] = useState<RoomType[]>([])
  const [rentals, setRentals] = useState<Rental[]>([])
  const [createOpen, setCreateOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [cancelTarget, setCancelTarget] = useState<Rental | null>(null)
  const [form, setForm] = useState<RentalFormValues>({ room_id:'', customer_name:'', customer_phone:'', customer_id_number:'', check_in:'', expected_check_out:'', daily_rate:'', payment_method:'cash', notes:'' })
  const [formErrors, setFormErrors] = useState<Record<string,string>>({})
  const [extendFor, setExtendFor] = useState<Rental | null>(null)
  const [extendForm, setExtendForm] = useState<RentalExtensionForm>({ new_check_out:'', additional_payment:'0', payment_method:'cash' })
  const [extendError, setExtendError] = useState('')
  const [scanRental, setScanRental] = useState<Rental | null>(null)
  const [detailRental, setDetailRental] = useState<Rental | null>(null)
  const [scanUrls, setScanUrls] = useState<Record<IdScanSide, string | null>>({ front:null, back:null })
  const [busyScan, setBusyScan] = useState(false)
  const [draftId, setDraftId] = useState(createLocalId)
  const [captures, setCaptures] = useState<Record<IdScanSide, CapturedIdScan | null>>({ front:null, back:null })
  const [captureBusy, setCaptureBusy] = useState<IdScanSide | null>(null)
  const [captureStatus, setCaptureStatus] = useState<RentalCaptureStatus | null>(null)

  useEffect(() => {
    if (searchParams.get('new') !== '1') return
    setCreateOpen(true)
    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('new')
    setSearchParams(nextParams, { replace: true })
  }, [searchParams, setSearchParams])

  async function refreshCaptureStatus() {
    try {
      const status = await idCaptureApi.status() as RentalCaptureStatus
      setCaptureStatus({
        ...status,
        error: status.error
          ? userFacingError(status.error, 'Phone camera is unavailable. Check the device connection and try again.', 'Check phone camera status')
          : null
      })
    }
    catch (error) {
      setCaptureStatus({
        adb:false,
        version:'',
        devices:[],
        companion:false,
        error:userFacingError(error, 'Unable to check phone camera status. Check the device connection and try again.', 'Check phone camera status')
      })
    }
  }
  useEffect(()=>{ refreshCaptureStatus() }, [])

  async function captureFor(side: IdScanSide) {
    setCaptureBusy(side)
    try {
      const captured = await idCaptureApi.capture(side, draftId) as CapturedIdScan
      setCaptures(prev => ({ ...prev, [side]: captured }))
      const sideLabel = t(side === 'front' ? 'Front' : 'Back')
      toast.success(t('{side} ID captured. It will upload on the next sync after check-in.', { side: sideLabel }))
    } catch (err) {
      toast.error(userFacingError(err, 'Could not capture the ID image. Check the phone connection and try again.', 'Capture ID image'))
      await refreshCaptureStatus()
    } finally { setCaptureBusy(null) }
  }

  const autoCheckoutOverdue = useCallback(async (list: Rental[]) => {
    const now = new Date()
    if (now.getHours() < 12) return false
    const overdue = list.filter(r => r.status === 'active' && r.expected_check_out && new Date(r.expected_check_out) <= now)
    for (const r of overdue) {
      await db.upsert('rentals', { ...r, status: 'completed', actual_check_out: r.expected_check_out, notes: (r.notes || '') + (r.notes ? ' ' : '') + '[auto-checkout]' })
    }
    return overdue.length > 0
  }, [])

  const load = useCallback(async () => {
    const b = profile?.role === 'admin' ? (branchId || null) : (profile?.branch_id || null)
    const [rms, tps, rts] = await Promise.all([
      db.list('rooms', b), db.list('room_types', b), db.list('rentals', b)
    ])
    const changed = await autoCheckoutOverdue(rts)
    if (changed) {
      const rts2 = await db.list('rentals', b)
      setRooms(rms); setTypes(tps); setRentals(rts2)
      return
    }
    setRooms(rms); setTypes(tps); setRentals(rts)
  }, [autoCheckoutOverdue, profile?.branch_id, profile?.role, branchId])
  useEffect(()=>{ load() }, [profile?.id, load])
  useSyncRefresh(load)

  const active = useMemo(()=>rentals.filter(r=>r.status==='active'), [rentals])
  const filteredActive = useMemo(() => active.filter(r =>
    `${r.customer_name} ${r.customer_phone} ${rooms.find(room => room.id === r.room_id)?.room_number || ''}`.toLowerCase().includes(search.toLowerCase())
  ), [active, rooms, search])
  const activePagination = usePagination(filteredActive, `${search}|${branchId || ''}|${profile?.branch_id || ''}`)
  const occupied = new Set(active.map(r=>r.room_id))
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
    if (room && active.some(r=>r.room_id === room.id)) errs.room_id = 'This room already has an active rental.'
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
    e.preventDefault(); setFormErrors({})
    const { errs, room, checkIn, expected, daily } = validateCreate()
    if (Object.keys(errs).length) { setFormErrors(errs); toast.error(t('Please fix the highlighted fields.')); return }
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
      status: 'active' as const,
      notes: form.notes
    }
    try {
      await db.upsert('rentals', payload)
      if (totalAmt > 0) {
        await db.upsert('rental_payments', {
          id: createLocalId(),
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
      setDraftId(createLocalId())
      setCaptures({ front:null, back:null })
      setCreateOpen(false)
      const scansMessage = queued ? t(' {count} ID scan(s) queued for upload.', { count: queued }) : ''
      await load(); toast.success(t('Checked in (queued). {nights} night(s), ETB {amount}.{scans}', { nights: nightsBetween(checkInStr, expectedStr), amount: totalAmt, scans: scansMessage }))
    } catch (err) { toast.error(userFacingError(err, 'Could not complete check-in. Review the reservation details and try again.', 'Check in guest')) }
  }

  async function checkout(r:Rental) {
    try {
      await db.upsert('rentals', { ...r, status:'completed', actual_check_out: new Date().toISOString() })
      await load(); toast.success(t('Checked out (queued).'))
    } catch (err) { toast.error(userFacingError(err, 'Could not complete checkout. Try again in a moment.', 'Check out guest')) }
  }
  async function confirmCancel() {
    if (!cancelTarget) return
    await db.upsert('rentals', { ...cancelTarget, status:'cancelled', actual_check_out: new Date().toISOString() })
    await load(); toast.success(t('Rental cancelled (queued).'))
  }
  function openExtend(r:Rental) {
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
          id: createLocalId(),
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
      setExtendFor(null); setExtendError(''); await load(); toast.success(t('Stay extended (queued).'))
    } catch (err) { setExtendError(userFacingError(err, 'Could not extend this stay. Check the checkout time and try again.', 'Extend stay')) }
  }
  async function receipt(r:Rental) {
    try { await printRentalReceipt(r) }
    catch (err) { toast.error(userFacingError(err, 'Could not prepare the receipt. Try printing again.', 'Print rental receipt')) }
  }
  async function openScans(r:Rental) {
    try {
      setScanRental(r)
      setScanUrls({
        front: await getIdScanUrl(r.customer_id_scan_front),
        back: await getIdScanUrl(r.customer_id_scan_back)
      })
    } catch (err) {
      toast.error(userFacingError(err, 'Could not load the saved ID scans. Check your connection and try again.', 'Load ID scans'))
    }
  }
  async function uploadScan(r:Rental, side:IdScanSide, e:React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setBusyScan(true)
    try {
      const path = await uploadIdScan(r.branch_id, r.id, side, file)
      await db.upsert('rentals', { ...r, [side === 'front' ? 'customer_id_scan_front' : 'customer_id_scan_back']: path })
      const url = await getIdScanUrl(path)
      setScanUrls(prev => ({ ...prev, [side]: url }))
      await load(); toast.success(t('ID scan uploaded.'))
    } catch (err) { toast.error(userFacingError(err, 'Could not upload this ID scan. Check your connection and try again.', 'Upload ID scan')) }
    setBusyScan(false)
    e.target.value = ''
  }

  return (
    <LocalizedContent><Page>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader title="Reservations" description="Check-in, checkout, extend and manage guest stays." className="sm:hidden" />
        <div className="flex items-center gap-3"><BranchPicker /><Button onClick={()=>setCreateOpen(true)} variant="primary"><Plus className="mr-2 h-4 w-4" />New check-in</Button></div>
      </div>
      <div className="grid grid-cols-1 gap-6">
        <RentalCheckInDialog
          open={createOpen}
          form={form}
          formErrors={formErrors}
          availableRooms={availableRooms}
          total={total}
          captureStatus={captureStatus}
          captureBusy={captureBusy}
          captures={captures}
          onFormChange={setForm}
          onFormErrorsChange={setFormErrors}
          onRoomChange={onRoomChange}
          onCapture={captureFor}
          onRefreshCaptureStatus={refreshCaptureStatus}
          onClose={() => setCreateOpen(false)}
          onSubmit={createRental}
        />
        <div>
          <Card className="p-0 overflow-visible">
            <div className="flex flex-col gap-3 border-b border-brand-line px-5 py-4 sm:flex-row sm:items-center">
              <PageHeader title="Active rentals" description={t('{count} active guests', { count: filteredActive.length })} />
              <div className="relative w-full max-w-md sm:ml-auto">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
                <Input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search guest or room" aria-label={t('Search guest or room')} className="pl-10" />
              </div>
            </div>
            <div className="divide-y divide-brand-line">
              {activePagination.pageItems.map(r => {
                const room = rooms.find(x=>x.id===r.room_id)
                return (
                  <div key={r.id} className="flex flex-col gap-3 px-5 py-5 hover:bg-brand-bg/60 lg:flex-row lg:items-center">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-sm font-bold text-brand-accent">{room?.room_number || '?'}</div>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-brand-text">{r.customer_name}</div>
                      <div className="mt-1 text-sm text-brand-muted">Room {room?.room_number || '?'} • In {(r.check_in||'').replace('T',' ').slice(0,16)} • Out {(r.expected_check_out||'').replace('T',' ').slice(0,16)}</div>
                    </div>
                    <div className="text-sm font-semibold text-brand-text">ETB {Number(r.total_amount||0).toFixed(2)}</div>
                    <div className="flex items-center gap-2">
                      <Button size="sm" variant="secondary" onClick={()=>setDetailRental(r)}>Details</Button>
                      <Button size="sm" variant="primary" onClick={()=>checkout(r)}>Checkout</Button>
                      <OverflowMenu
                        label={t('More actions for {name}', { name: r.customer_name })}
                        actions={[
                          { label:'Extend stay', icon:<CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />, onSelect:()=>openExtend(r) },
                          { label:'View ID scans', icon:<Eye className="h-4 w-4 shrink-0" aria-hidden="true" />, onSelect:()=>openScans(r) },
                          { label:'Print receipt', icon:<FileText className="h-4 w-4 shrink-0" aria-hidden="true" />, onSelect:()=>receipt(r) },
                          { label:'Cancel rental', icon:<XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />, onSelect:()=>setCancelTarget(r), destructive:true }
                        ]}
                      />
                    </div>
                  </div>
                )
              })}
              {!filteredActive.length && <div className="p-10 text-center text-sm text-brand-muted">{search ? 'No active guests match your search.' : 'No active rentals.'}</div>}
            </div>
            <Pagination
              page={activePagination.page}
              pageSize={activePagination.pageSize}
              total={activePagination.total}
              onPageChange={activePagination.setPage}
              onPageSizeChange={activePagination.setPageSize}
            />
          </Card>
        </div>
      </div>

      {extendFor && (
        <RentalExtensionDialog
          rental={extendFor}
          form={extendForm}
          error={extendError}
          currentCheckout={formatDateTime(extendFor.expected_check_out) || '-'}
          onFormChange={setExtendForm}
          onErrorChange={setExtendError}
          onClose={() => setExtendFor(null)}
          onSave={saveExtend}
        />
      )}
      <RentalScansDialog
        rental={scanRental}
        scanUrls={scanUrls}
        busy={busyScan}
        onClose={() => setScanRental(null)}
        onUpload={uploadScan}
      />
      <RentalDetailsModal
        rental={detailRental}
        roomNumber={detailRental ? rooms.find(room=>room.id===detailRental.room_id)?.room_number : undefined}
        onClose={()=>setDetailRental(null)}
      />
      <ConfirmDialog
        open={!!cancelTarget}
        onClose={()=>setCancelTarget(null)}
        onConfirm={confirmCancel}
        title="Cancel reservation?"
        description={cancelTarget ? t('Cancel the reservation for {name}? The room will become available again.', { name: cancelTarget.customer_name }) : ''}
        confirmLabel="Cancel reservation"
        confirmingLabel="Cancelling..."
      />
    </Page></LocalizedContent>
  )
}

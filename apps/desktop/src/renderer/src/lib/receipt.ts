import { nightsBetween } from '@hrm/domain'
import type { MealService, Rental, RentalPayment } from '@hrm/domain'
import { db } from './db'

type ReceiptPayment = Pick<RentalPayment, 'payment_type' | 'payment_method' | 'paid_at' | 'amount' | 'note'>
type ReceiptData = { rental:Rental; roomNumber:string; branchName:string; meals:MealService[]; payments:ReceiptPayment[] }

function esc(value: unknown): string {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
}
function money(value: number) { return value.toFixed(2) }
function shortDate(value: string | null) {
  if (!value) return '-'
  const s = String(value).replace('T', ' ')
  return s.length > 16 ? s.slice(0, 16) : s
}
function row(label: string, detail: string, amount: number, bold = false) {
  return `<tr class="${bold ? 'total' : ''}"><td>${esc(label)}${detail ? `<div class="detail">${esc(detail)}</div>` : ''}</td><td class="amount">${money(amount)}</td></tr>`
}

export async function printRentalReceipt(rental: Rental) {
  const bid = rental.branch_id || null
  const [rooms, branches, meals, payments] = await Promise.all([
    db.list('rooms', bid),
    db.list('branches'),
    db.list('meal_services', bid),
    db.list('rental_payments', bid)
  ])
  const room = rooms.find(r => r.id === rental.room_id)
  const branch = branches.find(b => b.id === rental.branch_id)
  const rentalMeals = meals.filter(m => m.rental_id === rental.id)
    .sort((a,b)=>String(a.service_date||'').localeCompare(String(b.service_date||'')))
  const recordedPayments = payments.filter(p => p.rental_id === rental.id)
    .sort((a,b)=>String(a.paid_at||'').localeCompare(String(b.paid_at||'')))
  const effectivePayments = recordedPayments.length ? recordedPayments : [{
    payment_type: 'check_in' as const,
    payment_method: rental.payment_method || 'cash',
    paid_at: rental.check_in,
    amount: Number(rental.total_amount || 0),
    note: 'Legacy rental total'
  }]
  printReceipt({
    rental,
    roomNumber: room?.room_number || '',
    branchName: branch?.name || '',
    meals: rentalMeals,
    payments: effectivePayments
  })
}

export function printBreakfastVoucher(data: {
  voucherNumber: string
  guestName: string
  roomNumber: string
  itemName: string
  serviceDate: string
  waiterName: string
  issuedBy: string
  issuedAt: string
  complimentary: boolean
  amount: number
}) {
  const html = [
    '<!doctype html><html><head><title>Breakfast pickup voucher</title><style>',
    '@page{size:80mm auto;margin:0}',
    '*,*:before,*:after{box-sizing:border-box}',
    'html,body{width:72mm;margin:0;padding:0;background:#fff;color:#111;font-family:Arial,sans-serif}',
    'body{padding:3mm;font-size:12px}',
    'h1{font-size:18px;text-align:center;margin:0 0 2mm}',
    '.subtitle{text-align:center;font-size:13px;font-weight:bold;letter-spacing:.08em;border-top:1px dashed #222;border-bottom:1px dashed #222;padding:2mm 0;margin:2mm 0}',
    '.row{display:flex;justify-content:space-between;gap:3mm;padding:1.5mm 0;border-bottom:1px dotted #aaa}',
    '.label{color:#555}.value{text-align:right;font-weight:600;overflow-wrap:anywhere}',
    '.item{margin:4mm 0;padding:3mm 0;border-top:1px solid #222;border-bottom:1px solid #222;font-size:14px;font-weight:bold}',
    '.code{text-align:center;font-size:11px;font-weight:bold;overflow-wrap:anywhere;margin-top:3mm}',
    '.foot{text-align:center;font-size:10px;margin-top:3mm}',
    '@media print{html,body{width:72mm}}',
    '</style></head><body>',
    '<h1>Woliso Hotel</h1>',
    '<div class="subtitle">BREAKFAST PICKUP VOUCHER</div>',
    `<div class="row"><span class="label">Room</span><span class="value">${esc(data.roomNumber)}</span></div>`,
    `<div class="row"><span class="label">Guest</span><span class="value">${esc(data.guestName)}</span></div>`,
    `<div class="row"><span class="label">Date</span><span class="value">${esc(data.serviceDate)}</span></div>`,
    `<div class="row"><span class="label">Issued at</span><span class="value">${esc(data.issuedAt)}</span></div>`,
    `<div class="item">${esc(data.itemName)}${data.complimentary ? ' — COMPLIMENTARY' : ''}</div>`,
    `<div class="row"><span class="label">Waiter</span><span class="value">${esc(data.waiterName)}</span></div>`,
    `<div class="row"><span class="label">Issued by</span><span class="value">${esc(data.issuedBy)}</span></div>`,
    `<div class="row"><span class="label">${data.complimentary ? 'Guest charge' : 'Charge'}</span><span class="value">ETB ${money(data.amount)}</span></div>`,
    `<div class="code">VOUCHER ${esc(data.voucherNumber)}</div>`,
    '<div class="row"><span class="label">Waiter acknowledgment</span><span class="value">________________</span></div>',
    '<div class="foot">Kitchen: verify the voucher number before serving.</div>',
    '<script>window.onload=()=>window.print()</script>',
    '</body></html>'
  ].join('')

  const win = window.open('', '_blank', 'width=340,height=700')
  if (!win) return false
  win.document.write(html)
  win.document.close()
  return true
}

export function printReceipt(data: ReceiptData) {
  const r = data.rental
  const nights = nightsBetween(String(r.check_in || ''), String(r.expected_check_out || ''))
  const mealTotal = data.meals.reduce((s,m)=>s+Number(m.item_price||0),0)
  const roomTotal = Number(r.total_amount || 0)
  const totalCharges = roomTotal + mealTotal
  const paid = data.payments.reduce((s,p)=>s+Number(p.amount||0),0)
  const balance = totalCharges - paid

  const details: [string,string][] = [
    ['Guest', r.customer_name || ''],
    ['Phone', r.customer_phone || ''],
    ['ID number', r.customer_id_number || ''],
    ['Room', data.roomNumber],
    ['Check-in', shortDate(r.check_in)],
    ['Expected out', shortDate(r.expected_check_out)],
    ['Actual out', shortDate(r.actual_check_out)],
    ['Status', r.status || '']
  ]
  const chargeRows = [
    row(`Room stay (${nights} night${nights === 1 ? '' : 's'})`, `${money(r.daily_rate)} per night`, roomTotal),
    ...data.meals.map(m => row(
      `${shortDate(m.service_date)} • ${m.item_name || 'Breakfast'}`,
      `${m.delivery_method === 'room' ? 'Room delivery' : 'Restaurant'}${m.notes ? ' • ' + m.notes : ''}`,
      Number(m.item_price || 0)
    )),
    row('Total charges', '', totalCharges, true)
  ]
  const paymentRows = data.payments.map(p => row(
    `${p.payment_type || 'payment'} • ${p.payment_method || 'cash'}`,
    `${shortDate(p.paid_at)}${p.note ? ' • ' + p.note : ''}`,
    Number(p.amount || 0)
  ))

  const html = [
    '<!doctype html><html><head><title>Receipt</title><style>',
    'body{font-family:Segoe UI,Arial,sans-serif;padding:28px;color:#111;max-width:760px;margin:auto}',
    'h1{margin:0;font-size:24px}.brand-sub{color:#666;margin-bottom:18px}',
    '.head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #111;padding-bottom:12px;margin-bottom:18px}',
    '.meta{text-align:right;color:#666;font-size:12px;line-height:1.6}',
    'h2{font-size:14px;text-transform:uppercase;letter-spacing:.06em;margin:22px 0 8px}',
    'table{width:100%;border-collapse:collapse}td{padding:7px 0;border-bottom:1px solid #ddd;vertical-align:top;font-size:13px}',
    '.amount{text-align:right;font-weight:600}.detail,.note{color:#666;font-size:11px;margin-top:2px}',
    '.total{font-weight:700}.summary{margin-top:18px;border-top:2px solid #111}',
    '.summary td{border-bottom:none}.foot{margin-top:28px;color:#666;font-size:11px;text-align:center}',
    '@media print{body{padding:0}}',
    '</style></head><body>',
    '<div class="head"><div><h1>Woliso Hotel</h1><div class="brand-sub">Room Management</div></div>',
    `<div class="meta"><div><strong>${esc(data.branchName || 'Branch')}</strong></div><div>Receipt: ${esc(String(r.id || '').slice(0, 8).toUpperCase())}</div><div>${esc(new Date().toLocaleString())}</div></div></div>`,
    '<h2>Guest & stay</h2>',
    '<table>',
    ...details.map(([k,v]) => `<tr><td><strong>${esc(k)}</strong></td><td class="amount" style="font-weight:400">${esc(v || '-')}</td></tr>`),
    '</table>',
    '<h2>Charges</h2>',
    '<table>',
    ...chargeRows,
    '</table>',
    '<h2>Payments</h2>',
    '<table>',
    ...(paymentRows.length ? paymentRows : '<tr><td>No payments recorded</td><td class="amount">0.00</td></tr>'),
    '</table>',
    '<table class="summary">',
    row('Total charges', '', totalCharges, true),
    row('Total paid', '', paid, true),
    row(balance > 0 ? 'Balance due' : balance < 0 ? 'Overpaid' : 'Balance', '', Math.abs(balance), true),
    '</table>',
    '<div class="foot">Thank you for staying with Woliso Hotel.</div>',
    '<script>window.onload=()=>window.print()</script>',
    '</body></html>'
  ].join('')

  const win = window.open('', '_blank', 'width=760,height=800')
  if (!win) return
  win.document.write(html)
  win.document.close()
}

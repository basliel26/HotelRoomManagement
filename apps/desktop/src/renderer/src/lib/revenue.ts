export function todayKey() {
  const d = new Date()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${month}-${day}`
}

export function inDateRange(value: string | null | undefined, from: string, to: string) {
  if (!value) return false
  const day = String(value).slice(0, 10)
  if (from && day < from) return false
  if (to && day > to) return false
  return true
}

export function buildEffectivePayments(rentals: any[], payments: any[]) {
  const rentalById = new Map(rentals.map(r => [r.id, r] as const))
  const rows = payments
    .filter(p => rentalById.has(p.rental_id))
    .map(p => ({ ...p, legacy: false }))
  const ledgerRentalIds = new Set(rows.map(p => p.rental_id))
  const checkInIds = new Set(rows.filter(p => p.payment_type === 'check_in').map(p => p.rental_id))
  const legacy = rentals
    .filter(r => !ledgerRentalIds.has(r.id) || !checkInIds.has(r.id))
    .map(r => {
      const extras = rows
        .filter(p => p.rental_id === r.id && p.payment_type !== 'check_in')
        .reduce((s, p) => s + Number(p.amount || 0), 0)
      return {
        id: `legacy-${r.id}`,
        rental_id: r.id,
        branch_id: r.branch_id,
        payment_type: 'check_in',
        amount: Math.max(0, Number(r.total_amount || 0) - extras),
        payment_method: r.payment_method || 'cash',
        paid_at: r.check_in,
        note: ledgerRentalIds.has(r.id) ? 'Check-in total' : 'Legacy rental total',
        legacy: true
      }
    })
  return [...rows, ...legacy]
}

export function summarizeRevenue(input: {
  rentals: any[]
  effectivePayments: any[]
  meals: any[]
  from?: string
  to?: string
}) {
  const { rentals, effectivePayments, meals, from = '', to = '' } = input
  const rentalById = new Map(rentals.map(r => [r.id, r] as const))
  const countedPayments = effectivePayments.filter(p =>
    inDateRange(p.paid_at, from, to) && rentalById.get(p.rental_id)?.status !== 'cancelled'
  )
  const countedMeals = meals.filter(m =>
    inDateRange(m.service_date, from, to) && rentalById.get(m.rental_id)?.status !== 'cancelled'
  )
  const sum = (rows: any[]) => rows.reduce((s, row) => s + Number(row.amount || 0), 0)
  const roomTotal = sum(countedPayments)
  const mealTotal = countedMeals.reduce((s, m) => s + Number(m.item_price || 0), 0)
  const checkInTotal = sum(countedPayments.filter(p => p.payment_type === 'check_in'))
  const extensionTotal = sum(countedPayments.filter(p => p.payment_type === 'extension'))
  const topUpTotal = sum(countedPayments.filter(p => p.payment_type === 'top_up'))
  const cash = sum(countedPayments.filter(p => p.payment_method === 'cash'))
  const transfer = sum(countedPayments.filter(p => p.payment_method === 'transfer'))
  return {
    total: roomTotal + mealTotal,
    roomTotal,
    mealTotal,
    checkInTotal,
    extensionTotal,
    topUpTotal,
    cash,
    transfer,
    countedPayments,
    countedMeals
  }
}

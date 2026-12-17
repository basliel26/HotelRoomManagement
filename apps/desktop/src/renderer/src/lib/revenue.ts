import type { MealService, PaymentMethod, Rental, RentalPayment } from '@hrm/domain'

export function todayKey() {
  const d = new Date()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${month}-${day}`
}

export function offsetDateKey(value: string, offset: number) {
  const date = new Date(`${value}T12:00:00`)
  date.setDate(date.getDate() + offset)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function inDateRange(value: string | null | undefined, from: string, to: string) {
  if (!value) return false
  const day = String(value).slice(0, 10)
  if (from && day < from) return false
  if (to && day > to) return false
  return true
}

export function buildRevenueBuckets(input: {
  payments: EffectivePayment[]
  meals: MealService[]
  from: string
  to: string
}) {
  const { payments, meals, from, to } = input
  const start = new Date(`${from}T12:00:00`)
  const end = new Date(`${to}T12:00:00`)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) return []

  const days = Math.floor((
    Date.UTC(end.getFullYear(), end.getMonth(), end.getDate()) -
    Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())
  ) / 86_400_000) + 1
  const monthly = days > 90
  const buckets = new Map<string, { key: string; label: string; amount: number }>()
  const cursor = new Date(start.getFullYear(), start.getMonth(), monthly ? 1 : start.getDate(), 12)

  while (cursor <= end) {
    const key = monthly
      ? `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`
      : `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`
    const label = new Intl.DateTimeFormat(undefined, monthly
      ? { month: 'short', year: 'numeric' }
      : { month: 'short', day: 'numeric' }
    ).format(cursor)
    buckets.set(key, { key, label, amount: 0 })
    if (monthly) cursor.setMonth(cursor.getMonth() + 1)
    else cursor.setDate(cursor.getDate() + 1)
  }

  const addAmount = (date: string, amount: number) => {
    if (!inDateRange(date, from, to)) return
    const key = monthly ? date.slice(0, 7) : date.slice(0, 10)
    const bucket = buckets.get(key)
    if (bucket) bucket.amount += amount
  }
  for (const payment of payments) addAmount(payment.paid_at, payment.amount)
  for (const meal of meals) addAmount(meal.service_date, meal.item_price)

  return [...buckets.values()]
}

export type EffectivePayment = (RentalPayment & { legacy: false }) | {
  id: string
  rental_id: string
  branch_id: string
  payment_type: 'check_in'
  amount: number
  payment_method: PaymentMethod
  paid_at: string
  note: string
  legacy: true
}

export function buildEffectivePayments(rentals: Rental[], payments: RentalPayment[]): EffectivePayment[] {
  const rentalById = new Map(rentals.map(r => [r.id, r] as const))
  const rows = payments
    .filter(p => rentalById.has(p.rental_id))
    .map(p => ({ ...p, legacy: false as const }))
  const ledgerRentalIds = new Set(rows.map(p => p.rental_id))
  const checkInIds = new Set(rows.filter(p => p.payment_type === 'check_in').map(p => p.rental_id))
  const legacy = rentals
    .filter(r => !ledgerRentalIds.has(r.id) || !checkInIds.has(r.id))
    .map(r => {
      const extras = rows
        .filter(p => p.rental_id === r.id && p.payment_type !== 'check_in')
        .reduce((sum, p) => sum + p.amount, 0)
      return {
        id: `legacy-${r.id}`,
        rental_id: r.id,
        branch_id: r.branch_id,
        payment_type: 'check_in' as const,
        amount: Math.max(0, r.total_amount - extras),
        payment_method: r.payment_method || 'cash',
        paid_at: r.check_in,
        note: ledgerRentalIds.has(r.id) ? 'Check-in total' : 'Legacy rental total',
        legacy: true as const
      }
    })
  return [...rows, ...legacy]
}

export function summarizeRevenue(input: {
  rentals: Rental[]
  effectivePayments: EffectivePayment[]
  meals: MealService[]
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
  const sum = (rows: { amount: number }[]) => rows.reduce((total, row) => total + row.amount, 0)
  const roomTotal = sum(countedPayments)
  const mealTotal = countedMeals.reduce((sum, meal) => sum + meal.item_price, 0)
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

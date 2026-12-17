import { describe, expect, it } from 'vitest'
import type { MealService, Rental, RentalPayment } from '@hrm/domain'
import { buildEffectivePayments, buildRevenueBuckets, summarizeRevenue } from './revenue'
import type { EffectivePayment } from './revenue'

function rental(id: string, status: Rental['status'] = 'completed', totalAmount = 300): Rental {
  return {
    id,
    room_id: `room-${id}`,
    receptionist_id: 'receptionist',
    branch_id: 'branch',
    customer_name: 'Guest',
    customer_phone: '',
    customer_id_number: '',
    customer_id_scan_front: '',
    customer_id_scan_back: '',
    check_in: '2026-12-01 14:00:00',
    expected_check_out: '2026-12-02 12:00:00',
    actual_check_out: null,
    daily_rate: 150,
    total_amount: totalAmount,
    payment_method: 'cash',
    status,
    notes: '',
    created_at: '',
    updated_at: ''
  }
}

function payment(rentalId: string, type: RentalPayment['payment_type'], amount: number): RentalPayment {
  return {
    id: `${rentalId}-${type}`,
    rental_id: rentalId,
    branch_id: 'branch',
    receptionist_id: 'receptionist',
    payment_type: type,
    amount,
    payment_method: 'cash',
    paid_at: '2026-12-01 15:00:00',
    note: '',
    created_at: '',
    updated_at: ''
  }
}

function effectivePayment(rentalId: string, type: RentalPayment['payment_type'], amount: number): EffectivePayment {
  return { ...payment(rentalId, type, amount), legacy: false }
}

function meal(rentalId: string, serviceDate: string, itemPrice: number): MealService {
  return {
    id: `${rentalId}-meal`,
    rental_id: rentalId,
    branch_id: 'branch',
    meal_type: 'breakfast',
    breakfast_type_id: null,
    room_id: `room-${rentalId}`,
    item_name: 'Breakfast',
    item_price: itemPrice,
    service_date: serviceDate,
    delivery_method: 'restaurant',
    served_by: null,
    served_at: '',
    notes: '',
    created_at: '',
    updated_at: '',
    is_complimentary: false,
    pickup_status: 'picked_up',
    picked_up_by: '',
    picked_up_at: null
  }
}

describe('revenue calculations', () => {
  it('fills in the legacy check-in amount when a rental only has extension payments', () => {
    const rentalRow = rental('rental-1')
    const payments = buildEffectivePayments([rentalRow], [payment(rentalRow.id, 'extension', 50)])
    const checkIn = payments.find(row => row.payment_type === 'check_in')

    expect(checkIn).toMatchObject({ amount: 250, legacy: true })
    expect(payments.reduce((total, row) => total + row.amount, 0)).toBe(300)
  })

  it('excludes cancelled stays and their meals from revenue totals', () => {
    const active = rental('active')
    const cancelled = rental('cancelled', 'cancelled')
    const effectivePayments = buildEffectivePayments(
      [active, cancelled],
      [payment(active.id, 'check_in', 100), payment(cancelled.id, 'check_in', 200)]
    )

    const result = summarizeRevenue({
      rentals: [active, cancelled],
      effectivePayments,
      meals: [meal(active.id, '2026-12-01', 30), meal(cancelled.id, '2026-12-01', 50)],
      from: '2026-12-01',
      to: '2026-12-01'
    })

    expect(result).toMatchObject({ roomTotal: 100, mealTotal: 30, total: 130 })
    expect(result.countedPayments).toHaveLength(1)
    expect(result.countedMeals).toHaveLength(1)
  })

  it('adds rental payments and meal charges to their daily revenue buckets', () => {
    const buckets = buildRevenueBuckets({
      payments: [effectivePayment('rental-1', 'check_in', 75)],
      meals: [meal('rental-1', '2026-12-02', 25)],
      from: '2026-12-01',
      to: '2026-12-02'
    })

    expect(buckets.map(({ key, amount }) => ({ key, amount }))).toEqual([
      { key: '2026-12-01', amount: 75 },
      { key: '2026-12-02', amount: 25 }
    ])
  })
})

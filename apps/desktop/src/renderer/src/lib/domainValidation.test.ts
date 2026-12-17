import { describe, expect, it } from 'vitest'
import { rentalCreateSchema, rentalPaymentSchema } from '@hrm/domain'

const rentalIds = {
  room_id: '11111111-1111-4111-8111-111111111111',
  branch_id: '22222222-2222-4222-8222-222222222222'
}

describe('rental validation schemas', () => {
  it('applies defaults to optional rental contact fields and notes', () => {
    const rental = rentalCreateSchema.parse({
      ...rentalIds,
      customer_name: 'Guest',
      check_in: '2026-12-01 14:00:00',
      expected_check_out: '2026-12-02 12:00:00',
      daily_rate: 100,
      total_amount: 100,
      payment_method: 'cash'
    })

    expect(rental).toMatchObject({
      customer_phone: '',
      customer_id_number: '',
      notes: ''
    })
  })

  it('rejects invalid rental amounts and unsupported payment methods', () => {
    const result = rentalCreateSchema.safeParse({
      ...rentalIds,
      customer_name: 'Guest',
      check_in: '2026-12-01 14:00:00',
      expected_check_out: '2026-12-02 12:00:00',
      daily_rate: -1,
      total_amount: 100,
      payment_method: 'card'
    })

    expect(result.success).toBe(false)
  })

  it('requires rental payments to have a positive amount', () => {
    const result = rentalPaymentSchema.safeParse({
      rental_id: '33333333-3333-4333-8333-333333333333',
      branch_id: rentalIds.branch_id,
      payment_type: 'check_in',
      amount: 0,
      payment_method: 'cash',
      paid_at: '2026-12-01 14:00:00'
    })

    expect(result.success).toBe(false)
  })
})

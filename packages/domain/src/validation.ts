import { z } from 'zod'

export const roleSchema = z.enum(['admin', 'receptionist'])
export const paymentMethodSchema = z.enum(['cash', 'transfer'])
export const paymentTypeSchema = z.enum(['check_in', 'extension', 'top_up'])
export const rentalStatusSchema = z.enum(['active', 'completed', 'cancelled'])

export const rentalCreateSchema = z.object({
  room_id: z.string().uuid(),
  branch_id: z.string().uuid(),
  customer_name: z.string().min(1),
  customer_phone: z.string().default(''),
  customer_id_number: z.string().default(''),
  check_in: z.string().min(1),
  expected_check_out: z.string().min(1),
  daily_rate: z.number().nonnegative(),
  total_amount: z.number().nonnegative(),
  payment_method: paymentMethodSchema,
  notes: z.string().default('')
})

export const extendRentalSchema = z.object({
  rental_id: z.string().uuid(),
  new_check_out: z.string().min(1),
  additional_payment: z.number().nonnegative(),
  payment_method: paymentMethodSchema
})

export const rentalPaymentSchema = z.object({
  rental_id: z.string().uuid(),
  branch_id: z.string().uuid(),
  payment_type: paymentTypeSchema,
  amount: z.number().positive(),
  payment_method: paymentMethodSchema,
  paid_at: z.string().min(1),
  note: z.string().default('')
})

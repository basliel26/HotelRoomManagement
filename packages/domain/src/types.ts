export type Role = 'admin' | 'receptionist'
export type RentalStatus = 'active' | 'completed' | 'cancelled'
export type PaymentMethod = 'cash' | 'transfer'
export type PaymentType = 'check_in' | 'extension' | 'top_up'

export interface Branch { id: string; name: string; location: string; phone: string; created_at: string; updated_at: string }
export interface Profile { id: string; username: string; full_name: string; role: Role; branch_id: string | null; created_at: string; updated_at: string }
export interface RoomType { id: string; name: string; base_price: number; branch_id: string; created_at: string; updated_at: string }
export interface Room { id: string; room_number: string; room_type_id: string; branch_id: string; floor: string; notes: string; created_at: string; updated_at: string }
export interface Rental {
  id: string; room_id: string; receptionist_id: string; branch_id: string
  customer_name: string; customer_phone: string; customer_id_number: string
  customer_id_scan_front: string; customer_id_scan_back: string
  check_in: string; expected_check_out: string; actual_check_out: string | null
  daily_rate: number; total_amount: number; payment_method: PaymentMethod
  status: RentalStatus; notes: string; created_at: string; updated_at: string
}
export interface RentalPayment {
  id: string; rental_id: string; branch_id: string; receptionist_id: string | null
  payment_type: PaymentType; amount: number; payment_method: PaymentMethod
  paid_at: string; note: string; created_at: string; updated_at: string
}
export interface BreakfastType { id: string; name: string; price: number; branch_id: string; is_active: boolean; created_at: string; updated_at: string }
export interface MealService {
  id: string; rental_id: string; meal_type: 'breakfast'; breakfast_type_id: string | null
  item_name: string; item_price: number; service_date: string; delivery_method: 'restaurant' | 'room'
  served_by: string; served_at: string; notes: string; created_at: string; updated_at: string
}

export interface SyncOutboxItem {
  id: number; table_name: string; record_id: string; op: 'upsert' | 'delete'
  payload: string; updated_at: string; synced_at: string | null; retry_count: number
}

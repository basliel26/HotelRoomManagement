export type Role = 'admin' | 'receptionist'
export type RentalStatus = 'active' | 'completed' | 'cancelled'
export type PaymentMethod = 'cash' | 'transfer'
export type PaymentType = 'check_in' | 'extension' | 'top_up'

export interface Branch { id: string; name: string; location: string; phone: string; created_at: string; updated_at: string; deleted_at?: string | null }
export interface Profile { id: string; username: string; full_name: string; role: Role; branch_id: string | null; created_at: string; updated_at: string; deleted_at?: string | null }
export interface RoomType { id: string; name: string; base_price: number; branch_id: string; created_at: string; updated_at: string; deleted_at?: string | null }
export interface Room { id: string; room_number: string; room_type_id: string; branch_id: string; floor: string; notes: string; created_at: string; updated_at: string; deleted_at?: string | null }
export interface Rental {
  id: string; room_id: string; receptionist_id: string; branch_id: string
  customer_name: string; customer_phone: string; customer_id_number: string
  customer_id_scan_front: string; customer_id_scan_back: string
  check_in: string; expected_check_out: string; actual_check_out: string | null
  daily_rate: number; total_amount: number; payment_method: PaymentMethod
  status: RentalStatus; notes: string; created_at: string; updated_at: string; deleted_at?: string | null
}
export interface RentalPayment {
  id: string; rental_id: string; branch_id: string; receptionist_id: string | null
  payment_type: PaymentType | 'other'; amount: number; payment_method: PaymentMethod
  paid_at: string; note: string; created_at: string; updated_at: string; deleted_at?: string | null
}
export interface BreakfastType { id: string; name: string; price: number; branch_id: string; is_active: boolean | number; created_at: string; updated_at: string; deleted_at?: string | null }
export interface MealService {
  id: string; rental_id: string; branch_id: string; meal_type: 'breakfast'; breakfast_type_id: string | null
  room_id: string; item_name: string; item_price: number; service_date: string; delivery_method: 'restaurant' | 'room'
  served_by: string | null; served_at: string; notes: string; created_at: string; updated_at: string; deleted_at?: string | null
  is_complimentary: boolean; pickup_status: 'pending' | 'picked_up'; picked_up_by: string; picked_up_at: string | null
}

export interface SyncOutboxItem {
  id: number; table_name: string; record_id: string; op: 'upsert' | 'delete'
  payload: string; updated_at: string; synced_at: string | null; retry_count: number; next_attempt_at: string | null
}

export interface IdScanUpload {
  id: string; branch_id: string; rental_id: string; side: 'front' | 'back'
  local_path: string; remote_path: string; created_at: string; uploaded_at: string | null; retry_count: number
}

export interface DatabaseTableMap {
  branches: Branch
  profiles: Profile
  room_types: RoomType
  rooms: Room
  rentals: Rental
  breakfast_types: BreakfastType
  meal_services: MealService
  rental_payments: RentalPayment
  id_scan_uploads: IdScanUpload
}

export type DatabaseTableName = keyof DatabaseTableMap
export type DatabaseListTableName = Exclude<DatabaseTableName, 'id_scan_uploads'>
export type DatabaseWriteTableName = Exclude<DatabaseTableName, 'id_scan_uploads'>
export type DatabaseDeleteTableName = Exclude<DatabaseTableName, 'profiles' | 'id_scan_uploads'>
export type DatabaseRowInput<K extends DatabaseWriteTableName> = Partial<DatabaseTableMap[K]> & { id?: string }

import type { Dispatch, FormEventHandler, SetStateAction } from 'react'
import type { BreakfastType, Rental } from '@hrm/domain'
import { Button, Input, Modal, Select, Textarea } from './ui'

export type BreakfastTypeForm = {
  id: string
  name: string
  price: string
  is_active: number
}

export type BreakfastMealForm = {
  id: string
  rental_id: string
  breakfast_type_id: string
  service_date: string
  delivery_method: 'restaurant' | 'room'
  notes: string
  is_complimentary: boolean
}

export function BreakfastOrderDialogs({
  typeOpen,
  typeForm,
  mealOpen,
  mealForm,
  breakfastTypes,
  rentals,
  activeRentals,
  onTypeFormChange,
  onMealFormChange,
  onTypeClose,
  onMealClose,
  onTypeSubmit,
  onMealSubmit
}: {
  typeOpen: boolean
  typeForm: BreakfastTypeForm
  mealOpen: boolean
  mealForm: BreakfastMealForm
  breakfastTypes: BreakfastType[]
  rentals: Rental[]
  activeRentals: Rental[]
  onTypeFormChange: Dispatch<SetStateAction<BreakfastTypeForm>>
  onMealFormChange: Dispatch<SetStateAction<BreakfastMealForm>>
  onTypeClose: () => void
  onMealClose: () => void
  onTypeSubmit: FormEventHandler<HTMLFormElement>
  onMealSubmit: FormEventHandler<HTMLFormElement>
}) {
  return (
    <>
      <Modal open={typeOpen} onClose={onTypeClose} title={typeForm.id ? 'Edit breakfast item' : 'Add breakfast item'} description="The item is available to active guests in this branch." size="sm">
        <form onSubmit={onTypeSubmit} className="grid gap-5">
          <div className="grid gap-2"><label className="text-sm font-medium">Item name</label><Input value={typeForm.name} onChange={event => onTypeFormChange(current => ({ ...current, name: event.target.value }))} required /></div>
          <div className="grid gap-2"><label className="text-sm font-medium">Price</label><Input value={typeForm.price} onChange={event => onTypeFormChange(current => ({ ...current, price: event.target.value }))} type="number" min="0" required /></div>
          <label className="flex items-center gap-2 text-sm text-brand-muted"><input type="checkbox" checked={!!typeForm.is_active} onChange={event => onTypeFormChange(current => ({ ...current, is_active: event.target.checked ? 1 : 0 }))} />Active</label>
          <div className="flex justify-end gap-3 border-t border-brand-line pt-5">
            <Button type="button" variant="secondary" onClick={onTypeClose}>Cancel</Button>
            <Button type="submit" variant="primary">{typeForm.id ? 'Save changes' : 'Create item'}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={mealOpen} onClose={onMealClose} title={mealForm.id ? 'Edit breakfast order' : 'Record breakfast order'} description="Record one complimentary breakfast per room each day; paid extras are also allowed." size="lg">
        <form onSubmit={onMealSubmit} className="grid gap-4">
          <Select
            value={mealForm.rental_id}
            onChange={event => onMealFormChange(current => ({ ...current, rental_id: event.target.value }))}
            required
          >
            <option value="">Select rental</option>
            {(mealForm.id ? rentals : activeRentals).map(rental => (
              <option key={rental.id} value={rental.id}>{rental.customer_name}{rental.status !== 'active' ? ` (${rental.status})` : ''}</option>
            ))}
          </Select>
          <Select
            value={mealForm.breakfast_type_id}
            onChange={event => onMealFormChange(current => ({ ...current, breakfast_type_id: event.target.value }))}
            required
          >
            <option value="">Select breakfast item</option>
            {breakfastTypes.filter(type => type.is_active || type.id === mealForm.breakfast_type_id).map(type => (
              <option key={type.id} value={type.id}>{type.name} — ETB {Number(type.price || 0).toFixed(2)}</option>
            ))}
          </Select>
          {!breakfastTypes.some(type => type.id === mealForm.breakfast_type_id) && typeForm.name && <div className="text-sm text-brand-danger">Selected historical item is inactive. Save it in the menu first.</div>}
          <label className="flex items-start gap-2 rounded-lg border border-brand-line bg-brand-panel2 p-3 text-sm text-brand-text">
            <input
              type="checkbox"
              checked={mealForm.is_complimentary}
              onChange={event => onMealFormChange(current => ({ ...current, is_complimentary: event.target.checked }))}
            />
            <span>
              <span className="block font-medium">Complimentary breakfast</span>
              <span className="mt-1 block text-xs text-brand-muted">One free breakfast per room per day. Uncheck for a paid extra.</span>
            </span>
          </label>
          <div className="flex flex-col gap-1">
            <span className="text-sm text-brand-muted">Service date</span>
            <Input type="date" value={mealForm.service_date} onChange={event => onMealFormChange(current => ({ ...current, service_date: event.target.value }))} />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-sm text-brand-muted">Service method</span>
            <Select value={mealForm.delivery_method} onChange={event => onMealFormChange(current => ({ ...current, delivery_method: event.target.value as 'restaurant' | 'room' }))}>
              <option value="room">Room delivery</option>
              <option value="restaurant">Restaurant</option>
            </Select>
          </div>
          <Textarea placeholder="Notes" value={mealForm.notes} onChange={event => onMealFormChange(current => ({ ...current, notes: event.target.value }))} />
          <div className="rounded-lg bg-brand-panel2 px-3 py-2 text-sm text-brand-muted">
            {mealForm.is_complimentary ? 'Guest charge: ETB 0.00 (included)' : `Guest charge: ETB ${Number(breakfastTypes.find(type => type.id === mealForm.breakfast_type_id)?.price || 0).toFixed(2)}`}
          </div>
          <div className="flex justify-end gap-3 border-t border-brand-line pt-5">
            <Button type="button" variant="secondary" onClick={onMealClose}>Cancel</Button>
            <Button type="submit" variant="primary">{mealForm.id ? 'Save changes' : 'Record meal'}</Button>
          </div>
        </form>
      </Modal>
    </>
  )
}

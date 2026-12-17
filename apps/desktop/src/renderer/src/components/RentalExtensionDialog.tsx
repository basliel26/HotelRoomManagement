import type { Dispatch, SetStateAction } from 'react'
import type { PaymentMethod, Rental } from '@hrm/domain'
import { Button, Dialog, Input, PageHeader, Select } from './ui'

export type RentalExtensionForm = {
  new_check_out: string
  additional_payment: string
  payment_method: PaymentMethod
}

export function RentalExtensionDialog({
  rental,
  form,
  error,
  currentCheckout,
  onFormChange,
  onErrorChange,
  onClose,
  onSave
}: {
  rental: Rental
  form: RentalExtensionForm
  error: string
  currentCheckout: string
  onFormChange: Dispatch<SetStateAction<RentalExtensionForm>>
  onErrorChange: (error: string) => void
  onClose: () => void
  onSave: () => void
}) {
  return (
    <Dialog open onClose={onClose} label="Extend stay">
      <PageHeader title="Extend stay" />
      <div className="mb-3 text-sm text-brand-muted">{rental.customer_name}</div>
      <div className="mb-3 text-sm text-brand-muted">Current checkout: {currentCheckout}</div>
      <div className="flex flex-col gap-1">
        <span className="text-sm text-brand-muted">New checkout</span>
        <Input
          type="datetime-local"
          value={form.new_check_out}
          onChange={event => {
            onFormChange(current => ({ ...current, new_check_out: event.target.value }))
            onErrorChange('')
          }}
          className={`border-brand-line ${error ? 'border-red-500' : ''} focus:border-brand-accent focus:ring-1 focus:ring-brand-accent`}
        />
        {error && <p className="text-xs text-red-400">{error}</p>}
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-sm text-brand-muted">Additional payment</span>
        <Input
          type="number"
          min="0"
          value={form.additional_payment}
          onChange={event => onFormChange(current => ({ ...current, additional_payment: event.target.value }))}
        />
      </div>
      <Select
        value={form.payment_method}
        onChange={event => onFormChange(current => ({ ...current, payment_method: event.target.value as PaymentMethod }))}
      >
        <option value="cash">Cash</option>
        <option value="transfer">Transfer</option>
      </Select>
      <div className="mt-4 flex justify-end gap-3">
        <Button type="button" variant="primary" onClick={onSave}>Save extension</Button>
      </div>
    </Dialog>
  )
}

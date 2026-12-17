import { Printer } from 'lucide-react'
import type { MealService as Meal, Rental, Room } from '@hrm/domain'
import { Button, Input, Modal } from './ui'

type BreakfastMealDialogsProps = {
  detailMeal: Meal | null
  detailRental?: Rental
  detailRoom?: Room
  pickupTarget: Meal | null
  pickupRental?: Rental
  pickupRoom?: Room
  waiterName: string
  voucherPrinted: boolean
  pickupSaving: boolean
  error: string
  onDetailClose: () => void
  onPickupClose: () => void
  onWaiterNameChange: (name: string) => void
  onPrintVoucher: () => void
  onConfirmPickup: () => void
}

function formatMoment(value: string | null | undefined) {
  return value ? String(value).replace('T', ' ').slice(0, 16) : '—'
}

export function BreakfastMealDialogs({
  detailMeal,
  detailRental,
  detailRoom,
  pickupTarget,
  pickupRental,
  pickupRoom,
  waiterName,
  voucherPrinted,
  pickupSaving,
  error,
  onDetailClose,
  onPickupClose,
  onWaiterNameChange,
  onPrintVoucher,
  onConfirmPickup
}: BreakfastMealDialogsProps) {
  return (
    <>
      <Modal open={!!detailMeal} onClose={onDetailClose} title="Breakfast details" description={detailMeal?.item_name || ''} size="sm">
        {detailMeal && (() => {
          const fields: Array<[string, string]> = [
            ['Guest', detailRental?.customer_name || '—'],
            ['Room', detailRoom?.room_number || '—'],
            ['Service date', detailMeal.service_date],
            ['Meal', detailMeal.item_name],
            ['Service method', detailMeal.delivery_method === 'room' ? 'Room delivery' : 'Restaurant'],
            ['Charge', detailMeal.is_complimentary ? 'Complimentary · ETB 0.00' : `ETB ${Number(detailMeal.item_price || 0).toFixed(2)}`],
            ['Pickup status', detailMeal.pickup_status === 'picked_up' ? 'Picked up' : 'Awaiting pickup'],
            ['Collected by', detailMeal.picked_up_by || '—'],
            ['Handover time', formatMoment(detailMeal.picked_up_at)],
            ['Order recorded', formatMoment(detailMeal.served_at)],
            ['Notes', detailMeal.notes || '—']
          ]
          return (
            <div className="divide-y divide-brand-line">
              {fields.map(([label, value]) => (
                <div key={label} className="grid grid-cols-[7rem_1fr] gap-3 py-2.5 text-sm">
                  <span className="text-brand-muted">{label}</span>
                  <span className="break-words font-medium text-brand-text">{value}</span>
                </div>
              ))}
            </div>
          )
        })()}
      </Modal>
      <Modal
        open={!!pickupTarget}
        onClose={onPickupClose}
        title="Issue breakfast voucher"
        description="Print the 80mm voucher, hand it to the waiter, then confirm the pickup."
        size="sm"
      >
        {pickupTarget && (
          <div className="space-y-4">
            <div className="rounded-lg border border-brand-line bg-brand-panel2 p-3 text-sm">
              <div className="font-semibold text-brand-text">{pickupRental?.customer_name || 'Guest'} · Room {pickupRoom?.room_number || '?'}</div>
              <div className="mt-1 text-brand-muted">{pickupTarget.item_name} · {pickupTarget.is_complimentary ? 'Complimentary' : `ETB ${Number(pickupTarget.item_price).toFixed(2)}`}</div>
              <div className="mt-1 text-xs text-brand-muted">Service date: {pickupTarget.service_date}</div>
            </div>
            <div className="grid gap-2">
              <label htmlFor="breakfast-waiter" className="text-sm font-medium text-brand-text">Waiter name or staff ID</label>
              <Input
                id="breakfast-waiter"
                value={waiterName}
                onChange={event => onWaiterNameChange(event.target.value)}
                placeholder="Enter waiter name or ID"
                required
              />
            </div>
            {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-brand-danger">{error}</p>}
            {voucherPrinted && <p className="text-sm text-emerald-700">Voucher opened for printing. Confirm after handing it to the waiter.</p>}
            <div className="flex flex-wrap justify-end gap-2 border-t border-brand-line pt-4">
              <Button type="button" variant="secondary" onClick={onPrintVoucher} disabled={!waiterName.trim() || pickupSaving}>
                <Printer className="mr-1.5 h-4 w-4" />{voucherPrinted ? 'Print again' : 'Print 80mm voucher'}
              </Button>
              <Button type="button" variant="primary" onClick={onConfirmPickup} disabled={!voucherPrinted || !waiterName.trim() || pickupSaving}>
                {pickupSaving ? 'Recording...' : 'Confirm handover'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  )
}

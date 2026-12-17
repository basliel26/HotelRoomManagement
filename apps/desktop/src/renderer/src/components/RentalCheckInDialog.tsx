import type { Dispatch, FormEventHandler, SetStateAction } from 'react'
import type { PaymentMethod, Room } from '@hrm/domain'
import type { CapturedIdScan, IdScanSide } from '../lib/idScans'
import { Button, Input, Modal, Select, Textarea } from './ui'

export type RentalFormValues = {
  room_id: string
  customer_name: string
  customer_phone: string
  customer_id_number: string
  check_in: string
  expected_check_out: string
  daily_rate: string
  payment_method: PaymentMethod
  notes: string
}

export type RentalCaptureStatus = {
  adb: boolean
  version: string
  devices: string[]
  companion: boolean
  error: string | null
}

export function RentalCheckInDialog({
  open,
  form,
  formErrors,
  availableRooms,
  total,
  captureStatus,
  captureBusy,
  captures,
  onFormChange,
  onFormErrorsChange,
  onRoomChange,
  onCapture,
  onRefreshCaptureStatus,
  onClose,
  onSubmit
}: {
  open: boolean
  form: RentalFormValues
  formErrors: Record<string, string>
  availableRooms: Room[]
  total: number
  captureStatus: RentalCaptureStatus | null
  captureBusy: IdScanSide | null
  captures: Record<IdScanSide, CapturedIdScan | null>
  onFormChange: Dispatch<SetStateAction<RentalFormValues>>
  onFormErrorsChange: Dispatch<SetStateAction<Record<string, string>>>
  onRoomChange: (roomId: string) => void
  onCapture: (side: IdScanSide) => void
  onRefreshCaptureStatus: () => void
  onClose: () => void
  onSubmit: FormEventHandler<HTMLFormElement>
}) {
  return (
    <Modal open={open} onClose={onClose} title="New check-in" description="Register the guest and assign an available room." size="lg">
      <form onSubmit={onSubmit} className="grid gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-sm text-brand-muted">Room</span>
          <Select
            value={form.room_id}
            onChange={event => {
              onRoomChange(event.target.value)
              onFormErrorsChange(current => ({ ...current, room_id: '' }))
            }}
            required
            className={`border-brand-line ${formErrors.room_id ? 'border-red-500' : ''} focus:border-brand-accent focus:ring-1 focus:ring-brand-accent`}
          >
            <option value="">Select available room</option>
            {availableRooms.map(room => <option key={room.id} value={room.id}>Room {room.room_number}</option>)}
          </Select>
          {formErrors.room_id && <p className="text-xs text-red-400">{formErrors.room_id}</p>}
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-sm text-brand-muted">Guest name</span>
          <Input
            placeholder="Guest name"
            value={form.customer_name}
            onChange={event => {
              onFormChange(current => ({ ...current, customer_name: event.target.value }))
              onFormErrorsChange(current => ({ ...current, customer_name: '' }))
            }}
            required
            className={`border-brand-line ${formErrors.customer_name ? 'border-red-500' : ''} focus:border-brand-accent focus:ring-1 focus:ring-brand-accent`}
          />
          {formErrors.customer_name && <p className="text-xs text-red-400">{formErrors.customer_name}</p>}
        </div>
        <Input placeholder="Phone" value={form.customer_phone} onChange={event => onFormChange(current => ({ ...current, customer_phone: event.target.value }))} />
        <Input placeholder="ID number (optional)" value={form.customer_id_number} onChange={event => onFormChange(current => ({ ...current, customer_id_number: event.target.value }))} />
        <div className="rounded-lg border border-brand-line bg-brand-panel2 p-3">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="text-xs text-brand-muted">Phone camera ID scans</span>
            <span className={`text-xs font-medium ${captureStatus?.companion ? 'text-green-400' : 'text-red-400'}`}>
              {captureStatus?.companion ? 'Companion ready' : (captureStatus?.error || 'Companion app not connected')}
            </span>
          </div>
          <div className="mb-3 flex gap-3">
            <Button type="button" variant="secondary" size="sm" disabled={!captureStatus?.companion || captureBusy !== null} onClick={() => onCapture('front')}>
              {captureBusy === 'front' ? 'Capturing...' : 'Capture front'}
            </Button>
            <Button type="button" variant="secondary" size="sm" disabled={!captureStatus?.companion || captureBusy !== null} onClick={() => onCapture('back')}>
              {captureBusy === 'back' ? 'Capturing...' : 'Capture back'}
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={onRefreshCaptureStatus}>Refresh</Button>
          </div>
          {(captures.front || captures.back) && (
            <div className="mb-3 flex flex-wrap gap-3">
              {captures.front && <img src={captures.front.dataUrl} alt="Front ID preview" className="h-16 w-24 rounded border border-brand-line object-cover" />}
              {captures.back && <img src={captures.back.dataUrl} alt="Back ID preview" className="h-16 w-24 rounded border border-brand-line object-cover" />}
            </div>
          )}
          <p className="text-xs text-brand-muted">Connect phone via USB, enable ADB debugging, and open the companion app to enable capture.</p>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-sm text-brand-muted">Check-in</span>
          <Input
            type="datetime-local"
            value={form.check_in}
            onChange={event => {
              onFormChange(current => ({ ...current, check_in: event.target.value }))
              onFormErrorsChange(current => ({ ...current, check_in: '' }))
            }}
            required
            className={`border-brand-line ${formErrors.check_in ? 'border-red-500' : ''} focus:border-brand-accent focus:ring-1 focus:ring-brand-accent`}
          />
          {formErrors.check_in && <p className="text-xs text-red-400">{formErrors.check_in}</p>}
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-sm text-brand-muted">Expected checkout</span>
          <Input
            type="datetime-local"
            value={form.expected_check_out}
            onChange={event => {
              onFormChange(current => ({ ...current, expected_check_out: event.target.value }))
              onFormErrorsChange(current => ({ ...current, expected_check_out: '' }))
            }}
            required
            className={`border-brand-line ${formErrors.expected_check_out ? 'border-red-500' : ''} focus:border-brand-accent focus:ring-1 focus:ring-brand-accent`}
          />
          {formErrors.expected_check_out && <p className="text-xs text-red-400">{formErrors.expected_check_out}</p>}
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-sm text-brand-muted">Daily rate</span>
          <Input
            placeholder="Daily rate"
            type="number"
            min="0"
            value={form.daily_rate}
            onChange={event => {
              onFormChange(current => ({ ...current, daily_rate: event.target.value }))
              onFormErrorsChange(current => ({ ...current, daily_rate: '' }))
            }}
            required
            className={`border-brand-line ${formErrors.daily_rate ? 'border-red-500' : ''} focus:border-brand-accent focus:ring-1 focus:ring-brand-accent`}
          />
          {formErrors.daily_rate && <p className="text-xs text-red-400">{formErrors.daily_rate}</p>}
        </div>
        <Select value={form.payment_method} onChange={event => onFormChange(current => ({ ...current, payment_method: event.target.value as PaymentMethod }))}>
          <option value="cash">Cash</option>
          <option value="transfer">Transfer</option>
        </Select>
        <Textarea placeholder="Notes" value={form.notes} onChange={event => onFormChange(current => ({ ...current, notes: event.target.value }))} />
        <p className="text-sm text-brand-muted">Total: ETB {total}</p>
        <div className="flex justify-end gap-3 border-t border-brand-line pt-5">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">Check in guest</Button>
        </div>
      </form>
    </Modal>
  )
}

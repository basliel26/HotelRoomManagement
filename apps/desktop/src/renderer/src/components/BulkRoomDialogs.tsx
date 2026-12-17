import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { RoomType } from '@hrm/domain'
import { useLocale } from '../context/LocaleContext'
import { Button, Input, Modal, Select } from './ui'

export type BulkRoomForm = { prefix: string; start: string; end: string; room_type_id: string; floor: string }
export type BulkRoomNumbers = { numbers: string[]; error: string }
export type BulkEditForm = { roomTypeId: string; floorEnabled: boolean; floor: string }

const emptyBulkRoom: BulkRoomForm = { prefix: '', start: '', end: '', room_type_id: '', floor: '' }

function buildRoomNumbers(prefix: string, startValue: string, endValue: string): BulkRoomNumbers {
  const startText = startValue.trim()
  const endText = endValue.trim()
  if (!/^\d+$/.test(startText) || !/^\d+$/.test(endText)) {
    return { numbers: [], error: 'Enter whole-number start and end values.' }
  }
  const start = Number(startText)
  const end = Number(endText)
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || end < start) {
    return { numbers: [], error: 'The end number must be equal to or greater than the start number.' }
  }
  const count = end - start + 1
  if (count > 200) return { numbers: [], error: 'Create no more than 200 rooms in one batch.' }
  const padding = startText.length
  const cleanPrefix = prefix.trim()
  return {
    numbers: Array.from({ length: count }, (_, index) => `${cleanPrefix}${String(start + index).padStart(padding, '0')}`),
    error: ''
  }
}

export function BulkCreateRoomsDialog({
  open,
  activeBranchId,
  defaultRoomTypeId,
  roomTypes,
  busy,
  error,
  onClose,
  onSubmit
}: {
  open: boolean
  activeBranchId: string
  defaultRoomTypeId: string
  roomTypes: RoomType[]
  busy: boolean
  error: string
  onClose: () => void
  onSubmit: (form: BulkRoomForm, preview: BulkRoomNumbers) => void
}) {
  const { t } = useLocale()
  const [form, setForm] = useState<BulkRoomForm>({ ...emptyBulkRoom })
  const wasOpen = useRef(false)
  const preview = buildRoomNumbers(form.prefix, form.start, form.end)

  useEffect(() => {
    if (open && !wasOpen.current) setForm({ ...emptyBulkRoom, room_type_id: defaultRoomTypeId })
    wasOpen.current = open
  }, [open, defaultRoomTypeId])

  function updateForm<K extends keyof BulkRoomForm>(key: K, value: BulkRoomForm[K]) {
    setForm(current => ({ ...current, [key]: value }))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSubmit(form, preview)
  }

  return (
    <Modal
      open={open}
      onClose={() => { if (!busy) onClose() }}
      title="Add rooms in bulk"
      description="Create a consecutive room-number range for the selected branch."
    >
      <form onSubmit={handleSubmit} className="grid gap-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2 sm:col-span-2">
            <label className="text-sm font-medium">Room number prefix (optional)</label>
            <Input value={form.prefix} onChange={event => updateForm('prefix', event.target.value)} placeholder="For example, A-" />
          </div>
          <div className="grid gap-2">
            <label className="text-sm font-medium">Start number</label>
            <Input value={form.start} onChange={event => updateForm('start', event.target.value)} inputMode="numeric" pattern="[0-9]*" placeholder="101" required />
          </div>
          <div className="grid gap-2">
            <label className="text-sm font-medium">End number</label>
            <Input value={form.end} onChange={event => updateForm('end', event.target.value)} inputMode="numeric" pattern="[0-9]*" placeholder="110" required />
          </div>
          <div className="grid gap-2 sm:col-span-2">
            <label className="text-sm font-medium">Room type</label>
            <Select value={form.room_type_id} onChange={event => updateForm('room_type_id', event.target.value)} required>
              <option value="">Select type</option>
              {roomTypes.map(type => <option key={type.id} value={type.id}>{type.name}</option>)}
            </Select>
          </div>
          <div className="grid gap-2 sm:col-span-2">
            <label className="text-sm font-medium">Floor (optional)</label>
            <Input value={form.floor} onChange={event => updateForm('floor', event.target.value)} placeholder="For example, 1" />
          </div>
        </div>
        {(form.start || form.end) && (
          <p className="text-sm text-brand-muted" aria-live="polite">
            {preview.error || t('Will create {count} rooms: {numbers}.', { count: preview.numbers.length, numbers: `${preview.numbers.slice(0, 5).join(', ')}${preview.numbers.length > 5 ? ', …' : ''}` })}
          </p>
        )}
        {error && <p className="rounded-lg bg-brand-dangerBg px-3 py-2 text-sm text-brand-danger" role="alert">{error}</p>}
        <div className="flex justify-end gap-3 border-t border-brand-line pt-5">
          <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={busy || !preview.numbers.length || !form.room_type_id || !activeBranchId}>
            {busy ? t('Creating…') : t('Create {count} rooms', { count: preview.numbers.length || '' })}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export function BulkEditRoomsDialog({
  open,
  roomCount,
  roomTypes,
  busy,
  error,
  onClose,
  onSubmit
}: {
  open: boolean
  roomCount: number
  roomTypes: RoomType[]
  busy: boolean
  error: string
  onClose: () => void
  onSubmit: (form: BulkEditForm) => void
}) {
  const { t } = useLocale()
  const [form, setForm] = useState<BulkEditForm>({ roomTypeId: '', floorEnabled: false, floor: '' })

  useEffect(() => {
    if (open) setForm({ roomTypeId: '', floorEnabled: false, floor: '' })
  }, [open])

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSubmit(form)
  }

  return (
    <Modal
      open={open}
      onClose={() => { if (!busy) onClose() }}
      title="Edit selected rooms"
      description={t('Apply shared room details to {count} selected rooms.', { count: roomCount })}
    >
      <form onSubmit={handleSubmit} className="grid gap-5">
        <div className="grid gap-2">
          <label className="text-sm font-medium">Room type</label>
          <Select value={form.roomTypeId} onChange={event => setForm(current => ({ ...current, roomTypeId: event.target.value }))}>
            <option value="">No change</option>
            {roomTypes.map(type => <option key={type.id} value={type.id}>{type.name}</option>)}
          </Select>
        </div>
        <div className="grid gap-3">
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" checked={form.floorEnabled} onChange={event => setForm(current => ({ ...current, floorEnabled: event.target.checked }))} className="h-4 w-4 accent-emerald-600" />
            Update floor
          </label>
          <Input value={form.floor} onChange={event => setForm(current => ({ ...current, floor: event.target.value }))} placeholder="Leave empty to clear the floor" disabled={!form.floorEnabled} />
        </div>
        {error && <p className="rounded-lg bg-brand-dangerBg px-3 py-2 text-sm text-brand-danger" role="alert">{error}</p>}
        <div className="flex justify-end gap-3 border-t border-brand-line pt-5">
          <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={busy}>{busy ? 'Updating…' : 'Update selected'}</Button>
        </div>
      </form>
    </Modal>
  )
}

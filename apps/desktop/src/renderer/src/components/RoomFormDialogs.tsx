import type { FormEvent } from 'react'
import type { RoomType } from '@hrm/domain'
import { Button, Input, Modal, Select } from './ui'

export function RoomFormDialogs({
  typeOpen,
  editingType,
  typeName,
  typePrice,
  roomOpen,
  editingRoom,
  roomNumber,
  roomTypeId,
  floor,
  roomTypes,
  onTypeNameChange,
  onTypePriceChange,
  onTypeClose,
  onTypeSubmit,
  onRoomNumberChange,
  onRoomTypeChange,
  onFloorChange,
  onRoomClose,
  onRoomSubmit
}: {
  typeOpen: boolean
  editingType: boolean
  typeName: string
  typePrice: string
  roomOpen: boolean
  editingRoom: boolean
  roomNumber: string
  roomTypeId: string
  floor: string
  roomTypes: RoomType[]
  onTypeNameChange: (value: string) => void
  onTypePriceChange: (value: string) => void
  onTypeClose: () => void
  onTypeSubmit: (event: FormEvent<HTMLFormElement>) => void
  onRoomNumberChange: (value: string) => void
  onRoomTypeChange: (value: string) => void
  onFloorChange: (value: string) => void
  onRoomClose: () => void
  onRoomSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  return (
    <>
      <Modal open={typeOpen} onClose={onTypeClose} title={editingType ? 'Edit room type' : 'Add room type'} description="Used as a base for room inventory and daily rates." size="sm">
        <form onSubmit={onTypeSubmit} className="grid gap-5">
          <div className="grid gap-2"><label className="text-sm font-medium">Type name</label><Input value={typeName} onChange={event => onTypeNameChange(event.target.value)} placeholder="Standard" required /></div>
          <div className="grid gap-2"><label className="text-sm font-medium">Base price</label><Input value={typePrice} onChange={event => onTypePriceChange(event.target.value)} type="number" min="0" required /></div>
          <div className="flex justify-end gap-3 border-t border-brand-line pt-5"><Button type="button" variant="secondary" onClick={onTypeClose}>Cancel</Button><Button type="submit" variant="primary">{editingType ? 'Save changes' : 'Create type'}</Button></div>
        </form>
      </Modal>

      <Modal open={roomOpen} onClose={onRoomClose} title={editingRoom ? 'Edit room' : 'Add room'} description="Create a room inside the selected branch." size="sm">
        <form onSubmit={onRoomSubmit} className="grid gap-5">
          <div className="grid gap-2"><label className="text-sm font-medium">Room number</label><Input value={roomNumber} onChange={event => onRoomNumberChange(event.target.value)} placeholder="101" required /></div>
          <div className="grid gap-2"><label className="text-sm font-medium">Room type</label><Select value={roomTypeId} onChange={event => onRoomTypeChange(event.target.value)} required><option value="">Select type</option>{roomTypes.map(type => <option key={type.id} value={type.id}>{type.name}</option>)}</Select></div>
          <div className="grid gap-2"><label className="text-sm font-medium">Floor</label><Input value={floor} onChange={event => onFloorChange(event.target.value)} placeholder="Optional" /></div>
          <div className="flex justify-end gap-3 border-t border-brand-line pt-5"><Button type="button" variant="secondary" onClick={onRoomClose}>Cancel</Button><Button type="submit" variant="primary">{editingRoom ? 'Save changes' : 'Create room'}</Button></div>
        </form>
      </Modal>
    </>
  )
}

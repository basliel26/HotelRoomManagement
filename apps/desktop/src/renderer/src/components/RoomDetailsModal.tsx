import type { Rental, Room, RoomType } from '@hrm/domain'
import { useLocale } from '../context/LocaleContext'
import { Modal } from './ui'

export function RoomDetailsModal({
  room,
  roomType,
  occupant,
  onClose
}: {
  room: Room | null
  roomType?: RoomType
  occupant?: Rental
  onClose: () => void
}) {
  const { t } = useLocale()

  return (
    <Modal open={!!room} onClose={onClose} title="Room details" description={room ? t('Room {number}', { number: room.room_number }) : ''} size="sm">
      {room && (() => {
        const fields: Array<[string, string]> = [
          ['Room type', roomType?.name || 'Unassigned'],
          ['Base rate', roomType ? `ETB ${Number(roomType.base_price).toFixed(2)} per night` : '—'],
          ['Floor', room.floor || '—'],
          ['Availability', occupant ? 'Occupied' : 'Available'],
          ['Current guest', occupant?.customer_name || '—'],
          ['Expected checkout', occupant?.expected_check_out ? String(occupant.expected_check_out).replace('T', ' ').slice(0, 16) : '—'],
          ['Notes', room.notes || '—']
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
  )
}

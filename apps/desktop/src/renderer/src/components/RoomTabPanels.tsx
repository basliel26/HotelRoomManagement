import { useMemo } from 'react'
import { Building2, Eye, Pencil, Tags, Trash2 } from 'lucide-react'
import type { Room, RoomType } from '@hrm/domain'
import { useLocale } from '../context/LocaleContext'
import type { PaginationResult } from '../lib/usePagination'
import { Button, OverflowMenu, Pagination } from './ui'

export function RoomInventoryPanel({
  roomTypes,
  pagination,
  hasResults,
  hasSearch,
  isAdmin,
  canSelectRooms,
  selectedRoomIds,
  onToggleSelection,
  onDetails,
  onEdit,
  onDelete
}: {
  roomTypes: RoomType[]
  pagination: PaginationResult<Room>
  hasResults: boolean
  hasSearch: boolean
  isAdmin: boolean
  canSelectRooms: boolean
  selectedRoomIds: string[]
  onToggleSelection: (roomId: string) => void
  onDetails: (room: Room) => void
  onEdit: (room: Room) => void
  onDelete: (room: Room) => void
}) {
  const { t } = useLocale()
  const roomTypeById = useMemo(() => new Map(roomTypes.map(type => [type.id, type] as const)), [roomTypes])

  return (
    <>
      <div className="divide-y divide-brand-line">
        {pagination.pageItems.map(room => {
          const type = roomTypeById.get(room.room_type_id)
          return (
            <div key={room.id} className="flex items-center gap-4 px-5 py-5 hover:bg-brand-bg/60">
              {canSelectRooms && (
                <input
                  type="checkbox"
                  checked={selectedRoomIds.includes(room.id)}
                  onChange={() => onToggleSelection(room.id)}
                  aria-label={t('Select room {number}', { number: room.room_number })}
                  className="h-4 w-4 shrink-0 accent-emerald-600"
                />
              )}
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-brand-accent"><Building2 className="h-5 w-5" /></div>
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-brand-text">Room {room.room_number}</div>
                <div className="mt-1 text-sm text-brand-muted">{type?.name || 'Unassigned type'}{room.floor ? ` • Floor ${room.floor}` : ''}</div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => onDetails(room)}><Eye className="mr-1.5 h-3.5 w-3.5" />Details</Button>
                {isAdmin && (
                  <>
                    <Button variant="secondary" size="sm" onClick={() => onEdit(room)}>Edit</Button>
                    <OverflowMenu
                      label={`More actions for room ${room.room_number}`}
                      actions={[
                        { label: 'Delete room', icon: <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />, onSelect: () => onDelete(room), destructive: true }
                      ]}
                    />
                  </>
                )}
              </div>
            </div>
          )
        })}
        {!hasResults && <div className="px-5 py-14 text-center text-sm text-brand-muted">{hasSearch ? 'No rooms match your search.' : 'No rooms yet.'}</div>}
      </div>
      <Pagination
        page={pagination.page}
        pageSize={pagination.pageSize}
        total={pagination.total}
        onPageChange={pagination.setPage}
        onPageSizeChange={pagination.setPageSize}
      />
    </>
  )
}

export function RoomTypesPanel({
  pagination,
  hasResults,
  hasSearch,
  isAdmin,
  onEdit,
  onDelete
}: {
  pagination: PaginationResult<RoomType>
  hasResults: boolean
  hasSearch: boolean
  isAdmin: boolean
  onEdit: (roomType: RoomType) => void
  onDelete: (roomType: RoomType) => void
}) {
  const { t } = useLocale()

  return (
    <>
      <div className="divide-y divide-brand-line">
        {pagination.pageItems.map(type => (
          <div key={type.id} className="flex items-center gap-4 px-5 py-5 hover:bg-brand-bg/60">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-brand-accent"><Tags className="h-5 w-5" /></div>
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-brand-text">{type.name}</div>
              <div className="mt-1 text-sm text-brand-muted">{t('Base rate ETB {amount}', { amount: Number(type.base_price).toFixed(2) })}</div>
            </div>
            {isAdmin && (
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => onEdit(type)}><Pencil className="mr-1.5 h-3.5 w-3.5" />Edit</Button>
                <OverflowMenu
                  label={`More actions for ${type.name}`}
                  actions={[
                    { label: 'Delete room type', icon: <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />, onSelect: () => onDelete(type), destructive: true }
                  ]}
                />
              </div>
            )}
          </div>
        ))}
        {!hasResults && <div className="px-5 py-14 text-center text-sm text-brand-muted">{hasSearch ? 'No room types match your search.' : 'No room types yet.'}</div>}
      </div>
      <Pagination
        page={pagination.page}
        pageSize={pagination.pageSize}
        total={pagination.total}
        onPageChange={pagination.setPage}
        onPageSizeChange={pagination.setPageSize}
      />
    </>
  )
}

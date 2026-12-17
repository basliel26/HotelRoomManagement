import { useCallback, useEffect, useMemo, useState } from 'react'
import { Building2, Plus, Search, Tags } from 'lucide-react'
import { db } from '../lib/db'
import { useAuth } from '../context/AuthContext'
import { useBranch } from '../context/BranchContext'
import { BranchPicker } from '../components/BranchPicker'
import { BulkCreateRoomsDialog, BulkEditRoomsDialog, type BulkEditForm, type BulkRoomForm, type BulkRoomNumbers } from '../components/BulkRoomDialogs'
import { RoomDetailsModal } from '../components/RoomDetailsModal'
import { RoomFormDialogs } from '../components/RoomFormDialogs'
import { RoomInventoryPanel, RoomTypesPanel } from '../components/RoomTabPanels'
import { useSyncRefresh } from '../lib/useSyncRefresh'
import { Page, PageHeader, Card, Button, Input, ConfirmDialog, SlidingTabs } from '../components/ui'
import { toast } from 'sonner'
import { usePagination } from '../lib/usePagination'
import { userFacingError } from '../lib/userFacingError'
import { LocalizedContent, useLocale } from '../context/LocaleContext'
import type { Rental, Room, RoomType } from '@hrm/domain'

type DeleteTarget = { kind:'room'; item:Room } | { kind:'type'; item:RoomType }
const roomTabs = [
  { id:'rooms', label:'Rooms', icon:<Building2 className="h-4 w-4" /> },
  { id:'types', label:'Room types', icon:<Tags className="h-4 w-4" /> }
] as const

export function RoomsPage() {
  const { profile } = useAuth()
  const { t } = useLocale()
  const { branchId } = useBranch()
  const [types, setTypes] = useState<RoomType[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [roomRentals, setRoomRentals] = useState<Rental[]>([])
  const [detailRoom, setDetailRoom] = useState<Room | null>(null)
  const [view, setView] = useState<'rooms' | 'types'>('rooms')
  const [search, setSearch] = useState('')
  const [typeOpen, setTypeOpen] = useState(false)
  const [roomOpen, setRoomOpen] = useState(false)
  const [editingTypeId, setEditingTypeId] = useState<string | null>(null)
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null)
  const [typeName, setTypeName] = useState('')
  const [typePrice, setTypePrice] = useState('1000')
  const [roomNo, setRoomNo] = useState('')
  const [roomTypeId, setRoomTypeId] = useState('')
  const [floor, setFloor] = useState('')
  const [selectedRoomIds, setSelectedRoomIds] = useState<string[]>([])
  const [bulkCreateOpen, setBulkCreateOpen] = useState(false)
  const [bulkCreateError, setBulkCreateError] = useState('')
  const [bulkCreateBusy, setBulkCreateBusy] = useState(false)
  const [bulkEditOpen, setBulkEditOpen] = useState(false)
  const [bulkEditError, setBulkEditError] = useState('')
  const [bulkEditBusy, setBulkEditBusy] = useState(false)
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null)
  const isAdmin = profile?.role === 'admin'
  const activeBranchId = isAdmin ? (branchId || '') : (profile?.branch_id || '')

  const load = useCallback(async () => {
    const b = isAdmin ? (branchId || null) : (profile?.branch_id || null)
    const [roomTypes, roomRows, rentalRows] = await Promise.all([
      db.list('room_types', b),
      db.list('rooms', b),
      db.list('rentals', b)
    ])
    setTypes(roomTypes)
    setRooms(roomRows)
    setRoomRentals(rentalRows)
  }, [isAdmin, profile?.branch_id, branchId])
  useEffect(() => { load() }, [profile?.id, load])
  useSyncRefresh(load)
  useEffect(() => { setSelectedRoomIds([]) }, [activeBranchId, view])

  function clearType() { setEditingTypeId(null); setTypeName(''); setTypePrice('1000') }
  function clearRoom() { setEditingRoomId(null); setRoomNo(''); setFloor(''); setRoomTypeId('') }

  function openType(type?: RoomType) {
    if (!isAdmin) return
    if (type) { setEditingTypeId(type.id); setTypeName(type.name); setTypePrice(String(type.base_price)) }
    else clearType()
    setTypeOpen(true)
  }
  function openRoom(room?: Room) {
    if (!isAdmin) return
    if (room) { setEditingRoomId(room.id); setRoomNo(room.room_number); setRoomTypeId(room.room_type_id); setFloor(room.floor || '') }
    else { clearRoom(); setRoomTypeId(visibleTypes[0]?.id || '') }
    setRoomOpen(true)
  }

  async function saveType(event: React.FormEvent) {
    event.preventDefault()
    if (!activeBranchId) return toast.error(t('Select a branch first.'))
    const name = typeName.trim()
    const price = Number(typePrice)
    if (!name) return toast.error(t('Type name is required.'))
    if (!Number.isFinite(price) || price < 0) return toast.error(t('Base price must be 0 or more.'))
    const duplicate = types.find(type => type.branch_id === activeBranchId && type.name.toLowerCase() === name.toLowerCase() && type.id !== editingTypeId)
    if (duplicate) return toast.error(t('A room type with this name already exists.'))
    try {
      const wasEditing = Boolean(editingTypeId)
      await db.upsert('room_types', { ...(editingTypeId ? { id: editingTypeId } : {}), name, base_price: price, branch_id: activeBranchId })
      clearType(); setTypeOpen(false); await load(); toast.success(t(wasEditing ? 'Room type updated.' : 'Room type created.'))
    } catch (error) { toast.error(userFacingError(error, 'Could not save this room type. Check the details and try again.', 'Save room type')) }
  }

  async function saveRoom(event: React.FormEvent) {
    event.preventDefault()
    if (!activeBranchId) return toast.error(t('Select a branch first.'))
    const roomNumber = roomNo.trim()
    if (!roomNumber) return toast.error(t('Room number is required.'))
    if (!roomTypeId) return toast.error(t('Select a room type.'))
    const selectedType = types.find(type => type.id === roomTypeId)
    if (!selectedType || selectedType.branch_id !== activeBranchId) return toast.error(t('Selected room type does not belong to this branch.'))
    const duplicate = rooms.find(room => room.branch_id === activeBranchId && room.room_number.toLowerCase() === roomNumber.toLowerCase() && room.id !== editingRoomId)
    if (duplicate) return toast.error(t('A room with this number already exists.'))
    try {
      const wasEditing = Boolean(editingRoomId)
      await db.upsert('rooms', { ...(editingRoomId ? { id: editingRoomId } : {}), room_number: roomNumber, room_type_id: roomTypeId, branch_id: activeBranchId, floor: floor.trim(), notes: rooms.find(room => room.id === editingRoomId)?.notes || '' })
      clearRoom(); setRoomOpen(false); await load(); toast.success(t(wasEditing ? 'Room updated.' : 'Room created.'))
    } catch (error) { toast.error(userFacingError(error, 'Could not save this room. Check the details and try again.', 'Save room')) }
  }

  function openBulkCreate() {
    if (!isAdmin || !activeBranchId) return
    setBulkCreateError('')
    setBulkCreateOpen(true)
  }

  function toggleRoomSelection(roomId: string) {
    setSelectedRoomIds(current => current.includes(roomId)
      ? current.filter(id => id !== roomId)
      : [...current, roomId])
  }

  function togglePageRoomSelection() {
    const visibleIds = new Set(roomPagination.pageItems.map(room => room.id))
    const allPageSelected = roomPagination.pageItems.length > 0 && roomPagination.pageItems.every(room => selectedRoomIds.includes(room.id))
    setSelectedRoomIds(current => allPageSelected
      ? current.filter(id => !visibleIds.has(id))
      : Array.from(new Set([...current, ...visibleIds])))
  }

  function openBulkEdit() {
    setBulkEditError('')
    setBulkEditOpen(true)
  }

  async function saveBulkCreate(form: BulkRoomForm, preview: BulkRoomNumbers) {
    setBulkCreateError('')
    if (!isAdmin) return setBulkCreateError('Only administrators can add rooms.')
    if (!activeBranchId) return setBulkCreateError('Select a branch first.')
    const selectedType = visibleTypes.find(type => type.id === form.room_type_id)
    if (!selectedType || selectedType.branch_id !== activeBranchId) {
      return setBulkCreateError('Select a room type from the current branch.')
    }
    if (preview.error) return setBulkCreateError(preview.error)
    const existingNumbers = new Set(visibleRooms.map(room => room.room_number.toLowerCase()))
    const conflicts = preview.numbers.filter(number => existingNumbers.has(number.toLowerCase()))
    if (conflicts.length) {
      return setBulkCreateError(t('These room numbers already exist: {numbers}.', { numbers: `${conflicts.slice(0, 10).join(', ')}${conflicts.length > 10 ? ', …' : ''}` }))
    }

    setBulkCreateBusy(true)
    let created = 0
    const failures: string[] = []
    try {
      for (const roomNumber of preview.numbers) {
        try {
          await db.upsert('rooms', {
            room_number: roomNumber,
            room_type_id: selectedType.id,
            branch_id: activeBranchId,
            floor: form.floor.trim(),
            notes: ''
          })
          created += 1
        } catch (error) {
          failures.push(`${roomNumber}: ${userFacingError(error, 'Could not create this room.', 'Create room in batch')}`)
        }
      }

      setBulkCreateOpen(false)
      const summary = failures.length
        ? t('Created {created} of {total} rooms. Failed: {details}', { created, total: preview.numbers.length, details: `${failures.slice(0, 5).join('; ')}${failures.length > 5 ? '; …' : ''}` })
        : t('Created {count} rooms.', { count: created })
      if (failures.length) toast.error(summary)
      else toast.success(summary)
      try {
        await load()
      } catch (error) {
        toast.error(`${summary} ${userFacingError(error, 'The room list could not be refreshed. Try again in a moment.', 'Refresh rooms after batch creation')}`)
      }
    } finally {
      setBulkCreateBusy(false)
    }
  }

  async function saveBulkEdit(form: BulkEditForm) {
    setBulkEditError('')
    if (!isAdmin) return setBulkEditError('Only administrators can edit rooms.')
    if (!activeBranchId) return setBulkEditError('Select a branch first.')
    if (!form.roomTypeId && !form.floorEnabled) return setBulkEditError('Choose at least one field to update.')
    if (form.roomTypeId && !visibleTypes.some(type => type.id === form.roomTypeId && type.branch_id === activeBranchId)) {
      return setBulkEditError('Select a room type from the current branch.')
    }
    const selected = visibleRooms.filter(room => selectedRoomIds.includes(room.id))
    if (!selected.length) return setBulkEditError('Select at least one room.')

    setBulkEditBusy(true)
    let updated = 0
    const failures: Array<{ id:string; message:string }> = []
    try {
      for (const room of selected) {
        try {
          await db.upsert('rooms', {
            ...room,
            ...(form.roomTypeId ? { room_type_id: form.roomTypeId } : {}),
            ...(form.floorEnabled ? { floor: form.floor.trim() } : {})
          })
          updated += 1
        } catch (error) {
          failures.push({ id:room.id, message:`${room.room_number}: ${userFacingError(error, 'Could not update this room.', 'Update room in batch')}` })
        }
      }
      setBulkEditOpen(false)
      const summary = failures.length
        ? t('Updated {updated} of {total} rooms. Failed: {details}', { updated, total: selected.length, details: `${failures.slice(0, 5).map(failure=>failure.message).join('; ')}${failures.length > 5 ? '; …' : ''}` })
        : t('Updated {count} rooms.', { count: updated })
      setSelectedRoomIds(failures.map(failure=>failure.id))
      if (failures.length) toast.error(summary)
      else toast.success(summary)
      try {
        await load()
      } catch (error) {
        toast.error(`${summary} ${userFacingError(error, 'The room list could not be refreshed. Try again in a moment.', 'Refresh rooms after batch update')}`)
      }
    } finally {
      setBulkEditBusy(false)
    }
  }

  async function confirmBulkDelete() {
    if (!isAdmin) throw new Error('Only administrators can delete rooms.')
    if (!activeBranchId) throw new Error('Select a branch first.')
    const selected = visibleRooms.filter(room => selectedRoomIds.includes(room.id))
    const rentals = await db.list('rentals', activeBranchId)
    const blocked = selected.filter(room => rentals.some(rental => rental.room_id === room.id && rental.status === 'active'))
    const deletable = selected.filter(room => !blocked.some(blockedRoom => blockedRoom.id === room.id))
    let deleted = 0
    const failures: Array<{ id:string; message:string }> = []
    for (const room of deletable) {
      try {
        await db.remove('rooms', room.id)
        deleted += 1
      } catch (error) {
        failures.push({ id:room.id, message:`${room.room_number}: ${userFacingError(error, 'Could not delete this room.', 'Delete room in batch')}` })
      }
    }

    const remainingIds = [...blocked.map(room => room.id), ...failures.map(failure => failure.id)]
    setSelectedRoomIds(remainingIds)
    const blockedText = blocked.length ? t(' Skipped {count} with active rentals ({rooms}).', { count: blocked.length, rooms: blocked.map(room => room.room_number).join(', ') }) : ''
    const failureText = failures.length ? t(' Failed: {details}', { details: `${failures.slice(0, 5).map(failure=>failure.message).join('; ')}${failures.length > 5 ? '; …' : ''}` }) : ''
    const summary = t('Deleted {deleted} of {total} rooms.{blocked}{failures}', { deleted, total: selected.length, blocked: blockedText, failures: failureText })
    if (blocked.length || failures.length) toast.warning(summary)
    else toast.success(summary)
    try {
      await load()
    } catch (error) {
      toast.error(`${summary} ${userFacingError(error, 'The room list could not be refreshed. Try again in a moment.', 'Refresh rooms after batch deletion')}`)
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    if (deleteTarget.kind === 'type') {
      if (rooms.some(room => room.room_type_id === deleteTarget.item.id)) throw new Error('Cannot delete a room type that is used by rooms.')
      await db.remove('room_types', deleteTarget.item.id)
      await load()
      toast.success(t('Room type deleted.'))
      return
    }
    const rentals = await db.list('rentals', deleteTarget.item.branch_id)
    if (rentals.some(rental => rental.room_id === deleteTarget.item.id && rental.status === 'active')) throw new Error('Cannot delete a room with an active rental.')
    await db.remove('rooms', deleteTarget.item.id)
    await load()
    toast.success(t('Room deleted.'))
  }

  const visibleTypes = activeBranchId ? types.filter(type => type.branch_id === activeBranchId) : types
  const visibleRooms = activeBranchId ? rooms.filter(room => room.branch_id === activeBranchId) : rooms
  const filteredRooms = useMemo(() => visibleRooms.filter(room =>
    `${room.room_number} ${room.floor} ${types.find(type => type.id === room.room_type_id)?.name || ''}`.toLowerCase().includes(search.toLowerCase())
  ), [visibleRooms, types, search])
  const filteredTypes = useMemo(() => visibleTypes.filter(type =>
    `${type.name} ${type.base_price}`.toLowerCase().includes(search.toLowerCase())
  ), [visibleTypes, search])
  const roomPagination = usePagination(filteredRooms, `${activeBranchId}|${search}`)
  const typePagination = usePagination(filteredTypes, `${activeBranchId}|${search}`)
  const allPageRoomsSelected = roomPagination.pageItems.length > 0 && roomPagination.pageItems.every(room => selectedRoomIds.includes(room.id))

  return (
    <LocalizedContent><Page>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader title="Rooms" description="Manage room inventory and pricing." className="sm:hidden" />
        <div className="flex flex-wrap items-center gap-3">
          <BranchPicker />
          {isAdmin && (
            <div className="flex flex-wrap gap-2">
              {view === 'rooms' && (
                <Button onClick={openBulkCreate} variant="secondary" disabled={!activeBranchId || !visibleTypes.length}>
                  <Plus className="mr-2 h-4 w-4" />Add multiple
                </Button>
              )}
              <Button onClick={() => view === 'rooms' ? openRoom() : openType()} variant="primary" disabled={!activeBranchId}>
                <Plus className="mr-2 h-4 w-4" />{view === 'rooms' ? 'Add room' : 'Add type'}
              </Button>
            </div>
          )}
        </div>
      </div>
      <SlidingTabs tabs={roomTabs} activeTab={view} onChange={setView} ariaLabel="Room inventory sections" idPrefix="rooms">
        <Card className="p-0 overflow-visible">
          <div className="border-b border-brand-line px-5 py-4">
            <div className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
              <Input value={search} onChange={event=>setSearch(event.target.value)} placeholder={view === 'rooms' ? 'Search rooms' : 'Search room types'} aria-label={t(view === 'rooms' ? 'Search rooms' : 'Search room types')} className="pl-10" />
            </div>
            {view === 'rooms' && isAdmin && activeBranchId && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Button variant="secondary" size="sm" onClick={togglePageRoomSelection} disabled={!roomPagination.pageItems.length}>
                    {allPageRoomsSelected ? 'Clear page' : 'Select page'}
                  </Button>
                  <span className="text-sm text-brand-muted" aria-live="polite">{selectedRoomIds.length} selected</span>
                </div>
                {selectedRoomIds.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" size="sm" onClick={openBulkEdit}>Edit selected</Button>
                    <Button variant="danger" size="sm" onClick={() => setBulkDeleteOpen(true)}>Delete selected</Button>
                  </div>
                )}
              </div>
            )}
          </div>

          {view === 'rooms' ? (
            <RoomInventoryPanel
              roomTypes={types}
              pagination={roomPagination}
              hasResults={Boolean(filteredRooms.length)}
              hasSearch={Boolean(search)}
              isAdmin={isAdmin}
              canSelectRooms={isAdmin && Boolean(activeBranchId)}
              selectedRoomIds={selectedRoomIds}
              onToggleSelection={toggleRoomSelection}
              onDetails={setDetailRoom}
              onEdit={openRoom}
              onDelete={room => setDeleteTarget({ kind: 'room', item: room })}
            />
          ) : (
            <RoomTypesPanel
              pagination={typePagination}
              hasResults={Boolean(filteredTypes.length)}
              hasSearch={Boolean(search)}
              isAdmin={isAdmin}
              onEdit={openType}
              onDelete={type => setDeleteTarget({ kind: 'type', item: type })}
            />
          )}
        </Card>
      </SlidingTabs>

      <RoomDetailsModal
        room={detailRoom}
        roomType={detailRoom ? types.find(type => type.id === detailRoom.room_type_id) : undefined}
        occupant={detailRoom ? roomRentals.find(rental => rental.room_id === detailRoom.id && rental.status === 'active') : undefined}
        onClose={() => setDetailRoom(null)}
      />

      <RoomFormDialogs
        typeOpen={typeOpen}
        editingType={Boolean(editingTypeId)}
        typeName={typeName}
        typePrice={typePrice}
        roomOpen={roomOpen}
        editingRoom={Boolean(editingRoomId)}
        roomNumber={roomNo}
        roomTypeId={roomTypeId}
        floor={floor}
        roomTypes={visibleTypes}
        onTypeNameChange={setTypeName}
        onTypePriceChange={setTypePrice}
        onTypeClose={() => { setTypeOpen(false); clearType() }}
        onTypeSubmit={saveType}
        onRoomNumberChange={setRoomNo}
        onRoomTypeChange={setRoomTypeId}
        onFloorChange={setFloor}
        onRoomClose={() => { setRoomOpen(false); clearRoom() }}
        onRoomSubmit={saveRoom}
      />
      <BulkCreateRoomsDialog
        open={bulkCreateOpen}
        activeBranchId={activeBranchId}
        defaultRoomTypeId={visibleTypes[0]?.id || ''}
        roomTypes={visibleTypes}
        busy={bulkCreateBusy}
        error={bulkCreateError}
        onClose={() => setBulkCreateOpen(false)}
        onSubmit={saveBulkCreate}
      />
      <BulkEditRoomsDialog
        open={bulkEditOpen}
        roomCount={selectedRoomIds.length}
        roomTypes={visibleTypes}
        busy={bulkEditBusy}
        error={bulkEditError}
        onClose={() => setBulkEditOpen(false)}
        onSubmit={saveBulkEdit}
      />
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={()=>setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title={deleteTarget?.kind === 'type' ? 'Delete room type?' : 'Delete room?'}
        description={deleteTarget?.kind === 'type'
          ? t('Delete room type "{name}"? This action cannot be undone.', { name: deleteTarget.item.name })
          : deleteTarget?.kind === 'room'
            ? t('Delete room {number}? This action cannot be undone.', { number: deleteTarget.item.room_number })
            : ''}
        confirmLabel="Delete"
        confirmingLabel="Deleting..."
      />
      <ConfirmDialog
        open={bulkDeleteOpen}
        onClose={()=>setBulkDeleteOpen(false)}
        onConfirm={confirmBulkDelete}
        title="Delete selected rooms?"
        description={t('Remove {count} selected rooms from inventory? Rooms with active rentals will be skipped; room history is retained.', { count: selectedRoomIds.length })}
        confirmLabel="Delete selected"
        confirmingLabel="Deleting..."
      />
    </Page></LocalizedContent>
  )
}

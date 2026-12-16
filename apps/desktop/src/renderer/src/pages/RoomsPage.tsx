import { useEffect, useMemo, useState } from 'react'
import { Building2, Plus, Search, Tags } from 'lucide-react'
import { db } from '../lib/db'
import { useAuth } from '../context/AuthContext'
import { useBranch } from '../context/BranchContext'
import { BranchPicker } from '../components/BranchPicker'
import { useSyncRefresh } from '../lib/useSyncRefresh'
import { Page, PageHeader, Card, Button, Input, Select, Modal, ConfirmDialog, SlidingTabs } from '../components/ui'

type RoomType = { id:string; name:string; base_price:number; branch_id:string }
type Room = { id:string; room_number:string; room_type_id:string; branch_id:string; floor:string; notes:string }
type DeleteTarget = { kind:'room'; item:Room } | { kind:'type'; item:RoomType }
const roomTabs = [
  { id:'rooms', label:'Rooms', icon:<Building2 className="h-4 w-4" /> },
  { id:'types', label:'Room types', icon:<Tags className="h-4 w-4" /> }
] as const

export function RoomsPage() {
  const { profile } = useAuth()
  const { branchId } = useBranch()
  const [types, setTypes] = useState<RoomType[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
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
  const [msg, setMsg] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null)
  const isAdmin = profile?.role === 'admin'
  const activeBranchId = isAdmin ? (branchId || '') : (profile?.branch_id || '')

  async function load() {
    const b = isAdmin ? (branchId || null) : (profile?.branch_id || null)
    const [roomTypes, roomRows] = await Promise.all([db.list('room_types', b), db.list('rooms', b)])
    setTypes(roomTypes as RoomType[])
    setRooms(roomRows as Room[])
  }
  useEffect(() => { load() }, [profile?.id, branchId])
  useSyncRefresh(load)

  function clearType() { setEditingTypeId(null); setTypeName(''); setTypePrice('1000') }
  function clearRoom() { setEditingRoomId(null); setRoomNo(''); setFloor(''); setRoomTypeId('') }

  function openType(type?: RoomType) {
    if (!isAdmin) return
    setMsg('')
    if (type) { setEditingTypeId(type.id); setTypeName(type.name); setTypePrice(String(type.base_price)) }
    else clearType()
    setTypeOpen(true)
  }
  function openRoom(room?: Room) {
    if (!isAdmin) return
    setMsg('')
    if (room) { setEditingRoomId(room.id); setRoomNo(room.room_number); setRoomTypeId(room.room_type_id); setFloor(room.floor || '') }
    else { clearRoom(); setRoomTypeId(visibleTypes[0]?.id || '') }
    setRoomOpen(true)
  }

  async function saveType(event: React.FormEvent) {
    event.preventDefault()
    setMsg('')
    if (!activeBranchId) return setMsg('Select a branch first.')
    const name = typeName.trim()
    const price = Number(typePrice)
    if (!name) return setMsg('Type name is required.')
    if (!Number.isFinite(price) || price < 0) return setMsg('Base price must be 0 or more.')
    const duplicate = types.find(type => type.branch_id === activeBranchId && type.name.toLowerCase() === name.toLowerCase() && type.id !== editingTypeId)
    if (duplicate) return setMsg('A room type with this name already exists.')
    try {
      const wasEditing = Boolean(editingTypeId)
      await db.upsert('room_types', { ...(editingTypeId ? { id: editingTypeId } : {}), name, base_price: price, branch_id: activeBranchId })
      clearType(); setTypeOpen(false); await load(); setMsg(wasEditing ? 'Room type updated.' : 'Room type created.')
    } catch (error:any) { setMsg(error?.message || String(error)) }
  }

  async function saveRoom(event: React.FormEvent) {
    event.preventDefault()
    setMsg('')
    if (!activeBranchId) return setMsg('Select a branch first.')
    const roomNumber = roomNo.trim()
    if (!roomNumber) return setMsg('Room number is required.')
    if (!roomTypeId) return setMsg('Select a room type.')
    const selectedType = types.find(type => type.id === roomTypeId)
    if (!selectedType || selectedType.branch_id !== activeBranchId) return setMsg('Selected room type does not belong to this branch.')
    const duplicate = rooms.find(room => room.branch_id === activeBranchId && room.room_number.toLowerCase() === roomNumber.toLowerCase() && room.id !== editingRoomId)
    if (duplicate) return setMsg('A room with this number already exists.')
    try {
      const wasEditing = Boolean(editingRoomId)
      await db.upsert('rooms', { ...(editingRoomId ? { id: editingRoomId } : {}), room_number: roomNumber, room_type_id: roomTypeId, branch_id: activeBranchId, floor: floor.trim(), notes: rooms.find(room => room.id === editingRoomId)?.notes || '' })
      clearRoom(); setRoomOpen(false); await load(); setMsg(wasEditing ? 'Room updated.' : 'Room created.')
    } catch (error:any) { setMsg(error?.message || String(error)) }
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    if (deleteTarget.kind === 'type') {
      if (rooms.some(room => room.room_type_id === deleteTarget.item.id)) throw new Error('Cannot delete a room type that is used by rooms.')
      await db.remove('room_types', deleteTarget.item.id)
      await load()
      setMsg('Room type deleted.')
      return
    }
    const rentals = await db.list('rentals', deleteTarget.item.branch_id) as any[]
    if (rentals.some((rental:any) => rental.room_id === deleteTarget.item.id && rental.status === 'active')) throw new Error('Cannot delete a room with an active rental.')
    await db.remove('rooms', deleteTarget.item.id)
    await load()
    setMsg('Room deleted.')
  }

  const visibleTypes = activeBranchId ? types.filter(type => type.branch_id === activeBranchId) : types
  const visibleRooms = activeBranchId ? rooms.filter(room => room.branch_id === activeBranchId) : rooms
  const filteredRooms = useMemo(() => visibleRooms.filter(room =>
    `${room.room_number} ${room.floor} ${types.find(type => type.id === room.room_type_id)?.name || ''}`.toLowerCase().includes(search.toLowerCase())
  ), [visibleRooms, types, search])
  const filteredTypes = useMemo(() => visibleTypes.filter(type =>
    `${type.name} ${type.base_price}`.toLowerCase().includes(search.toLowerCase())
  ), [visibleTypes, search])

  return (
    <Page>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader title="Rooms" description="Manage room inventory and pricing." />
        <div className="flex flex-wrap items-center gap-3">
          <BranchPicker />
          {isAdmin && (
            <Button onClick={() => view === 'rooms' ? openRoom() : openType()} variant="primary" disabled={!activeBranchId}>
              <Plus className="mr-2 h-4 w-4" />{view === 'rooms' ? 'Add room' : 'Add type'}
            </Button>
          )}
        </div>
      </div>
      {msg && <div className="rounded-xl border border-brand-line bg-white px-4 py-3 text-sm text-brand-muted shadow-sm">{msg}</div>}

      <SlidingTabs tabs={roomTabs} activeTab={view} onChange={setView} ariaLabel="Room inventory sections" idPrefix="rooms">
        <Card className="p-0 overflow-hidden">
          <div className="border-b border-brand-line px-5 py-4">
            <div className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
              <Input value={search} onChange={event=>setSearch(event.target.value)} placeholder={view === 'rooms' ? 'Search rooms' : 'Search room types'} className="pl-10" />
            </div>
          </div>

          {view === 'rooms' ? (
            <div className="divide-y divide-brand-line">
              {filteredRooms.map(room => {
                const type = types.find(item => item.id === room.room_type_id)
                return (
                  <div key={room.id} className="flex items-center gap-4 px-5 py-5 hover:bg-brand-bg/60">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-brand-accent"><Building2 className="h-5 w-5" /></div>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-brand-text">Room {room.room_number}</div>
                      <div className="mt-1 text-sm text-brand-muted">{type?.name || 'Unassigned type'}{room.floor ? ` • Floor ${room.floor}` : ''}</div>
                    </div>
                    {isAdmin && <div className="flex gap-2"><Button variant="secondary" size="sm" onClick={()=>openRoom(room)}>Edit</Button><Button variant="danger" size="sm" onClick={()=>setDeleteTarget({ kind:'room', item:room })}>Delete</Button></div>}
                  </div>
                )
              })}
              {!filteredRooms.length && <div className="px-5 py-14 text-center text-sm text-brand-muted">{search ? 'No rooms match your search.' : 'No rooms yet.'}</div>}
            </div>
          ) : (
            <div className="divide-y divide-brand-line">
              {filteredTypes.map(type => (
                <div key={type.id} className="flex items-center gap-4 px-5 py-5 hover:bg-brand-bg/60">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-brand-accent"><Tags className="h-5 w-5" /></div>
                  <div className="min-w-0 flex-1"><div className="font-semibold text-brand-text">{type.name}</div><div className="mt-1 text-sm text-brand-muted">Base rate ETB {Number(type.base_price).toFixed(2)}</div></div>
                  {isAdmin && <div className="flex gap-2"><Button variant="secondary" size="sm" onClick={()=>openType(type)}>Edit</Button><Button variant="danger" size="sm" onClick={()=>setDeleteTarget({ kind:'type', item:type })}>Delete</Button></div>}
                </div>
              ))}
              {!filteredTypes.length && <div className="px-5 py-14 text-center text-sm text-brand-muted">{search ? 'No room types match your search.' : 'No room types yet.'}</div>}
            </div>
          )}
        </Card>
      </SlidingTabs>

      <Modal open={typeOpen} onClose={()=>{ setTypeOpen(false); clearType() }} title={editingTypeId ? 'Edit room type' : 'Add room type'} description="Used as a base for room inventory and daily rates." size="sm">
        <form onSubmit={saveType} className="grid gap-5">
          <div className="grid gap-2"><label className="text-sm font-medium">Type name</label><Input value={typeName} onChange={event=>setTypeName(event.target.value)} placeholder="Standard" required /></div>
          <div className="grid gap-2"><label className="text-sm font-medium">Base price</label><Input value={typePrice} onChange={event=>setTypePrice(event.target.value)} type="number" min="0" required /></div>
          <div className="flex justify-end gap-3 border-t border-brand-line pt-5"><Button type="button" variant="secondary" onClick={()=>{ setTypeOpen(false); clearType() }}>Cancel</Button><Button type="submit" variant="primary">{editingTypeId ? 'Save changes' : 'Create type'}</Button></div>
        </form>
      </Modal>

      <Modal open={roomOpen} onClose={()=>{ setRoomOpen(false); clearRoom() }} title={editingRoomId ? 'Edit room' : 'Add room'} description="Create a room inside the selected branch." size="sm">
        <form onSubmit={saveRoom} className="grid gap-5">
          <div className="grid gap-2"><label className="text-sm font-medium">Room number</label><Input value={roomNo} onChange={event=>setRoomNo(event.target.value)} placeholder="101" required /></div>
          <div className="grid gap-2"><label className="text-sm font-medium">Room type</label><Select value={roomTypeId} onChange={event=>setRoomTypeId(event.target.value)} required><option value="">Select type</option>{visibleTypes.map(type=><option key={type.id} value={type.id}>{type.name}</option>)}</Select></div>
          <div className="grid gap-2"><label className="text-sm font-medium">Floor</label><Input value={floor} onChange={event=>setFloor(event.target.value)} placeholder="Optional" /></div>
          <div className="flex justify-end gap-3 border-t border-brand-line pt-5"><Button type="button" variant="secondary" onClick={()=>{ setRoomOpen(false); clearRoom() }}>Cancel</Button><Button type="submit" variant="primary">{editingRoomId ? 'Save changes' : 'Create room'}</Button></div>
        </form>
      </Modal>
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={()=>setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title={deleteTarget?.kind === 'type' ? 'Delete room type?' : 'Delete room?'}
        description={deleteTarget?.kind === 'type'
          ? `Delete room type "${deleteTarget.item.name}"? This action cannot be undone.`
          : deleteTarget?.kind === 'room'
            ? `Delete room ${deleteTarget.item.room_number}? This action cannot be undone.`
            : ''}
        confirmLabel="Delete"
        confirmingLabel="Deleting..."
      />
    </Page>
  )
}

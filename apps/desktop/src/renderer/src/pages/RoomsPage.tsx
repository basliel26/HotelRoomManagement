import { useEffect, useState } from 'react'
import { db } from '../lib/db'
import { useAuth } from '../context/AuthContext'
import { useBranch } from '../context/BranchContext'
import { BranchPicker } from '../components/BranchPicker'
import { SyncBar } from '../components/SyncBar'
import { Page, PageHeader, Card, Button, Input, Select, Badge } from '../components/ui'

type RoomType = { id:string; name:string; base_price:number; branch_id:string }
type Room = { id:string; room_number:string; room_type_id:string; branch_id:string; floor:string; notes:string }

export function RoomsPage() {
  const { profile } = useAuth()
  const { branchId, branches } = useBranch()
  const [types, setTypes] = useState<RoomType[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [typeName, setTypeName] = useState('')
  const [typePrice, setTypePrice] = useState('1000')
  const [editingTypeId, setEditingTypeId] = useState<string | null>(null)
  const [roomNo, setRoomNo] = useState('')
  const [roomTypeId, setRoomTypeId] = useState('')
  const [floor, setFloor] = useState('')
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const isAdmin = profile?.role === 'admin'
  const activeBranchId = isAdmin ? (branchId || '') : (profile?.branch_id || '')
  const branchName = branches.find(b => b.id === activeBranchId)?.name

  async function load() {
    const b = isAdmin ? (branchId || null) : (profile?.branch_id || null)
    const t = await db.list('room_types', b) as any[]
    const r = await db.list('rooms', b) as any[]
    setTypes(t as RoomType[]); setRooms(r as Room[])
    if (roomTypeId && !t.find((x:any)=>x.id===roomTypeId)) setRoomTypeId('')
  }
  useEffect(() => { load() }, [profile?.id, branchId])
  useEffect(() => { if (!roomTypeId && types[0]) setRoomTypeId(types[0].id) }, [types, roomTypeId])

  function clearType() { setEditingTypeId(null); setTypeName(''); setTypePrice('1000') }
  function clearRoom() { setEditingRoomId(null); setRoomNo(''); setFloor('') }

  async function saveType(e: React.FormEvent) {
    e.preventDefault(); setMsg('')
    if (!isAdmin) return setMsg('Only admins can manage room types.')
    const bid = activeBranchId || types.find(t=>t.id===editingTypeId)?.branch_id || ''
    if (!bid) return setMsg('Select a branch first.')
    const name = typeName.trim()
    const price = Number(typePrice)
    if (!name) return setMsg('Type name is required.')
    if (!Number.isFinite(price) || price < 0) return setMsg('Base price must be 0 or more.')
    const dup = types.find(t => t.branch_id === bid && t.name.trim().toLowerCase() === name.toLowerCase() && t.id !== editingTypeId)
    if (dup) return setMsg('A room type with this name already exists in this branch.')
    try {
      await db.upsert('room_types', { ...(editingTypeId ? { id: editingTypeId } : {}), name, base_price: price, branch_id: bid })
      clearType(); await load(); setMsg(editingTypeId ? 'Room type updated (queued for sync).' : 'Room type saved (queued for sync).')
    } catch (err:any) { setMsg('Save failed: ' + (err?.message || String(err))) }
  }

  async function removeType(t: RoomType) {
    setMsg('')
    if (!isAdmin) return setMsg('Only admins can manage room types.')
    const inUse = rooms.find(r => r.room_type_id === t.id)
    if (inUse) return setMsg('Cannot delete a room type that is used by rooms.')
    if (!confirm(`Delete room type "${t.name}"?`)) return
    await db.remove('room_types', t.id)
    if (editingTypeId === t.id) clearType()
    await load(); setMsg('Room type deleted (queued for sync).')
  }

  async function saveRoom(e: React.FormEvent) {
    e.preventDefault(); setMsg('')
    if (!isAdmin) return setMsg('Only admins can manage rooms.')
    const bid = activeBranchId || types.find(t=>t.id===roomTypeId)?.branch_id || rooms.find(r=>r.id===editingRoomId)?.branch_id || ''
    if (!bid) return setMsg('Select a branch first.')
    if (!roomTypeId) return setMsg('Select a room type.')
    const room_number = roomNo.trim()
    if (!room_number) return setMsg('Room number is required.')
    const type = types.find(t=>t.id===roomTypeId)
    if (!type || type.branch_id !== bid) return setMsg('Selected room type does not belong to this branch.')
    const dup = rooms.find(r => r.branch_id === bid && r.room_number.trim().toLowerCase() === room_number.toLowerCase() && r.id !== editingRoomId)
    if (dup) return setMsg('A room with this number already exists in this branch.')
    try {
      await db.upsert('rooms', { ...(editingRoomId ? { id: editingRoomId } : {}), room_number, room_type_id: roomTypeId, branch_id: bid, floor: floor.trim(), notes: rooms.find(r=>r.id===editingRoomId)?.notes || '' })
      clearRoom(); await load(); setMsg(editingRoomId ? 'Room updated (queued for sync).' : 'Room saved (queued for sync).')
    } catch (err:any) { setMsg('Save failed: ' + (err?.message || String(err))) }
  }

  async function removeRoom(r: Room) {
    setMsg('')
    if (!isAdmin) return setMsg('Only admins can manage rooms.')
    const rentals = await db.list('rentals', r.branch_id) as any[]
    const hasActive = rentals.find((x:any) => x.room_id === r.id && x.status === 'active')
    if (hasActive) return setMsg('Cannot delete a room with an active rental.')
    if (!confirm(`Delete room ${r.room_number}?`)) return
    await db.remove('rooms', r.id)
    if (editingRoomId === r.id) clearRoom()
    await load(); setMsg('Room deleted (queued for sync).')
  }

  const visibleTypes = activeBranchId ? types.filter(t=>t.branch_id===activeBranchId) : types
  const visibleRooms = activeBranchId ? rooms.filter(r=>r.branch_id===activeBranchId) : rooms

  return (
    <Page>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <PageHeader title="Rooms" description="Manage room types and rooms per branch.{branchName ? ` (${branchName})` : ''}" />
        </div>
        <BranchPicker />
      </div>
      <SyncBar onSynced={load} />
      {msg && <Card>{msg}</Card>}
      {!activeBranchId && isAdmin && <Card className="text-yellow-400">Select a branch to add or edit room types/rooms.</Card>}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <PageHeader title="Room Types" description={isAdmin ? undefined : 'View only'} />
          {isAdmin && (
            <form onSubmit={saveType} className="grid gap-4 mb-6">
              <Input placeholder="Type name (e.g. Standard)" value={typeName} onChange={e=>setTypeName(e.target.value)} required />
              <Input placeholder="Base price" value={typePrice} onChange={e=>setTypePrice(e.target.value)} type="number" min="0" required />
              <div className="flex gap-3">
                <Button type="submit" variant="primary">{editingTypeId ? 'Update type' : 'Add type'}</Button>
                {editingTypeId && <Button type="button" variant="secondary" onClick={clearType}>Cancel</Button>}
              </div>
            </form>
          )}
          {visibleTypes.map(t => (
            <div key={t.id} className="flex items-center justify-between gap-3 border-b border-brand-line pb-3 last:border-0">
              <span>{t.name}</span>
              <div className="flex items-center gap-3">
                <span className="text-brand-muted">ETB {t.base_price}</span>
                {isAdmin && (
                  <>
                    <Button variant="secondary" size="sm" onClick={()=>{ setEditingTypeId(t.id); setTypeName(t.name); setTypePrice(String(t.base_price)); }}>Edit</Button>
                    <Button variant="danger" size="sm" onClick={()=>removeType(t)}>Delete</Button>
                  </>
                )}
              </div>
            </div>
          ))}
          {!visibleTypes.length && <div className="text-brand-muted">No room types yet.</div>}
        </Card>
        <Card>
          <PageHeader title="Rooms" />
          {isAdmin && (
            <form onSubmit={saveRoom} className="grid gap-4 mb-6">
              <Input placeholder="Room number" value={roomNo} onChange={e=>setRoomNo(e.target.value)} required />
              <Select value={roomTypeId} onChange={e=>setRoomTypeId(e.target.value)}>
                <option value="">Select type</option>
                {visibleTypes.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </Select>
              <Input placeholder="Floor (optional)" value={floor} onChange={e=>setFloor(e.target.value)} />
              <div className="flex gap-3">
                <Button type="submit" variant="primary">{editingRoomId ? 'Update room' : 'Add room'}</Button>
                {editingRoomId && <Button type="button" variant="secondary" onClick={clearRoom}>Cancel</Button>}
              </div>
            </form>
          )}
          {visibleRooms.map(r => (
            <div key={r.id} className="flex items-center justify-between gap-3 border-b border-brand-line pb-3 last:border-0">
              <span>Room {r.room_number}</span>
              <div className="flex items-center gap-3">
                <span className="text-brand-muted">{types.find(t=>t.id===r.room_type_id)?.name || ''}{r.floor ? ` • F${r.floor}` : ''}</span>
                {isAdmin && (
                  <>
                    <Button variant="secondary" size="sm" onClick={()=>{ setEditingRoomId(r.id); setRoomNo(r.room_number); setRoomTypeId(r.room_type_id); setFloor(r.floor||''); }}>Edit</Button>
                    <Button variant="danger" size="sm" onClick={()=>removeRoom(r)}>Delete</Button>
                  </>
                )}
              </div>
            </div>
          ))}
          {!visibleRooms.length && <div className="text-brand-muted">No rooms yet.</div>}
        </Card>
      </div>
    </Page>
  )
}

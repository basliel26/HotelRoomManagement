import { useEffect, useState } from 'react'
import { db } from '../lib/db'
import { useAuth } from '../context/AuthContext'

type RoomType = { id:string; name:string; base_price:number; branch_id:string }
type Room = { id:string; room_number:string; room_type_id:string; branch_id:string; floor:string; notes:string }

export function RoomsPage() {
  const { profile } = useAuth()
  const branchId = profile?.branch_id || ''
  const [types, setTypes] = useState<RoomType[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [typeName, setTypeName] = useState('')
  const [typePrice, setTypePrice] = useState('1000')
  const [roomNo, setRoomNo] = useState('')
  const [roomTypeId, setRoomTypeId] = useState('')
  const [floor, setFloor] = useState('')
  const [msg, setMsg] = useState('')

  async function load() {
    const t = await db.list('room_types', profile?.role === 'admin' ? null : branchId) as any[]
    const r = await db.list('rooms', profile?.role === 'admin' ? null : branchId) as any[]
    setTypes(t as RoomType[]); setRooms(r as Room[])
    if (!roomTypeId && t[0]) setRoomTypeId(t[0].id)
  }
  useEffect(() => { load() }, [profile?.id])

  async function addType(e: React.FormEvent) {
    e.preventDefault(); setMsg('')
    if (!branchId && profile?.role !== 'admin') return setMsg('No branch assigned')
    const bid = branchId || (rooms[0]?.branch_id ?? types[0]?.branch_id ?? '')
    if (!bid) return setMsg('Create/select a branch first (admin flow coming next).')
    await db.upsert('room_types', { name: typeName.trim(), base_price: Number(typePrice), branch_id: bid })
    setTypeName(''); await load(); setMsg('Room type saved (queued for sync).')
  }
  async function addRoom(e: React.FormEvent) {
    e.preventDefault(); setMsg('')
    const bid = branchId || types.find(t=>t.id===roomTypeId)?.branch_id || ''
    if (!bid) return setMsg('Branch required.')
    if (!roomTypeId) return setMsg('Select room type.')
    await db.upsert('rooms', { room_number: roomNo.trim(), room_type_id: roomTypeId, branch_id: bid, floor, notes: '' })
    setRoomNo(''); setFloor(''); await load(); setMsg('Room saved (queued for sync).')
  }

  return (
    <div className="page">
      <header className="page-header"><h1>Rooms</h1><p>Manage room types and rooms (local-first).</p></header>
      {msg && <div className="card" style={{ marginBottom: 12 }}>{msg}</div>}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
        <div className="card">
          <h3 style={{ marginTop:0, color:'#e7efe9' }}>Room Types</h3>
          <form onSubmit={addType} style={{ display:'grid', gap:8, marginBottom:12 }}>
            <input placeholder="Type name (e.g. Standard)" value={typeName} onChange={e=>setTypeName(e.target.value)} required style={inp}/>
            <input placeholder="Base price" value={typePrice} onChange={e=>setTypePrice(e.target.value)} type="number" min="0" required style={inp}/>
            <button style={btn}>Add type</button>
          </form>
          {types.map(t => <div key={t.id} style={row}><span>{t.name}</span><span style={{color:'#9aaca3'}}>ETB {t.base_price}</span></div>)}
          {!types.length && <div style={{color:'#9aaca3'}}>No room types yet.</div>}
        </div>
        <div className="card">
          <h3 style={{ marginTop:0, color:'#e7efe9' }}>Rooms</h3>
          <form onSubmit={addRoom} style={{ display:'grid', gap:8, marginBottom:12 }}>
            <input placeholder="Room number" value={roomNo} onChange={e=>setRoomNo(e.target.value)} required style={inp}/>
            <select value={roomTypeId} onChange={e=>setRoomTypeId(e.target.value)} style={inp}>
              <option value="">Select type</option>
              {types.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <input placeholder="Floor (optional)" value={floor} onChange={e=>setFloor(e.target.value)} style={inp}/>
            <button style={btn}>Add room</button>
          </form>
          {rooms.map(r => <div key={r.id} style={row}><span>Room {r.room_number}</span><span style={{color:'#9aaca3'}}>{types.find(t=>t.id===r.room_type_id)?.name || ''}</span></div>)}
          {!rooms.length && <div style={{color:'#9aaca3'}}>No rooms yet.</div>}
        </div>
      </div>
    </div>
  )
}
const inp: React.CSSProperties = { background:'#1d2522', border:'1px solid #2a3531', color:'#e7efe9', padding:'9px 10px', borderRadius:8 }
const btn: React.CSSProperties = { background:'#2fb67a', color:'#072016', border:'none', padding:'9px 10px', borderRadius:8, fontWeight:700, cursor:'pointer' }
const row: React.CSSProperties = { display:'flex', justifyContent:'space-between', padding:'8px 0', borderBottom:'1px solid #2a3531' }
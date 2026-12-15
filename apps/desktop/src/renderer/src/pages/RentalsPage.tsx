import { useEffect, useMemo, useState } from 'react'
import { db } from '../lib/db'
import { SyncBar } from '../components/SyncBar'
import { useAuth } from '../context/AuthContext'
import { calcTotal, nightsBetween } from '@hrm/domain'

type Room = { id:string; room_number:string; room_type_id:string; branch_id:string }
type RoomType = { id:string; name:string; base_price:number }
type Rental = any

export function RentalsPage() {
  const { profile } = useAuth()
  const branchId = profile?.branch_id || ''
  const [rooms, setRooms] = useState<Room[]>([])
  const [types, setTypes] = useState<RoomType[]>([])
  const [rentals, setRentals] = useState<Rental[]>([])
  const [msg, setMsg] = useState('')
  const [form, setForm] = useState({ room_id:'', customer_name:'', customer_phone:'', check_in:'', expected_check_out:'', daily_rate:'', payment_method:'cash', notes:'' })

  async function load() {
    const b = profile?.role === 'admin' ? null : branchId
    setRooms(await db.list('rooms', b) as any)
    setTypes(await db.list('room_types', b) as any)
    setRentals(await db.list('rentals', b) as any)
  }
  useEffect(()=>{ load() }, [profile?.id])

  const active = useMemo(()=>rentals.filter((r:any)=>r.status==='active'), [rentals])
  const occupied = new Set(active.map((r:any)=>r.room_id))
  const availableRooms = rooms.filter(r => !occupied.has(r.id))

  function onRoomChange(roomId:string) {
    const room = rooms.find(r=>r.id===roomId)
    const type = types.find(t=>t.id===room?.room_type_id)
    setForm(f => ({...f, room_id: roomId, daily_rate: f.daily_rate || (type ? String(type.base_price) : '')}))
  }

  const total = (form.daily_rate && form.check_in && form.expected_check_out)
    ? calcTotal(Number(form.daily_rate), form.check_in, form.expected_check_out) : 0

  async function createRental(e:React.FormEvent) {
    e.preventDefault(); setMsg('')
    if (!profile) return
    const room = rooms.find(r=>r.id===form.room_id)
    if (!room) return setMsg('Select a room')
    const bid = room.branch_id || branchId
    const payload = {
      room_id: room.id,
      receptionist_id: profile.id,
      branch_id: bid,
      customer_name: form.customer_name.trim(),
      customer_phone: form.customer_phone.trim(),
      customer_id_number: '',
      customer_id_scan_front: '',
      customer_id_scan_back: '',
      check_in: form.check_in,
      expected_check_out: form.expected_check_out,
      actual_check_out: null,
      daily_rate: Number(form.daily_rate),
      total_amount: total,
      payment_method: form.payment_method,
      status: 'active',
      notes: form.notes
    }
    await db.upsert('rentals', payload)
    setForm({ room_id:'', customer_name:'', customer_phone:'', check_in:'', expected_check_out:'', daily_rate:'', payment_method:'cash', notes:'' })
    await load(); setMsg('Checked in (queued). ' + nightsBetween(payload.check_in, payload.expected_check_out) + ' night(s), ETB ' + total + '.')
  }

  async function checkout(r:any) {
    await db.upsert('rentals', { ...r, status:'completed', actual_check_out: new Date().toISOString() })
    await load()
  }
  async function cancel(r:any) {
    await db.upsert('rentals', { ...r, status:'cancelled', actual_check_out: new Date().toISOString() })
    await load()
  }

  return (
    <div className="page">
      <header className="page-header"><h1>Rentals</h1><p>Check-in, checkout, extend, and cancel.</p></header>
      <SyncBar />
      {msg && <div className="card" style={{marginBottom:12}}>{msg}</div>}
      <div style={{display:'grid', gridTemplateColumns:'420px 1fr', gap:16}}>
        <div className="card">
          <h3 style={{marginTop:0,color:'#e7efe9'}}>New check-in</h3>
          <form onSubmit={createRental} style={{display:'grid', gap:8}}>
            <select value={form.room_id} onChange={e=>onRoomChange(e.target.value)} style={inp} required>
              <option value="">Select available room</option>
              {availableRooms.map(r => <option key={r.id} value={r.id}>Room {r.room_number}</option>)}
            </select>
            <input placeholder="Guest name" value={form.customer_name} onChange={e=>setForm({...form,customer_name:e.target.value})} style={inp} required />
            <input placeholder="Phone" value={form.customer_phone} onChange={e=>setForm({...form,customer_phone:e.target.value})} style={inp} />
            <label style={lbl}>Check-in<input type="datetime-local" value={form.check_in} onChange={e=>setForm({...form,check_in:e.target.value})} style={inp} required/></label>
            <label style={lbl}>Expected checkout<input type="datetime-local" value={form.expected_check_out} onChange={e=>setForm({...form,expected_check_out:e.target.value})} style={inp} required/></label>
            <input placeholder="Daily rate" type="number" min="0" value={form.daily_rate} onChange={e=>setForm({...form,daily_rate:e.target.value})} style={inp} required />
            <select value={form.payment_method} onChange={e=>setForm({...form,payment_method:e.target.value})} style={inp}>
              <option value="cash">Cash</option><option value="transfer">Transfer</option>
            </select>
            <textarea placeholder="Notes" value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} style={inp} />
            <div style={{color:'#9aaca3', fontSize:13}}>Total: ETB {total}</div>
            <button style={btn}>Check in</button>
          </form>
        </div>
        <div className="card">
          <h3 style={{marginTop:0,color:'#e7efe9'}}>Active rentals ({active.length})</h3>
          {active.map((r:any) => {
            const room = rooms.find(x=>x.id===r.room_id)
            return <div key={r.id} style={{padding:'10px 0', borderBottom:'1px solid #2a3531', display:'grid', gap:4}}>
              <div style={{display:'flex', justifyContent:'space-between'}}><strong style={{color:'#e7efe9'}}>{r.customer_name}</strong><span style={{color:'#9aaca3'}}>Room {room?.room_number || '?'}</span></div>
              <div style={{color:'#9aaca3', fontSize:13}}>In: {r.check_in?.replace('T',' ')} | Out: {r.expected_check_out?.replace('T',' ')} | ETB {r.total_amount}</div>
              <div style={{display:'flex', gap:8}}>
                <button style={smallBtn} onClick={()=>checkout(r)}>Checkout</button>
                <button style={smallBtnMuted} onClick={()=>cancel(r)}>Cancel</button>
              </div>
            </div>
          })}
          {!active.length && <div style={{color:'#9aaca3'}}>No active rentals.</div>}
        </div>
      </div>
    </div>
  )
}
const inp: React.CSSProperties = { background:'#1d2522', border:'1px solid #2a3531', color:'#e7efe9', padding:'9px 10px', borderRadius:8 }
const btn: React.CSSProperties = { background:'#2fb67a', color:'#072016', border:'none', padding:'10px 12px', borderRadius:8, fontWeight:700, cursor:'pointer' }
const smallBtn: React.CSSProperties = { background:'#2fb67a', color:'#072016', border:'none', padding:'6px 10px', borderRadius:6, fontWeight:700, cursor:'pointer' }
const smallBtnMuted: React.CSSProperties = { background:'transparent', color:'#fca5a5', border:'1px solid #5a2a2a', padding:'6px 10px', borderRadius:6, cursor:'pointer' }
const lbl: React.CSSProperties = { display:'grid', gap:4, color:'#9aaca3', fontSize:13 }
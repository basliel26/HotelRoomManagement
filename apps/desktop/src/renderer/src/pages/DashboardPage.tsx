import { useEffect, useState } from 'react'
import { db } from '../lib/db'
import { SyncBar } from '../components/SyncBar'
import { useAuth } from '../context/AuthContext'

export function DashboardPage() {
  const { profile } = useAuth()
  const [stats, setStats] = useState({ rooms:0, active:0, available:0, revenue:0 })
  async function load() {
    const b = profile?.role === 'admin' ? null : (profile?.branch_id || null)
    const rooms = await db.list('rooms', b) as any[]
    const rentals = await db.list('rentals', b) as any[]
    const active = rentals.filter(r=>r.status==='active')
    const revenue = rentals.filter(r=>r.status==='completed' || r.status==='active').reduce((s,r)=>s+Number(r.total_amount||0),0)
    setStats({ rooms: rooms.length, active: active.length, available: Math.max(0, rooms.length-active.length), revenue })
  }
  useEffect(()=>{ load() }, [profile?.id])
  const cards = [
    ['Rooms', stats.rooms],
    ['Occupied', stats.active],
    ['Available', stats.available],
    ['Revenue (all)', ETB ]
  ] as const
  return (
    <div className="page">
      <header className="page-header"><h1>Dashboard</h1><p>Branch overview, occupancy and revenue.</p></header>
      <SyncBar />
      <div style={{display:'grid', gridTemplateColumns:'repeat(4, minmax(0,1fr))', gap:12}}>
        {cards.map(([k,v]) => (
          <div key={k} className="card" style={{display:'grid', gap:6}}>
            <div style={{color:'#9aaca3', fontSize:13}}>{k}</div>
            <div style={{color:'#e7efe9', fontSize:28, fontWeight:700}}>{v}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
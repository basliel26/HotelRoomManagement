import { useEffect, useState } from 'react'
import { db } from '../lib/db'
import { SyncBar } from '../components/SyncBar'
import { useAuth } from '../context/AuthContext'

type Branch = { id:string; name:string; location:string; phone:string }

export function BranchesPage() {
  const { profile } = useAuth()
  const [items, setItems] = useState<Branch[]>([])
  const [name, setName] = useState(''); const [location, setLocation] = useState(''); const [phone, setPhone] = useState('')
  const [msg, setMsg] = useState('')
  async function load(){ setItems(await db.list('branches') as any[]) }
  useEffect(()=>{ load() }, [])
  if (profile?.role !== 'admin') return <div className="page"><div className="card">Admin only.</div></div>
  async function add(e:React.FormEvent){
    e.preventDefault(); setMsg('')
    await db.upsert('branches', { name:name.trim(), location:location.trim(), phone:phone.trim() })
    setName(''); setLocation(''); setPhone(''); await load(); setMsg('Branch saved (queued for sync).')
  }
  return (
    <div className="page">
      <header className="page-header"><h1>Branches</h1><p>Manage hotel branches.</p></header>
      <SyncBar />
      {msg && <div className="card" style={{marginBottom:12}}>{msg}</div>}
      <div className="card" style={{maxWidth:720}}>
        <form onSubmit={add} style={{display:'grid', gap:8, marginBottom:12}}>
          <input placeholder="Branch name" value={name} onChange={e=>setName(e.target.value)} required style={inp}/>
          <input placeholder="Location" value={location} onChange={e=>setLocation(e.target.value)} style={inp}/>
          <input placeholder="Phone" value={phone} onChange={e=>setPhone(e.target.value)} style={inp}/>
          <button style={btn}>Add branch</button>
        </form>
        {items.map(b => <div key={b.id} style={row}><span>{b.name}</span><span style={{color:'#9aaca3'}}>{b.location}</span></div>)}
        {!items.length && <div style={{color:'#9aaca3'}}>No branches yet. Add one before rooms/rentals.</div>}
      </div>
    </div>
  )
}
const inp: React.CSSProperties = { background:'#1d2522', border:'1px solid #2a3531', color:'#e7efe9', padding:'9px 10px', borderRadius:8 }
const btn: React.CSSProperties = { background:'#2fb67a', color:'#072016', border:'none', padding:'9px 10px', borderRadius:8, fontWeight:700, cursor:'pointer', width:'fit-content' }
const row: React.CSSProperties = { display:'flex', justifyContent:'space-between', padding:'8px 0', borderBottom:'1px solid #2a3531' }
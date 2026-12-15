import { useState } from 'react'
import { useAuth } from '../context/AuthContext'

export function LoginPage() {
  const { signIn, error } = useAuth()
  const [email, setEmail] = useState('geda@gmail.com')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [localErr, setLocalErr] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setLocalErr(null)
    try { await signIn(email.trim(), password) } catch (err: any) { setLocalErr(err.message) }
    finally { setBusy(false) }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#0f1412' }}>
      <form onSubmit={submit} className="card" style={{ width: 380, display: 'grid', gap: 14 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, color: '#e7efe9' }}>Woliso Hotel</h1>
          <p style={{ margin: '6px 0 0', color: '#9aaca3' }}>Sign in to Room Management</p>
        </div>
        <label style={{ display: 'grid', gap: 6 }}>
          <span style={{ color: '#9aaca3', fontSize: 13 }}>Email</span>
          <input value={email} onChange={e => setEmail(e.target.value)} type="email" required style={inputStyle} />
        </label>
        <label style={{ display: 'grid', gap: 6 }}>
          <span style={{ color: '#9aaca3', fontSize: 13 }}>Password</span>
          <input value={password} onChange={e => setPassword(e.target.value)} type="password" required style={inputStyle} />
        </label>
        {(localErr || error) && <div style={{ color: '#f87171', fontSize: 13 }}>{localErr || error}</div>}
        <button disabled={busy} style={btnStyle}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  )
}

const inputStyle: React.CSSProperties = { background: '#1d2522', border: '1px solid #2a3531', color: '#e7efe9', padding: '10px 12px', borderRadius: 8, outline: 'none' }
const btnStyle: React.CSSProperties = { background: '#2fb67a', color: '#072016', border: 'none', padding: '10px 12px', borderRadius: 8, fontWeight: 700, cursor: 'pointer' }
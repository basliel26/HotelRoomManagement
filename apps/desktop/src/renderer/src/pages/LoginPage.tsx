import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { Card, Input, Button } from '../components/ui'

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
    <div className="flex min-h-screen items-center justify-center p-4 bg-brand-bg">
      <Card className="w-full max-w-md">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-brand-text">Woliso Hotel</h1>
          <p className="text-brand-muted">Sign in to Room Management</p>
        </div>
        <form onSubmit={submit} className="grid gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-sm text-brand-muted">Email</span>
            <Input value={email} onChange={e => setEmail(e.target.value)} type="email" required />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-sm text-brand-muted">Password</span>
            <Input value={password} onChange={e => setPassword(e.target.value)} type="password" required />
          </div>
          {(localErr || error) && <div className="text-sm text-brand-danger">{localErr || error}</div>}
          <Button disabled={busy} variant="primary" className="w-full">{busy ? 'Signing in…' : 'Sign in'}</Button>
        </form>
      </Card>
    </div>
  )
}

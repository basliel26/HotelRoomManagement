import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { Card, Input, Button } from '../components/ui'
import { userFacingError } from '../lib/userFacingError'
import { useLocale, type Language } from '../context/LocaleContext'

export function LoginPage() {
  const { signIn, error } = useAuth()
  const { t, language, setLanguage } = useLocale()
  const [email, setEmail] = useState('geda@gmail.com')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [localErr, setLocalErr] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setLocalErr(null)
    try { await signIn(email.trim(), password) }
    catch (err) {
      setLocalErr(userFacingError(err, 'Could not sign you in. Check your details and try again.', 'Sign in'))
    }
    finally { setBusy(false) }
  }

  return (
    <div className="grid min-h-screen bg-brand-bg lg:grid-cols-[1.15fr_0.85fr]">
      <div className="relative hidden overflow-hidden lg:flex lg:flex-col lg:justify-between p-12 text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(82,177,132,0.25),_transparent_38%),linear-gradient(145deg,_#10261c,_#173929)]" />
        <div className="relative flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-xl font-bold text-brand-accent">W</div>
          <div>
            <p className="font-bold">Woliso Hotel</p>
            <p className="text-xs text-emerald-100/70">{t('Hotel operations')}</p>
          </div>
        </div>
        <div className="relative max-w-xl">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.25em] text-emerald-200">{t('Operations workspace')}</p>
          <h1 className="text-5xl font-bold leading-tight">{t('Every room, guest and shift in one view.')}</h1>
          <p className="mt-5 max-w-md text-lg leading-8 text-emerald-50/75">{t('Manage reservations, breakfast service and branch performance from one offline-ready desktop workspace.')}</p>
        </div>
        <p className="relative text-xs text-emerald-100/60">Woliso Hotel Management • v0.1</p>
      </div>
      <div className="flex items-center justify-center p-5 sm:p-10">
        <Card className="w-full max-w-md border-0 p-7 shadow-xl sm:p-9">
          <div className="mb-8">
            <label className="mb-5 ml-auto grid max-w-36 gap-1 text-[11px] font-medium text-brand-muted">
              {t('Language')}
              <select aria-label={t('Select language')} value={language} onChange={event => setLanguage(event.target.value as Language)} className="rounded-lg border border-brand-line bg-brand-panel px-2 py-1.5 text-brand-text">
                <option value="en">English</option>
                <option value="am">አማርኛ</option>
                <option value="om">Afaan Oromoo</option>
              </select>
            </label>
            <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-dark text-xl font-bold text-white lg:hidden">W</div>
            <h1 className="text-2xl font-bold tracking-tight text-brand-text">{t('Welcome back')}</h1>
            <p className="mt-2 text-sm text-brand-muted">{t('Sign in to continue to Woliso Hotel.')}</p>
          </div>
          <form onSubmit={submit} className="grid gap-5">
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-brand-text">{t('Email address')}</label>
              <Input value={email} onChange={e => setEmail(e.target.value)} type="email" required className="h-11" />
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-brand-text">{t('Password')}</label>
              <Input value={password} onChange={e => setPassword(e.target.value)} type="password" required className="h-11" />
            </div>
            {(localErr || error) && <div className="rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-sm text-brand-danger">{localErr || error}</div>}
            <Button disabled={busy} variant="primary" className="h-11 w-full">{t(busy ? 'Signing in…' : 'Sign in')}</Button>
          </form>
        </Card>
      </div>
    </div>
  )
}

import { createContext, useContext, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { db } from '../lib/db'
import type { Profile } from '@hrm/domain'
import { userFacingError } from '../lib/userFacingError'

type AuthState = {
  session: Session | null
  profile: Profile | null
  loading: boolean
  error: string | null
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

const Ctx = createContext<AuthState>(null as unknown as AuthState)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  async function loadProfile(userId: string) {
    if (supabase) {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single()
      if (!error && data) return data as Profile
    }
    const local = await db.list('profiles')
    return local.find(p => p.id === userId) as Profile || null
  }

  useEffect(() => {
    if (!supabase) { setLoading(false); return }
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session)
      if (data.session?.user) {
        try { setProfile(await loadProfile(data.session.user.id)) } catch (e) {
          setError(userFacingError(e, 'Could not load your account details. Try signing in again.', 'Load account profile'))
        }
      }
      setLoading(false)
    }).catch(e => {
      setError(userFacingError(e, 'Could not check your sign-in status. Check your connection and try again.', 'Check sign-in status'))
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange(async (_evt, s) => {
      setSession(s)
      if (s?.user) {
        try { setProfile(await loadProfile(s.user.id)); setError(null) } catch (e) {
          setError(userFacingError(e, 'Could not load your account details. Try signing in again.', 'Load account profile'))
        }
      } else {
        setProfile(null)
      }
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  async function signIn(email: string, password: string) {
    setError(null)
    if (!supabase) throw new Error('Online sign-in is unavailable. Contact an administrator.')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      const message = userFacingError(error, 'Could not sign you in. Check your details and try again.', 'Sign in')
      setError(message)
      throw new Error(message)
    }
  }
  async function signOut() {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    setProfile(null)
  }

  return <Ctx.Provider value={{ session, profile, loading, error, signIn, signOut }}>{children}</Ctx.Provider>
}

export function useAuth() { return useContext(Ctx) }
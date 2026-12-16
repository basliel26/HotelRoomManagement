import { createContext, useContext, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { db } from '../lib/db'
import type { Profile } from '@hrm/domain'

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
    const local = await db.list('profiles') as any[]
    return local.find(p => p.id === userId) as Profile || null
  }

  useEffect(() => {
    if (!supabase) { setLoading(false); return }
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session)
      if (data.session?.user) {
        try { setProfile(await loadProfile(data.session.user.id)) } catch (e: any) { setError(e.message) }
      }
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange(async (_evt, s) => {
      setSession(s)
      if (s?.user) {
        try { setProfile(await loadProfile(s.user.id)); setError(null) } catch (e: any) { setError(e.message) }
      } else {
        setProfile(null)
      }
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  async function signIn(email: string, password: string) {
    setError(null)
    if (!supabase) throw new Error('Supabase not configured')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) { setError(error.message); throw error }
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
import { supabaseConfigured } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

export function SettingsPage() {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
  const { profile, session } = useAuth()
  return (
    <div className="page">
      <header className="page-header"><h1>Settings</h1><p>Account, branch, sync and app settings.</p></header>
      <div className="card" style={{ display: 'grid', gap: 8, maxWidth: 640 }}>
        <Row label="Signed in" value={session?.user.email || '-'} />
        <Row label="Profile" value={profile ? (profile.full_name + ' (' + profile.role + ')') : '-'} />
        <Row label="Branch" value={profile?.branch_id || 'All / not assigned'} />
        <Row label="Supabase" value={supabaseConfigured ? 'configured' : 'missing env'} />
        <Row label="URL" value={url || '-'} />
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return <div style={{ display: 'flex', gap: 12 }}><div style={{ width: 110, color: '#9aaca3' }}>{label}</div><div style={{ color: '#e7efe9' }}>{value}</div></div>
}
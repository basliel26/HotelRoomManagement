import { NavLink, Route, Routes } from 'react-router-dom'
import { DashboardPage } from './pages/DashboardPage'
import { RoomsPage } from './pages/RoomsPage'
import { RentalsPage } from './pages/RentalsPage'
import { HistoryPage } from './pages/HistoryPage'
import { SettingsPage } from './pages/SettingsPage'
import { BranchesPage } from './pages/BranchesPage'
import { LoginPage } from './pages/LoginPage'
import { useAuth } from './context/AuthContext'

export function App() {
  const { session, profile, loading, signOut } = useAuth()
  if (loading) return <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: '#9aaca3' }}>Loading…</div>
  if (!session) return <LoginPage />
  if (!profile) return <MissingProfile onSignOut={signOut} email={session.user.email || ''} />

  const nav = [
    { to: '/', label: 'Dashboard' },
    { to: '/rooms', label: 'Rooms' },
    { to: '/rentals', label: 'Rentals' },
    { to: '/history', label: 'History' },
    ...(profile.role === 'admin' ? [{ to: '/branches', label: 'Branches' }] : []),
    { to: '/settings', label: 'Settings' }
  ]

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">Woliso Hotel</div>
        <div className="brand-sub">Room Management</div>
        <div style={{ padding: '10px 12px', marginBottom: 8, background: '#171d1a', borderRadius: 8, border: '1px solid #2a3531' }}>
          <div style={{ fontSize: 13, color: '#e7efe9', fontWeight: 600 }}>{profile.full_name || profile.username}</div>
          <div style={{ fontSize: 12, color: '#9aaca3' }}>{profile.role}{profile.branch_id ? '' : ' • all branches'}</div>
        </div>
        <nav>
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => isActive ? 'nav active' : 'nav'}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div style={{ marginBottom: 8 }}>Offline-first • v0.1</div>
          <button onClick={signOut} style={{ background: 'transparent', color: '#9aaca3', border: '1px solid #2a3531', padding: '6px 10px', borderRadius: 6, cursor: 'pointer' }}>Sign out</button>
        </div>
      </aside>
      <main className="main">
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/rooms" element={<RoomsPage />} />
          <Route path="/rentals" element={<RentalsPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/branches" element={<BranchesPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Routes>
      </main>
    </div>
  )
}

function MissingProfile({ onSignOut, email }: { onSignOut: () => void; email: string }) {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: '#e7efe9' }}>
      <div className="card" style={{ maxWidth: 520, display: 'grid', gap: 10 }}>
        <h2 style={{ margin: 0 }}>Profile not found</h2>
        <p style={{ margin: 0, color: '#9aaca3' }}>Signed in as {email}, but no row exists in <code>public.profiles</code>.</p>
        <p style={{ margin: 0, color: '#9aaca3' }}>Run the profile INSERT in Supabase SQL Editor, then sign in again.</p>
        <button onClick={onSignOut} style={{ width: 'fit-content', background: '#2fb67a', color: '#072016', border: 'none', padding: '8px 12px', borderRadius: 8, fontWeight: 700, cursor: 'pointer' }}>Sign out</button>
      </div>
    </div>
  )
}
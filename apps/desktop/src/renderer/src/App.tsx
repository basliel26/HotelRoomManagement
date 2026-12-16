import { useState } from 'react'
import { NavLink, Route, Routes } from 'react-router-dom'
import {
  LayoutDashboard,
  Building2,
  Key,
  History,
  Coffee,
  LayoutList,
  User,
  Settings
} from 'lucide-react'
import { DashboardPage } from './pages/DashboardPage'
import { RoomsPage } from './pages/RoomsPage'
import { RentalsPage } from './pages/RentalsPage'
import { HistoryPage } from './pages/HistoryPage'
import { MealServicePage } from './pages/MealServicePage'
import { SettingsPage } from './pages/SettingsPage'
import { BranchesPage } from './pages/BranchesPage'
import { UsersPage } from './pages/UsersPage'
import { LoginPage } from './pages/LoginPage'
import { Button } from './components/ui'
import { useAuth } from './context/AuthContext'

export function App() {
  const { session, profile, loading, signOut } = useAuth()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  if (loading) return <div className="flex min-h-screen items-center justify-center text-brand-muted">Loading…</div>
  if (!session) return <LoginPage />
  if (!profile) return <MissingProfile onSignOut={signOut} email={session.user.email || ''} />

  const initials = (profile.full_name || profile.username || 'U')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

  const nav = [
    { to: '/', label: 'Dashboard', icon: <LayoutDashboard className="w-5 h-5 shrink-0" /> },
    { to: '/rooms', label: 'Rooms', icon: <Building2 className="w-5 h-5 shrink-0" /> },
    { to: '/rentals', label: 'Rentals', icon: <Key className="w-5 h-5 shrink-0" /> },
    { to: '/history', label: 'History', icon: <History className="w-5 h-5 shrink-0" /> },
    { to: '/breakfast', label: 'Breakfast', icon: <Coffee className="w-5 h-5 shrink-0" /> },
    ...(profile.role === 'admin'
      ? [
          { to: '/branches', label: 'Branches', icon: <LayoutList className="w-5 h-5 shrink-0" /> },
          { to: '/users', label: 'Users', icon: <User className="w-5 h-5 shrink-0" />}
        ]
      : []),
    { to: '/settings', label: 'Settings', icon: <Settings className="w-5 h-5 shrink-0" />}
  ]

  function toggleSidebar() {
    setSidebarOpen((prev) => !prev)
  }
  function closeSidebar() {
    setSidebarOpen(false)
  }

  return (
    <div className="min-h-screen relative overflow-x-hidden">
      <header className="fixed top-0 left-0 right-0 z-40 h-16 border-b border-brand-line bg-brand-panel flex items-center justify-between px-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleSidebar}
            className="lg:hidden p-2 text-brand-muted hover:text-brand-text hover:bg-brand-panel2 rounded-lg"
            aria-label="Toggle menu"
          >
            <span className="w-5 h-0.5 bg-brand-text mb-1.5 block"></span>
            <span className="w-5 h-0.5 bg-brand-text mb-1.5 block"></span>
            <span className="w-5 h-0.5 bg-brand-text block"></span>
          </button>
          <div className="text-xl font-bold text-brand-text hidden sm:block">Woliso Hotel</div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-brand-accent text-[#072016] flex items-center justify-center text-sm font-bold">
              {initials}
            </div>
            <span className="hidden sm:block text-sm text-brand-text">{profile.full_name || session?.user.email}</span>
          </div>
          <Button variant="danger" size="sm" onClick={signOut}>
            Sign out
          </Button>
        </div>
      </header>

      {sidebarOpen && (
        <div className="fixed inset-0 z-10 bg-black/60 lg:hidden" onClick={closeSidebar} />
      )}

      <aside
        className={`fixed left-0 z-20 w-64 top-16 h-[calc(100vh-4rem)] border-r border-brand-line bg-[#121816] transform transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 overflow-y-auto`}
      >
        <nav className="flex flex-col gap-1 min-h-0 px-2 pt-6 lg:pt-8 pb-4">
          {nav.map((n) => (
            <div key={n.to} className="mx-2 mb-1">
              <NavLink
                to={n.to}
                end={n.to === '/'}
                onClick={closeSidebar}
                className={({ isActive }) =>
                  `w-full flex items-center gap-2 rounded-xl px-3 py-2 text-brand-muted hover:bg-brand-panel2 hover:text-brand-text transition-colors ${isActive ? 'bg-[#163a2a] text-[#b9f0d5] font-medium' : ''}`
                }
              >
                {n.icon}
                <span className="hidden sm:block">{n.label}</span>
              </NavLink>
            </div>
          ))}
        </nav>
        <div className="absolute bottom-0 left-0 right-0 p-4">
          <div className="mb-3 text-xs">Offline-first • v0.1</div>
          <Button variant="danger" onClick={signOut} className="w-full">
            Sign out
          </Button>
        </div>
      </aside>

      <main className="flex-1 min-w-0 overflow-y-auto pt-16 lg:pl-64">
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/rooms" element={<RoomsPage />} />
          <Route path="/rentals" element={<RentalsPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/breakfast" element={<MealServicePage />} />
          <Route path="/branches" element={<BranchesPage />} />
          <Route path="/users" element={<UsersPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Routes>
      </main>
    </div>
  )
}

function MissingProfile({ onSignOut, email }: { onSignOut: () => void; email: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="card max-w-sm">
        <h2 className="text-lg font-bold text-brand-text mb-2">Profile not found</h2>
        <p className="text-sm text-brand-muted mb-4">Signed in as {email}, but no row exists in <code className="text-brand-accent">public.profiles</code>.</p>
        <p className="text-sm text-brand-muted mb-4">Run the profile INSERT in Supabase SQL Editor, then sign in again.</p>
        <Button onClick={onSignOut} variant="primary" className="w-full">
          Sign out
        </Button>
      </div>
    </div>
  )
}

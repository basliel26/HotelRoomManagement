import { useState } from 'react'
import { NavLink, Route, Routes, useLocation } from 'react-router-dom'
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
import { Button, ConfirmDialog } from './components/ui'
import { useAuth } from './context/AuthContext'
import { SyncBar } from './components/SyncBar'

export function App() {
  const { session, profile, loading, signOut } = useAuth()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [signOutOpen, setSignOutOpen] = useState(false)
  const location = useLocation()
  if (loading) return <div className="flex min-h-screen items-center justify-center text-brand-muted">Loading…</div>
  if (!session) return <LoginPage />
  if (!profile) return <MissingProfile onSignOut={signOut} email={session.user.email || ''} />

  const initials = (profile.full_name || profile.username || 'U')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

  const pageTitles: Record<string, { title: string; description?: string }> = {
    '/': { title: 'Overview', description: 'Branch performance and hotel activity.' },
    '/rooms': { title: 'Rooms', description: 'Room types and property inventory.' },
    '/rentals': { title: 'Reservations', description: 'Check-in, checkout, extensions and cancellations.' },
    '/history': { title: 'History & Revenue', description: 'Guest history and financial reporting.' },
    '/breakfast': { title: 'Breakfast Service', description: 'Meals and guest breakfast charges.' },
    '/branches': { title: 'Branches', description: 'Manage hotel locations.' },
    '/users': { title: 'Users', description: 'Staff accounts and access.' },
    '/settings': { title: 'Settings', description: 'Account, sync and local data tools.' }
  }
  const currentPage = pageTitles[location.pathname] || pageTitles['/']

  const nav = [
    { to: '/', label: 'Overview', icon: <LayoutDashboard className="w-5 h-5 shrink-0" /> },
    { to: '/rooms', label: 'Rooms', icon: <Building2 className="w-5 h-5 shrink-0" /> },
    { to: '/rentals', label: 'Reservations', icon: <Key className="w-5 h-5 shrink-0" /> },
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
      <header className="fixed top-0 left-0 right-0 z-40 h-[72px] border-b border-brand-line bg-brand-panel/95 backdrop-blur flex items-center justify-between px-4 sm:px-6">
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
          <div className="hidden h-10 w-10 items-center justify-center rounded-xl bg-brand-dark text-sm font-bold text-white lg:flex">W</div>
          <div className="hidden lg:block">
            <div className="text-sm font-bold text-brand-text">Woliso Hotel</div>
            <div className="text-xs capitalize text-brand-muted">{profile.role} workspace</div>
          </div>
          <div className="hidden sm:flex flex-col border-l border-brand-line pl-5">
            <span className="text-sm font-semibold text-brand-text">{currentPage.title}</span>
            {currentPage.description && <span className="hidden text-xs text-brand-muted xl:block">{currentPage.description}</span>}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-full bg-emerald-100 text-brand-accent dark:bg-blue-950 flex items-center justify-center text-sm font-bold">
              {initials}
            </div>
            <div className="hidden sm:block">
              <div className="text-sm font-semibold text-brand-text">{profile.full_name || session?.user.email}</div>
              <div className="text-xs capitalize text-brand-muted">{profile.role}</div>
            </div>
          </div>
          <SyncBar />
          <Button variant="danger" size="sm" onClick={()=>setSignOutOpen(true)}>Sign out</Button>
        </div>
      </header>

      {sidebarOpen && (
        <div className="fixed inset-0 z-10 bg-slate-900/25 backdrop-blur-sm lg:hidden" onClick={closeSidebar} />
      )}

      <aside
        className={`fixed left-0 z-20 w-64 top-[72px] h-[calc(100vh-72px)] border-r border-brand-line bg-brand-dark transform transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 overflow-y-auto`}
      >
        <nav className="flex flex-col gap-1 px-3 pt-6 pb-24">
          <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-100/50">Workspace</p>
          {nav.map((n) => (
            <div key={n.to} className="mb-1">
              <NavLink
                to={n.to}
                end={n.to === '/'}
                onClick={closeSidebar}
                className={({ isActive }) =>
                  `w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] text-emerald-50/65 transition-colors ${isActive ? 'bg-brand-secondary/15 text-brand-secondary font-semibold shadow-sm' : 'hover:bg-white/10 hover:text-white'}`
                }
              >
                {n.icon}
                <span className="hidden sm:block">{n.label}</span>
              </NavLink>
            </div>
          ))}
        </nav>
        <div className="absolute bottom-0 left-0 right-0 border-t border-white/10 bg-brand-dark p-4">
          <div className="mb-3 px-2 text-xs text-emerald-100/50">Offline-first • v0.1</div>
          <Button variant="secondary" onClick={()=>setSignOutOpen(true)} className="w-full border-white/10 bg-white/10 text-white hover:bg-white/15">
            Sign out
          </Button>
        </div>
      </aside>

      <main className="min-h-screen pt-[72px] lg:pl-64">
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/rooms" element={<RoomsPage />} />
          <Route path="/rentals" element={<RentalsPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/breakfast" element={<MealServicePage />} />
          <Route path="/branches" element={<BranchesPage />} />
          <Route path="/users" element={<UsersPage />} />
          <Route path="/settings" element={<SettingsPage onRequestSignOut={()=>setSignOutOpen(true)} />} />
        </Routes>
      </main>
      <ConfirmDialog
        open={signOutOpen}
        onClose={()=>setSignOutOpen(false)}
        onConfirm={signOut}
        title="Sign out?"
        description="You will need to sign in again to continue."
        confirmLabel="Sign out"
        confirmingLabel="Signing out..."
      />
    </div>
  )
}

function MissingProfile({ onSignOut, email }: { onSignOut: () => Promise<void>; email: string }) {
  const [signOutOpen, setSignOutOpen] = useState(false)
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="card max-w-sm">
        <h2 className="text-lg font-bold text-brand-text mb-2">Profile not found</h2>
        <p className="text-sm text-brand-muted mb-4">Signed in as {email}, but no row exists in <code className="text-brand-accent">public.profiles</code>.</p>
        <p className="text-sm text-brand-muted mb-4">Run the profile INSERT in Supabase SQL Editor, then sign in again.</p>
        <Button onClick={()=>setSignOutOpen(true)} variant="primary" className="w-full">
          Sign out
        </Button>
      </div>
      <ConfirmDialog
        open={signOutOpen}
        onClose={()=>setSignOutOpen(false)}
        onConfirm={onSignOut}
        title="Sign out?"
        description="You will need to sign in again to continue."
        confirmLabel="Sign out"
        confirmingLabel="Signing out..."
      />
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { NavLink, Route, Routes, useLocation } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import type { Profile } from '@hrm/domain'
import {
  LayoutDashboard,
  Bell,
  Building2,
  Key,
  History,
  Coffee,
  LayoutList,
  User,
  Settings,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen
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
import { NotificationProvider, NotificationsPage, useNotifications } from './components/NotificationCenter'
import { Toaster } from 'sonner'
import { useLocale } from './context/LocaleContext'

export function App() {
  const { session, profile, loading, signOut } = useAuth()
  const { t } = useLocale()
  const content = loading
    ? <div className="flex min-h-screen items-center justify-center text-brand-muted">{t('Loading…')}</div>
    : !session
      ? <LoginPage />
      : !profile
        ? <MissingProfile onSignOut={signOut} email={session.user.email || ''} />
        : <NotificationProvider><AuthenticatedApp session={session} profile={profile} signOut={signOut} /></NotificationProvider>

  return <><Toaster position="top-center" theme="system" />{content}</>
}

function AuthenticatedApp({
  session,
  profile,
  signOut
}: {
  session: Session
  profile: Profile
  signOut: () => Promise<void>
}) {
  const { count: notificationCount } = useNotifications()
  const { t } = useLocale()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [signOutOpen, setSignOutOpen] = useState(false)
  const menuButtonRef = useRef<HTMLButtonElement | null>(null)
  const navRef = useRef<HTMLElement | null>(null)
  const location = useLocation()
  const initials = (profile.full_name || profile.username || 'U')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

  const pageTitles: Record<string, { title: string; description?: string }> = {
    '/': { title: t('Overview'), description: t('Branch performance and hotel activity.') },
    '/notifications': { title: t('Notifications'), description: t('Active operational alerts.') },
    '/rooms': { title: t('Rooms'), description: t('Room types and property inventory.') },
    '/rentals': { title: t('Reservations'), description: t('Check-in, checkout, extensions and cancellations.') },
    '/history': { title: t('History & Revenue'), description: t('Guest history and financial reporting.') },
    '/breakfast': { title: t('Breakfast Service'), description: t('Meals and guest breakfast charges.') },
    '/branches': { title: t('Branches'), description: t('Manage hotel locations.') },
    '/users': { title: t('Users'), description: t('Staff accounts and access.') },
    '/settings': { title: t('Settings'), description: t('Account, sync and local data tools.') }
  }
  const currentPage = pageTitles[location.pathname] || pageTitles['/']

  const nav: Array<{ to: string; label: string; icon: React.ReactNode; badgeCount?: number }> = [
    { to: '/', label: t('Overview'), icon: <LayoutDashboard className="w-5 h-5 shrink-0" /> },
    { to: '/rentals', label: t('Reservations'), icon: <Key className="w-5 h-5 shrink-0" /> },
    { to: '/rooms', label: t('Rooms'), icon: <Building2 className="w-5 h-5 shrink-0" /> },
    { to: '/history', label: t('History'), icon: <History className="w-5 h-5 shrink-0" /> },
    { to: '/breakfast', label: t('Breakfast'), icon: <Coffee className="w-5 h-5 shrink-0" /> },
    { to: '/notifications', label: t('Notifications'), icon: <Bell className="w-5 h-5 shrink-0" />, badgeCount: notificationCount },
    ...(profile.role === 'admin'
      ? [
          { to: '/branches', label: t('Branches'), icon: <LayoutList className="w-5 h-5 shrink-0" /> },
          { to: '/users', label: t('Users'), icon: <User className="w-5 h-5 shrink-0" />}
        ]
      : []),
    { to: '/settings', label: t('Settings'), icon: <Settings className="w-5 h-5 shrink-0" />}
  ]

  function toggleMobileSidebar() {
    setSidebarOpen((prev) => !prev)
  }
  function toggleDesktopSidebar() {
    setSidebarCollapsed((prev) => !prev)
  }
  function closeSidebar() {
    setSidebarOpen(false)
  }

  useEffect(() => {
    if (!sidebarOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setSidebarOpen(false)
      menuButtonRef.current?.focus()
    }
    document.addEventListener('keydown', handleKeyDown)
    navRef.current?.querySelector<HTMLElement>('a')?.focus()
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [sidebarOpen])

  const sidebarWidth = sidebarCollapsed ? 'lg:w-20' : 'lg:w-64'
  const mainOffset = sidebarCollapsed ? 'lg:pl-20' : 'lg:pl-64'

  return (
    <div className="min-h-screen relative overflow-x-hidden">
      <header className={`fixed top-0 left-0 right-0 z-40 h-[72px] border-b border-brand-line bg-brand-panel/95 backdrop-blur flex items-center justify-between px-4 sm:px-6 transition-[left] duration-300 ease-in-out motion-reduce:transition-none ${sidebarCollapsed ? 'lg:left-20' : 'lg:left-64'}`}>
        <div className="flex items-center gap-3">
          <button
            ref={menuButtonRef}
            type="button"
            onClick={toggleMobileSidebar}
            className="rounded-lg p-2 text-brand-muted hover:bg-brand-panel2 hover:text-brand-text focus-visible:ring-2 focus-visible:ring-brand-accent/40 lg:hidden"
            aria-label={t(sidebarOpen ? 'Close navigation menu' : 'Open navigation menu')}
            aria-expanded={sidebarOpen}
            aria-controls="primary-navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="hidden min-w-0 flex-col sm:flex">
            <span className="break-words text-lg font-bold leading-tight tracking-tight text-brand-text lg:text-xl">{currentPage.title}</span>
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
              <div className="text-xs capitalize text-brand-muted">{t(profile.role === 'admin' ? 'Administrator' : 'Receptionist')}</div>
            </div>
          </div>
          <SyncBar />
          <div className="hidden sm:block">
            <Button variant="danger" size="sm" onClick={()=>setSignOutOpen(true)}>{t('Sign out')}</Button>
          </div>
        </div>
      </header>

      {sidebarOpen && (
        <button
          type="button"
          aria-label={t('Close navigation menu')}
          className="fixed inset-0 z-10 bg-slate-900/25 backdrop-blur-sm lg:hidden"
          onClick={() => { closeSidebar(); menuButtonRef.current?.focus() }}
        />
      )}

      <aside
        ref={navRef}
        id="primary-navigation"
        className={`fixed left-0 z-20 w-64 ${sidebarWidth} top-[72px] h-[calc(100vh-72px)] border-r border-brand-line bg-brand-dark transform transition-all duration-300 ease-in-out motion-reduce:transition-none ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:top-0 lg:h-screen lg:translate-x-0 overflow-y-auto`}
      >
        <div className={`hidden h-[72px] items-center border-b border-white/10 transition-all duration-300 ease-in-out motion-reduce:transition-none lg:flex ${sidebarCollapsed ? 'gap-0 px-1.5' : 'gap-3 px-4'}`}>
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sm font-bold text-white transition-all duration-300 ${sidebarCollapsed ? 'lg:h-8 lg:w-8' : ''}`}>W</div>
          <div className={`min-w-0 flex-1 overflow-hidden whitespace-nowrap transition-[max-width,opacity] duration-300 ease-in-out motion-reduce:transition-none ${sidebarCollapsed ? 'lg:max-w-0 lg:opacity-0' : 'max-w-40 opacity-100'}`}>
            <div className="truncate text-sm font-bold text-white">Woliso Hotel</div>
            <div className="text-xs capitalize text-emerald-100/60">{t(profile.role === 'admin' ? 'Administrator workspace' : 'Receptionist workspace')}</div>
          </div>
          <button
            type="button"
            onClick={toggleDesktopSidebar}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-emerald-100/70 hover:bg-white/10 hover:text-white"
            aria-label={t(sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar')}
            aria-expanded={!sidebarCollapsed}
            aria-controls="primary-navigation"
          >
            {sidebarCollapsed
              ? <PanelLeftOpen className="h-5 w-5" />
              : <PanelLeftClose className="h-5 w-5" />}
          </button>
        </div>
        <nav className="flex flex-col gap-1 px-3 pt-6 pb-24">
          <p className={`mb-3 break-words px-3 text-xs font-semibold leading-snug text-emerald-100/50 transition-all duration-300 ease-in-out motion-reduce:transition-none ${sidebarCollapsed ? 'lg:mb-0 lg:max-h-0 lg:px-0 lg:opacity-0' : 'opacity-100'}`}>{t('Workspace')}</p>
          {nav.map((n) => (
            <div key={n.to} className="mb-1">
              <NavLink
                to={n.to}
                end={n.to === '/'}
                onClick={closeSidebar}
                title={sidebarCollapsed ? `${n.label}${n.badgeCount ? ` (${t('{count} active alerts', { count: n.badgeCount })})` : ''}` : undefined}
                aria-label={sidebarCollapsed ? `${n.label}${n.badgeCount ? `, ${t('{count} active alerts', { count: n.badgeCount })}` : ''}` : undefined}
                className={({ isActive }) =>
                  `relative w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] text-emerald-50/65 transition-all duration-300 ease-in-out motion-reduce:transition-none ${sidebarCollapsed ? 'lg:justify-center lg:gap-0 lg:px-0' : ''} ${isActive ? 'bg-brand-secondary/15 text-brand-secondary font-semibold shadow-sm' : 'hover:bg-white/10 hover:text-white'}`
                }
              >
                {n.icon}
                <span className={`block max-w-40 break-words leading-snug transition-[max-width,opacity,transform] duration-300 ease-in-out motion-reduce:transition-none ${sidebarCollapsed ? 'lg:max-w-0 lg:-translate-x-1 lg:opacity-0' : 'opacity-100'}`}>{n.label}</span>
                {!!n.badgeCount && (
                  <>
                    <span className={`ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-brand-danger px-1.5 py-0.5 text-[10px] font-bold text-white ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
                      {n.badgeCount > 9 ? '9+' : n.badgeCount}
                    </span>
                    <span className={`absolute right-2 top-2 hidden h-2.5 w-2.5 rounded-full bg-brand-danger ring-2 ring-brand-dark ${sidebarCollapsed ? 'lg:block' : ''}`} aria-hidden="true" />
                  </>
                )}
              </NavLink>
            </div>
          ))}
        </nav>
        <div className={`absolute bottom-0 left-0 right-0 border-t border-white/10 bg-brand-dark transition-all duration-300 ease-in-out motion-reduce:transition-none ${sidebarCollapsed ? 'p-2 lg:px-3' : 'p-4'}`}>
          <div className={`mb-3 max-h-5 overflow-hidden whitespace-nowrap px-2 text-xs text-emerald-100/50 transition-all duration-300 ease-in-out motion-reduce:transition-none ${sidebarCollapsed ? 'lg:mb-0 lg:max-h-0 lg:px-0 lg:opacity-0' : 'opacity-100'}`}>{t('Offline-first • v0.1')}</div>
          <Button
            variant="secondary"
            onClick={()=>setSignOutOpen(true)}
            className={`w-full gap-2 overflow-hidden border-white/10 bg-white/10 text-white transition-all duration-300 ease-in-out hover:bg-white/15 motion-reduce:transition-none ${sidebarCollapsed ? 'lg:px-0' : ''}`}
            aria-label={sidebarCollapsed ? 'Sign out' : undefined}
            title={sidebarCollapsed ? 'Sign out' : undefined}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span className={`overflow-hidden whitespace-nowrap transition-[max-width,opacity] duration-300 ease-in-out motion-reduce:transition-none ${sidebarCollapsed ? 'lg:max-w-0 lg:opacity-0' : 'max-w-20 opacity-100'}`}>{t('Sign out')}</span>
          </Button>
        </div>
      </aside>

      <main className={`min-h-screen pt-[72px] transition-[padding] duration-300 ease-in-out motion-reduce:transition-none ${mainOffset}`}>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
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
        title={t('Sign out?')}
        description={t('You will need to sign in again to continue.')}
        confirmLabel={t('Sign out')}
        confirmingLabel={t('Signing out...')}
      />
    </div>
  )
}

function MissingProfile({ onSignOut, email }: { onSignOut: () => Promise<void>; email: string }) {
  const [signOutOpen, setSignOutOpen] = useState(false)
  const { t } = useLocale()
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="card max-w-sm">
        <h2 className="text-lg font-bold text-brand-text mb-2">{t('Account setup required')}</h2>
        <p className="text-sm text-brand-muted mb-4">{t('We couldn’t find a staff profile for {email}. Contact your administrator for help.', { email })}</p>
        <Button onClick={()=>setSignOutOpen(true)} variant="primary" className="w-full">
          {t('Sign out')}
        </Button>
      </div>
      <ConfirmDialog
        open={signOutOpen}
        onClose={()=>setSignOutOpen(false)}
        onConfirm={onSignOut}
        title={t('Sign out?')}
        description={t('You will need to sign in again to continue.')}
        confirmLabel={t('Sign out')}
        confirmingLabel={t('Signing out...')}
      />
    </div>
  )
}

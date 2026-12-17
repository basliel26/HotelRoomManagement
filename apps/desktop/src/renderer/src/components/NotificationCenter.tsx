import { createContext, PropsWithChildren, useContext, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, ChevronRight, Clock3, Coffee, RefreshCw } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useBranch } from '../context/BranchContext'
import { db } from '../lib/db'
import { todayKey } from '../lib/revenue'
import { Card, Page, PageHeader } from './ui'
import { userFacingError } from '../lib/userFacingError'
import { useLocale } from '../context/LocaleContext'

type Notification = {
  id: string
  title: string
  description: string
  tone: 'danger' | 'warning'
  destination: string
  icon: React.ReactNode
}

type NotificationContextValue = {
  notifications: Notification[]
  count: number
  loadError: string
  setSyncError: (error: string) => void
}

const NotificationContext = createContext<NotificationContextValue | null>(null)

function displayTime(value: string) {
  return String(value || '').replace('T', ' ').slice(0, 16)
}

export function NotificationProvider({ children }: PropsWithChildren) {
  const { profile } = useAuth()
  const { branchId } = useBranch()
  const { t } = useLocale()
  const [alerts, setAlerts] = useState<Notification[]>([])
  const [loadError, setLoadError] = useState('')
  const [syncError, setSyncError] = useState('')

  useEffect(() => {
    let active = true
    let latestRequest = 0
    const loadAlerts = async () => {
      const requestId = ++latestRequest
      const branch = profile?.role === 'admin' ? branchId || null : profile?.branch_id || null
      try {
        const [rentals, meals, rooms] = await Promise.all([
          db.list('rentals', branch),
          db.list('meal_services', branch),
          db.list('rooms', branch)
        ])
        if (!active || requestId !== latestRequest) return

        const rentalRows = rentals
        const roomNumberById = new Map(rooms.map(room => [room.id, room.room_number] as const))
        const rentalById = new Map(rentalRows.map(rental => [rental.id, rental] as const))
        const today = todayKey()
        const now = new Date()
        const checkoutAlerts: Notification[] = rentalRows
          .filter(rental => rental.status === 'active' && rental.expected_check_out)
          .flatMap(rental => {
            const checkout = String(rental.expected_check_out)
            const checkoutDate = checkout.slice(0, 10)
            if (checkoutDate > today) return []
            const parsedCheckout = new Date(checkout.replace(' ', 'T'))
            const overdue = checkoutDate < today || (
              checkoutDate === today &&
              Number.isFinite(parsedCheckout.getTime()) &&
              parsedCheckout < now
            )
            const roomNumber = roomNumberById.get(rental.room_id) || '?'
            return [{
              id: `checkout-${rental.id}`,
              title: t(overdue ? 'Checkout is overdue' : 'Checkout due today'),
              description: t('Room {room} · {guest} · {time}', { room: roomNumber, guest: rental.customer_name, time: displayTime(checkout) }),
              tone: overdue ? 'danger' as const : 'warning' as const,
              destination: '/rentals',
              icon: overdue
                ? <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                : <Clock3 className="h-4 w-4" aria-hidden="true" />
            }]
          })
          .sort((left, right) => Number(right.tone === 'danger') - Number(left.tone === 'danger'))

        const pickupAlerts: Notification[] = meals
          .filter(meal => !meal.deleted_at && meal.pickup_status !== 'picked_up')
          .map(meal => {
            const rental = rentalById.get(meal.rental_id)
            const roomNumber = roomNumberById.get(meal.room_id) || '?'
            const guest = rental?.customer_name || 'Guest'
            return {
              id: `pickup-${meal.id}`,
              title: t('Breakfast awaiting pickup'),
              description: t('Room {room} · {guest} · {item} · {date}', { room: roomNumber, guest, item: meal.item_name || t('Breakfast'), date: meal.service_date }),
              tone: 'warning' as const,
              destination: '/breakfast',
              icon: <Coffee className="h-4 w-4" aria-hidden="true" />
            }
          })

        setAlerts([...checkoutAlerts, ...pickupAlerts])
        setLoadError('')
      } catch (error) {
        if (active && requestId === latestRequest) {
          setLoadError(userFacingError(error, 'Could not load active alerts. Try again in a moment.', 'Load notifications'))
        }
      }
    }

    void loadAlerts()
    const interval = window.setInterval(() => { void loadAlerts() }, 30000)
    window.addEventListener('hrm:synced', loadAlerts)
    return () => {
      active = false
      window.clearInterval(interval)
      window.removeEventListener('hrm:synced', loadAlerts)
    }
  }, [branchId, profile?.branch_id, profile?.id, profile?.role, t])

  const notifications: Notification[] = syncError
    ? [{
        id: 'sync-error',
        title: t('Sync needs attention'),
        description: syncError,
        tone: 'danger',
        destination: '/settings',
        icon: <RefreshCw className="h-4 w-4" aria-hidden="true" />
      }, ...alerts]
    : alerts
  const count = notifications.length

  return (
    <NotificationContext.Provider value={{ notifications, count, loadError, setSyncError }}>
      {children}
    </NotificationContext.Provider>
  )
}

export function useNotifications() {
  const context = useContext(NotificationContext)
  if (!context) throw new Error('useNotifications must be used within NotificationProvider.')
  return context
}

export function NotificationsPage() {
  const navigate = useNavigate()
  const { t } = useLocale()
  const { notifications, count, loadError } = useNotifications()

  return (
    <Page>
      <PageHeader
        title={t('Notifications')}
        description={t(count === 1 ? '{count} active alert · Alerts clear automatically when resolved.' : '{count} active alerts · Alerts clear automatically when resolved.', { count })}
      />
      <Card className="p-0 overflow-hidden">
        {loadError && (
          <p role="alert" className="border-b border-brand-line px-5 py-4 text-sm text-brand-danger">
            {t('Could not load all alerts: {error}', { error: loadError })}
          </p>
        )}
        {notifications.map(notification => (
          <button
            key={notification.id}
            type="button"
            onClick={() => navigate(notification.destination)}
            className="flex w-full items-start gap-4 border-b border-brand-line px-5 py-4 text-left transition-colors last:border-b-0 hover:bg-brand-panel2 focus:bg-brand-panel2 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-accent/40"
          >
            <span className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              notification.tone === 'danger'
                ? 'bg-brand-dangerBg text-brand-danger'
                : 'bg-brand-panel2 text-brand-accent'
            }`}>
              {notification.icon}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-brand-text">{notification.title}</span>
              <span className="mt-1 block break-words text-sm leading-5 text-brand-muted">{notification.description}</span>
            </span>
            <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-brand-muted" aria-hidden="true" />
          </button>
        ))}
        {!notifications.length && !loadError && (
          <p className="px-5 py-12 text-center text-sm text-brand-muted">{t('No active notifications. You’re all caught up.')}</p>
        )}
        {!notifications.length && loadError && (
          <p className="px-5 py-8 text-center text-sm text-brand-muted">{t('Alerts are unavailable until the data can be loaded.')}</p>
        )}
      </Card>
    </Page>
  )
}

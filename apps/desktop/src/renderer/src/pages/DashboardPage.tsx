import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BedDouble, Building2, DoorOpen, Plus } from 'lucide-react'
import { db } from '../lib/db'
import { useSyncRefresh } from '../lib/useSyncRefresh'
import { useAuth } from '../context/AuthContext'
import { useBranch } from '../context/BranchContext'
import { BranchPicker } from '../components/BranchPicker'
import { DashboardScheduleCard, rentalTime, type ScheduleRental } from '../components/DashboardScheduleCard'
import { BreakdownChart, OccupancyChart, RevenueTrendChart } from '../components/InsightsCharts'
import { buildEffectivePayments, buildRevenueBuckets, offsetDateKey, summarizeRevenue, todayKey } from '../lib/revenue'
import { Page, PageHeader, StatCard, Button, Card, Badge, Pagination } from '../components/ui'
import { usePagination } from '../lib/usePagination'
import { LocalizedContent, useLocale } from '../context/LocaleContext'
import type { Rental } from '@hrm/domain'

export function DashboardPage() {
  const { t } = useLocale()
  const { profile } = useAuth()
  const { branchId } = useBranch()
  const navigate = useNavigate()
  const [stats, setStats] = useState({
    rooms: 0,
    active: 0,
    available: 0,
    totalRevenue: 0,
    todayRevenue: 0,
    roomRevenue: 0,
    mealRevenue: 0,
    cash: 0,
    transfer: 0
  })
  const [revenueTrend, setRevenueTrend] = useState<ReturnType<typeof buildRevenueBuckets>>([])
  const [rentalStatusCounts, setRentalStatusCounts] = useState({ active: 0, completed: 0, cancelled: 0 })
  const [arrivals, setArrivals] = useState<ScheduleRental[]>([])
  const [dailyRentals, setDailyRentals] = useState<ScheduleRental[]>([])
  const [departures, setDepartures] = useState<ScheduleRental[]>([])
  const [overdueDepartures, setOverdueDepartures] = useState<ScheduleRental[]>([])
  const load = useCallback(async () => {
    const b = profile?.role === 'admin' ? (branchId || null) : (profile?.branch_id || null)
    const [rooms, rentals] = await Promise.all([
      db.list('rooms', b),
      db.list('rentals', b)
    ])
    const rentalRows = rentals
    const active = rentalRows.filter(r=>r.status==='active')
    const today = todayKey()
    const roomNumberById = new Map(rooms.map(room => [room.id, room.room_number] as const))
    const withRoomNumber = (rental: Rental): ScheduleRental => ({
      id: rental.id,
      customer_name: rental.customer_name,
      room_number: roomNumberById.get(rental.room_id) || '?',
      check_in: rental.check_in || '',
      expected_check_out: rental.expected_check_out || ''
    })
    setDailyRentals(active
      .map(withRoomNumber)
      .sort((left, right) => left.expected_check_out.localeCompare(right.expected_check_out)))
    setArrivals(active.filter(rental => String(rental.check_in || '').slice(0, 10) === today).map(withRoomNumber))
    setDepartures(active.filter(rental => String(rental.expected_check_out || '').slice(0, 10) === today).map(withRoomNumber))
    setOverdueDepartures(active.filter(rental => String(rental.expected_check_out || '').slice(0, 10) < today).map(withRoomNumber))
    if (profile?.role === 'admin') {
      const [payments, meals] = await Promise.all([
        db.list('rental_payments', b),
        db.list('meal_services', b)
      ])
      const effectivePayments = buildEffectivePayments(rentalRows, payments)
      const allRevenue = summarizeRevenue({ rentals: rentalRows, effectivePayments, meals })
      const todayRevenue = summarizeRevenue({ rentals: rentalRows, effectivePayments, meals, from: today, to: today })
      setRevenueTrend(buildRevenueBuckets({
        payments: allRevenue.countedPayments,
        meals: allRevenue.countedMeals,
        from: offsetDateKey(today, -6),
        to: today
      }))
      setStats({
        rooms: rooms.length,
        active: active.length,
        available: Math.max(0, rooms.length - active.length),
        totalRevenue: allRevenue.total,
        todayRevenue: todayRevenue.total,
        roomRevenue: allRevenue.roomTotal,
        mealRevenue: allRevenue.mealTotal,
        cash: allRevenue.cash,
        transfer: allRevenue.transfer
      })
    } else {
      setRevenueTrend([])
      setStats({
        rooms: rooms.length,
        active: active.length,
        available: Math.max(0, rooms.length - active.length),
        totalRevenue: 0,
        todayRevenue: 0,
        roomRevenue: 0,
        mealRevenue: 0,
        cash: 0,
        transfer: 0
      })
    }
    setRentalStatusCounts({
      active: rentalRows.filter(rental => rental.status === 'active').length,
      completed: rentalRows.filter(rental => rental.status === 'completed').length,
      cancelled: rentalRows.filter(rental => rental.status === 'cancelled').length
    })
  }, [profile?.branch_id, profile?.role, branchId])
  useEffect(()=>{ load() }, [profile?.id, load])
  useSyncRefresh(load)
  const operationalCards = [
    ['Rooms', stats.rooms],
    ['Occupied', stats.active],
    ['Available', stats.available]
  ] as const
  const revenueCards = [
    ['Total revenue', 'ETB ' + stats.totalRevenue.toFixed(2)],
    ["Today's revenue", 'ETB ' + stats.todayRevenue.toFixed(2)],
    ['Room payments', 'ETB ' + stats.roomRevenue.toFixed(2)],
    ['Meal revenue', 'ETB ' + stats.mealRevenue.toFixed(2)],
    ['Cash / Transfer', 'ETB ' + stats.cash.toFixed(2) + ' / ' + stats.transfer.toFixed(2)]
  ] as const
  const isAdmin = profile?.role === 'admin'
  const dailyPagination = usePagination(dailyRentals, `${profile?.id || ''}|${branchId || ''}|daily`)
  const arrivalsPagination = usePagination(arrivals, `${profile?.id || ''}|${branchId || ''}|arrivals`)
  const receptionCards = [
    { label: 'Rooms', value: stats.rooms, caption: 'Rooms in this branch', icon: <Building2 className="h-5 w-5" /> },
    { label: 'Occupied', value: stats.active, caption: 'Guests currently staying', icon: <BedDouble className="h-5 w-5" /> },
    { label: 'Available', value: stats.available, caption: 'Not currently occupied', icon: <DoorOpen className="h-5 w-5" /> }
  ] as const
  return (
    <LocalizedContent><Page>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader
          title="Dashboard"
          description={isAdmin ? 'Branch overview, occupancy and revenue.' : 'Room availability and guest activity.'}
          className="sm:hidden"
        />
        <div className="flex items-center gap-3">
          <BranchPicker />
          <Button onClick={() => navigate('/rentals?new=1')} variant="primary">
            <Plus className="mr-2 h-4 w-4" />New reservation
          </Button>
        </div>
      </div>
      {isAdmin ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[...operationalCards, ...revenueCards].map(([k,v]) => (
            <StatCard key={k} label={k} value={v} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {receptionCards.map(card => (
            <Card key={card.label} className="relative overflow-hidden border-t-2 border-t-brand-accent p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-brand-muted">{card.label}</p>
                  <p className="mt-2 text-3xl font-bold tracking-tight text-brand-text">{card.value}</p>
                </div>
                <div className="rounded-xl bg-brand-panel2 p-3 text-brand-accent">{card.icon}</div>
              </div>
              <p className="mt-4 text-xs text-brand-muted">{card.caption}</p>
            </Card>
          ))}
        </div>
      )}
      {!isAdmin && (
        <Card className="p-0 overflow-hidden">
          <div className="border-b border-brand-line px-5 py-4">
            <PageHeader
              title="Today's active rentals"
              description={t(dailyRentals.length === 1 ? 'One active guest currently staying' : '{count} active guests currently staying', { count: dailyRentals.length })}
            />
          </div>
          <div className="divide-y divide-brand-line">
            {dailyPagination.pageItems.map(rental => (
              <div key={rental.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-brand-text">{rental.customer_name}</p>
                  <p className="mt-1 text-xs text-brand-muted">Room {rental.room_number} · Checked in {String(rental.check_in || '—').replace('T', ' ').slice(0, 16)}</p>
                </div>
                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <p className="text-xs text-brand-muted">
                    Expected out: {String(rental.expected_check_out || '—').replace('T', ' ').slice(0, 16)}
                  </p>
                  <Badge variant="success">Active</Badge>
                </div>
              </div>
            ))}
            {!dailyRentals.length && <p className="px-5 py-6 text-sm text-brand-muted">No active rentals today.</p>}
          </div>
          <Pagination
            page={dailyPagination.page}
            pageSize={dailyPagination.pageSize}
            total={dailyPagination.total}
            onPageChange={dailyPagination.setPage}
            onPageSizeChange={dailyPagination.setPageSize}
          />
        </Card>
      )}
      {isAdmin ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <RevenueTrendChart
            points={revenueTrend}
            description="Daily revenue over the last 7 days, including room payments and meals."
            className="xl:col-span-2"
          />
          <OccupancyChart occupied={stats.active} available={stats.available} total={stats.rooms} />
        </div>
      ) : (
        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-2">
          <OccupancyChart occupied={stats.active} available={stats.available} total={stats.rooms} className="h-full" />
          <BreakdownChart
            title="Rental status"
            description="All rentals in this branch, grouped by status"
            valueType="count"
            className="h-full"
            entries={[
              { label: 'Active', value: rentalStatusCounts.active, color: 'accent' },
              { label: 'Completed', value: rentalStatusCounts.completed, color: 'secondary' },
              { label: 'Cancelled', value: rentalStatusCounts.cancelled, color: 'muted' }
            ]}
          />
        </div>
      )}
      {isAdmin && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <BreakdownChart
            title="Rental status"
            description="All rentals in this branch, grouped by status"
            valueType="count"
            entries={[
              { label: 'Active', value: rentalStatusCounts.active, color: 'accent' },
              { label: 'Completed', value: rentalStatusCounts.completed, color: 'secondary' },
              { label: 'Cancelled', value: rentalStatusCounts.cancelled, color: 'muted' }
            ]}
          />
        </div>
      )}
      <div className={`grid grid-cols-1 gap-4 ${isAdmin ? 'xl:grid-cols-3' : 'lg:grid-cols-2'}`}>
        {isAdmin && <Card>
          <PageHeader title="Today's arrivals" description={`${arrivals.length} active guest${arrivals.length === 1 ? '' : 's'} checked in today`} />
          <div className="mt-3 divide-y divide-brand-line">
            {arrivalsPagination.pageItems.map(rental => (
              <div key={rental.id} className="flex items-center justify-between gap-3 py-3">
                <span className="truncate text-sm font-medium text-brand-text">{rental.customer_name}</span>
                <span className="shrink-0 text-xs text-brand-muted">Room {rental.room_number} · {rentalTime(rental.check_in)}</span>
              </div>
            ))}
            {!arrivals.length && <p className="py-4 text-sm text-brand-muted">No arrivals today.</p>}
          </div>
          <Pagination
            page={arrivalsPagination.page}
            pageSize={arrivalsPagination.pageSize}
            total={arrivalsPagination.total}
            onPageChange={arrivalsPagination.setPage}
            onPageSizeChange={arrivalsPagination.setPageSize}
          />
        </Card>}
        <DashboardScheduleCard
          title="Today's departures"
          description={`${departures.length} active guest${departures.length === 1 ? '' : 's'} due out today`}
          rentals={departures}
          emptyMessage="No departures due today."
        />
        <DashboardScheduleCard
          title="Overdue checkouts"
          description="Active stays with a past checkout date"
          rentals={overdueDepartures}
          emptyMessage="No overdue checkouts."
          highlightOverdue
        />
      </div>
    </Page></LocalizedContent>
  )
}

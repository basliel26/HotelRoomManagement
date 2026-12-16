import { useEffect, useState } from 'react'
import { db } from '../lib/db'
import { SyncBar } from '../components/SyncBar'
import { useAuth } from '../context/AuthContext'
import { useBranch } from '../context/BranchContext'
import { BranchPicker } from '../components/BranchPicker'
import { buildEffectivePayments, summarizeRevenue, todayKey } from '../lib/revenue'
import { Page, PageHeader, StatCard } from '../components/ui'

export function DashboardPage() {
  const { profile } = useAuth()
  const { branchId } = useBranch()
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
  async function load() {
    const b = profile?.role === 'admin' ? (branchId || null) : (profile?.branch_id || null)
    const [rooms, rentals, payments, meals] = await Promise.all([
      db.list('rooms', b),
      db.list('rentals', b),
      db.list('rental_payments', b),
      db.list('meal_services', b)
    ])
    const rentalRows = rentals as any[]
    const effectivePayments = buildEffectivePayments(rentalRows, payments as any[])
    const allRevenue = summarizeRevenue({ rentals: rentalRows, effectivePayments, meals: meals as any[] })
    const today = todayKey()
    const todayRevenue = summarizeRevenue({ rentals: rentalRows, effectivePayments, meals: meals as any[], from: today, to: today })
    const active = rentalRows.filter(r=>r.status==='active')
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
  }
  useEffect(()=>{ load() }, [profile?.id, branchId])
  const cards = [
    ['Rooms', stats.rooms],
    ['Occupied', stats.active],
    ['Available', stats.available],
    ['Total revenue', 'ETB ' + stats.totalRevenue.toFixed(2)],
    ["Today's revenue", 'ETB ' + stats.todayRevenue.toFixed(2)],
    ['Room payments', 'ETB ' + stats.roomRevenue.toFixed(2)],
    ['Meal revenue', 'ETB ' + stats.mealRevenue.toFixed(2)],
    ['Cash / Transfer', 'ETB ' + stats.cash.toFixed(2) + ' / ' + stats.transfer.toFixed(2)]
  ] as const
  return (
    <Page>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader title="Dashboard" description="Branch overview, occupancy and revenue." />
        <BranchPicker />
      </div>
      <SyncBar onSynced={load} />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map(([k,v]) => (
          <StatCard key={k} label={k} value={v} />
        ))}
      </div>
    </Page>
  )
}

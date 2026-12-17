import type { Rental, Room } from '@hrm/domain'
import type { buildRevenueBuckets, EffectivePayment, summarizeRevenue } from '../lib/revenue'
import type { PaginationResult } from '../lib/usePagination'
import { BreakdownChart, PaymentMethodChart, RevenueTrendChart } from './InsightsCharts'
import { Badge, Button, Card, PageHeader, Pagination, StatCard } from './ui'

export function RevenuePanel({
  summary,
  points,
  description
}: {
  summary: ReturnType<typeof summarizeRevenue>
  points: ReturnType<typeof buildRevenueBuckets>
  description: string
}) {
  const { roomTotal, mealTotal, checkInTotal, extensionTotal, topUpTotal, cash, transfer } = summary

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Total revenue" value={`ETB ${summary.total.toFixed(2)}`} />
        <StatCard label="Room payments" value={`ETB ${roomTotal.toFixed(2)}`} />
        <StatCard label="Meal revenue" value={`ETB ${mealTotal.toFixed(2)}`} />
        <StatCard label="Check-in payments" value={`ETB ${checkInTotal.toFixed(2)}`} />
        <StatCard label="Extensions" value={`ETB ${(extensionTotal + topUpTotal).toFixed(2)}`} />
        <StatCard label="Cash / Transfer" value={`ETB ${cash.toFixed(2)} / ${transfer.toFixed(2)}`} />
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <RevenueTrendChart points={points} description={description} className="xl:col-span-2" />
        <PaymentMethodChart cash={cash} transfer={transfer} />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <BreakdownChart
          title="Revenue sources"
          description="Room payments and meal sales"
          entries={[
            { label: 'Room payments', value: roomTotal, color: 'accent' },
            { label: 'Meals', value: mealTotal, color: 'secondary' }
          ]}
        />
        <BreakdownChart
          title="Room payment types"
          description="Check-in payments, extensions, and top-ups"
          entries={[
            { label: 'Check-in', value: checkInTotal, color: 'accent' },
            { label: 'Extensions', value: extensionTotal, color: 'secondary' },
            { label: 'Top-ups', value: topUpTotal, color: 'muted' }
          ]}
        />
      </div>
    </div>
  )
}

export function RentalHistoryPanel({
  count,
  roomById,
  pagination,
  onExport,
  onDetails,
  onReceipt
}: {
  count: number
  roomById: ReadonlyMap<string, Room>
  pagination: PaginationResult<Rental>
  onExport: () => void
  onDetails: (rental: Rental) => void
  onReceipt: (rental: Rental) => void
}) {
  return (
    <Card>
      <div className="mb-3 flex items-center justify-between gap-3">
        <PageHeader title="Rentals" description={`(${count})`} />
        <Button variant="secondary" onClick={onExport}>Export rentals CSV</Button>
      </div>
      <div className="divide-y divide-brand-line">
        {pagination.pageItems.map(rental => {
          const room = roomById.get(rental.room_id)
          return (
            <div key={rental.id} className="flex flex-col gap-2 p-3 last:border-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-brand-text">{rental.customer_name}</span>
                <span className="text-brand-muted">Room {room?.room_number || '?'}</span>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-sm text-brand-muted">
                <span>In: {(rental.check_in || '').replace('T', ' ')}</span>
                <span>Out: {(rental.actual_check_out || rental.expected_check_out || '').replace('T', ' ')}</span>
                <span>ETB {Number(rental.total_amount || 0).toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <Badge variant={rental.status === 'cancelled' ? 'danger' : rental.status === 'active' ? 'success' : 'default'}>{rental.status}</Badge>
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => onDetails(rental)}>Details</Button>
                  <Button size="sm" onClick={() => onReceipt(rental)}>Receipt</Button>
                </div>
              </div>
            </div>
          )
        })}
        {!count && <div className="p-3 text-brand-muted">No rentals found.</div>}
      </div>
      <Pagination
        page={pagination.page}
        pageSize={pagination.pageSize}
        total={pagination.total}
        onPageChange={pagination.setPage}
        onPageSizeChange={pagination.setPageSize}
      />
    </Card>
  )
}

export function PaymentLedgerPanel({
  count,
  pagination,
  rentalById,
  label,
  onExport
}: {
  count: number
  pagination: PaginationResult<EffectivePayment>
  rentalById: ReadonlyMap<string, Rental>
  label: (id: string) => string
  onExport: () => void
}) {
  return (
    <Card>
      <div className="mb-3 flex items-center justify-between gap-3">
        <PageHeader title="Payment & extension ledger" description={`(${count})`} />
        <Button variant="secondary" onClick={onExport}>Export payments CSV</Button>
      </div>
      <div className="divide-y divide-brand-line">
        {pagination.pageItems.map(payment => {
          const rental = rentalById.get(payment.rental_id)
          return (
            <div key={payment.id} className="flex flex-col gap-2 p-3 last:border-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm text-brand-muted">{String(payment.paid_at || '').replace('T', ' ').slice(0, 16)}</span>
                <span className="text-brand-text">{rental?.customer_name || label(payment.rental_id)}</span>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-sm text-brand-muted">
                <span>{payment.payment_type}</span>
                <span>{payment.payment_method}</span>
                <span>ETB {Number(payment.amount || 0).toFixed(2)}</span>
              </div>
              <span className="text-sm text-brand-muted">{payment.note || '-'}</span>
            </div>
          )
        })}
        {!count && <div className="p-3 text-brand-muted">No payments found.</div>}
      </div>
      <Pagination
        page={pagination.page}
        pageSize={pagination.pageSize}
        total={pagination.total}
        onPageChange={pagination.setPage}
        onPageSizeChange={pagination.setPageSize}
      />
    </Card>
  )
}

import { useLocale } from '../context/LocaleContext'
import { usePagination } from '../lib/usePagination'
import { Badge, Card, PageHeader, Pagination } from './ui'

export type ScheduleRental = {
  id: string
  customer_name: string
  room_number: string
  check_in: string
  expected_check_out: string
}

export function rentalTime(value: string) {
  return String(value || '').replace('T', ' ').slice(11, 16)
}

export function DashboardScheduleCard({
  title,
  description,
  rentals,
  emptyMessage,
  highlightOverdue = false
}: {
  title: string
  description: string
  rentals: ScheduleRental[]
  emptyMessage: string
  highlightOverdue?: boolean
}) {
  const { t } = useLocale()
  const now = new Date()
  const pagination = usePagination(rentals, `${title}|${rentals.map(rental => rental.id).join('|')}`)

  return (
    <Card>
      <PageHeader title={title} description={description} />
      <div className="mt-3 divide-y divide-brand-line">
        {pagination.pageItems.map(rental => {
          const checkout = rental.expected_check_out.replace(' ', 'T')
          const isOverdue = highlightOverdue || (Number.isFinite(new Date(checkout).getTime()) && new Date(checkout) < now)
          return (
            <div key={rental.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-brand-text">{rental.customer_name}</p>
                <p className="mt-1 text-xs text-brand-muted">{t('Room {number} · {time}', { number: rental.room_number, time: rentalTime(rental.expected_check_out) })}</p>
              </div>
              <Badge variant={isOverdue ? 'danger' : 'default'}>{isOverdue ? 'Overdue' : 'Due today'}</Badge>
            </div>
          )
        })}
        {!rentals.length && <p className="py-4 text-sm text-brand-muted">{emptyMessage}</p>}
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

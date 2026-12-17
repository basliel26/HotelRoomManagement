import { Eye, Pencil, Power, Printer, Trash2 } from 'lucide-react'
import type { BreakfastType, MealService as Meal, Rental, Room } from '@hrm/domain'
import { useLocale } from '../context/LocaleContext'
import type { PaginationResult } from '../lib/usePagination'
import { Badge, Button, Card, OverflowMenu, PageHeader, Pagination, Select, StatCard } from './ui'

type MealLookups = {
  rentalById: ReadonlyMap<string, Rental>
  roomById: ReadonlyMap<string, Room>
}

function MealPagination<T>({ pagination }: { pagination: PaginationResult<T> }) {
  return (
    <Pagination
      page={pagination.page}
      pageSize={pagination.pageSize}
      total={pagination.total}
      onPageChange={pagination.setPage}
      onPageSizeChange={pagination.setPageSize}
    />
  )
}

export function TodayMealsPanel({
  meals,
  lookups,
  pagination,
  onDetails,
  onIssueVoucher
}: {
  meals: Meal[]
  lookups: MealLookups
  pagination: PaginationResult<Meal>
  onDetails: (meal: Meal) => void
  onIssueVoucher: (meal: Meal) => void
}) {
  const { t } = useLocale()

  return (
    <Card>
      <PageHeader title="Today's services" description={t('{count} meals recorded today', { count: meals.length })} />
      <div className="mt-4 divide-y divide-brand-line">
        {pagination.pageItems.map(meal => {
          const rental = lookups.rentalById.get(meal.rental_id)
          const room = rental ? lookups.roomById.get(rental.room_id) : undefined
          return (
            <div key={meal.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-brand-text">{rental?.customer_name || 'Rental'} • Room {room?.room_number || '?'}</p>
                <p className="mt-1 text-sm text-brand-muted">{meal.item_name} • {meal.is_complimentary ? 'Complimentary' : `ETB ${Number(meal.item_price || 0).toFixed(2)}`}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={meal.pickup_status === 'picked_up' ? 'success' : 'default'}>
                  {meal.pickup_status === 'picked_up' ? (meal.picked_up_by ? t('Picked up · {name}', { name: meal.picked_up_by }) : t('Picked up')) : t('Awaiting pickup')}
                </Badge>
                <Button size="sm" variant="secondary" onClick={() => onDetails(meal)}><Eye className="mr-1.5 h-3.5 w-3.5" />Details</Button>
                {meal.pickup_status !== 'picked_up' && <Button size="sm" variant="primary" onClick={() => onIssueVoucher(meal)}><Printer className="mr-1.5 h-3.5 w-3.5" />Issue voucher</Button>}
              </div>
            </div>
          )
        })}
        {!meals.length && <div className="p-3 text-brand-muted">No meals recorded today.</div>}
      </div>
      <MealPagination pagination={pagination} />
    </Card>
  )
}

export function BreakfastMenuPanel({
  types,
  pagination,
  onEdit,
  onToggle,
  onDelete
}: {
  types: BreakfastType[]
  pagination: PaginationResult<BreakfastType>
  onEdit: (type: BreakfastType) => void
  onToggle: (type: BreakfastType) => void
  onDelete: (type: BreakfastType) => void
}) {
  const { t } = useLocale()

  return (
    <Card>
      <PageHeader title="Breakfast Menu" description={t('{count} configured items', { count: types.length })} />
      <div className="mt-4 divide-y divide-brand-line">
        {pagination.pageItems.map(type => (
          <div key={type.id} className="flex items-center justify-between gap-3 py-4">
            <div>
              <span className="font-semibold">{type.name}</span>
              {!type.is_active && <span className="ml-2 text-xs text-brand-danger">(inactive)</span>}
              <div className="mt-1 text-sm text-brand-muted">ETB {Number(type.price || 0).toFixed(2)}</div>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => onEdit(type)}><Pencil className="mr-1.5 h-3.5 w-3.5" />Edit</Button>
              <OverflowMenu
                label={`More actions for ${type.name}`}
                actions={[
                  { label: type.is_active ? 'Deactivate item' : 'Activate item', icon: <Power className="h-4 w-4 shrink-0" aria-hidden="true" />, onSelect: () => onToggle(type) },
                  { label: 'Remove menu item', icon: <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />, onSelect: () => onDelete(type), destructive: true }
                ]}
              />
            </div>
          </div>
        ))}
        {!types.length && <div className="py-3 text-brand-muted">No breakfast items yet.</div>}
      </div>
      <MealPagination pagination={pagination} />
    </Card>
  )
}

export function MealHistoryPanel({
  meals,
  rentals,
  lookups,
  historyRental,
  pagination,
  onHistoryRentalChange,
  onDetails,
  onIssueVoucher,
  onEdit,
  onDelete
}: {
  meals: Meal[]
  rentals: Rental[]
  lookups: MealLookups
  historyRental: string
  pagination: PaginationResult<Meal>
  onHistoryRentalChange: (rentalId: string) => void
  onDetails: (meal: Meal) => void
  onIssueVoucher: (meal: Meal) => void
  onEdit: (meal: Meal) => void
  onDelete: (meal: Meal) => void
}) {
  const { t } = useLocale()

  return (
    <Card>
      <PageHeader title="Meal history" description={t('{count} meal records', { count: meals.length })} />
      <Select value={historyRental} onChange={event => onHistoryRentalChange(event.target.value)} aria-label={t('Filter by rental')} className="mb-4 mt-4 w-fit max-w-full sm:max-w-xs">
        <option value="">All rentals</option>
        {rentals.map(rental => <option key={rental.id} value={rental.id}>{rental.customer_name}</option>)}
      </Select>
      <div className="divide-y divide-brand-line">
        {pagination.pageItems.map(meal => {
          const rental = lookups.rentalById.get(meal.rental_id)
          const room = rental ? lookups.roomById.get(rental.room_id) : undefined
          return (
            <div key={meal.id} className="flex flex-col gap-2 p-3 last:border-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>{meal.service_date} • {rental?.customer_name || 'Rental'} • Room {room?.room_number || '?'}</span>
                <span className="text-sm text-brand-muted">{meal.delivery_method === 'room' ? 'Room delivery' : 'Restaurant'}{meal.notes ? ' • ' + meal.notes : ''}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-brand-muted">{meal.is_complimentary ? 'Complimentary' : `ETB ${Number(meal.item_price || 0).toFixed(2)}`}</span>
                  <Badge variant={meal.pickup_status === 'picked_up' ? 'success' : 'default'}>
                    {meal.pickup_status === 'picked_up' ? 'Picked up' : 'Awaiting pickup'}
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" onClick={() => onDetails(meal)}><Eye className="mr-1.5 h-3.5 w-3.5" />Details</Button>
                  {meal.pickup_status !== 'picked_up' && (
                    <>
                      <Button size="sm" variant="primary" onClick={() => onIssueVoucher(meal)}><Printer className="mr-1.5 h-3.5 w-3.5" />Issue voucher</Button>
                      <OverflowMenu
                        label={`More actions for ${meal.item_name}`}
                        actions={[
                          { label: 'Edit meal', icon: <Pencil className="h-4 w-4 shrink-0" aria-hidden="true" />, onSelect: () => onEdit(meal) },
                          { label: 'Remove meal', icon: <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />, onSelect: () => onDelete(meal), destructive: true }
                        ]}
                      />
                    </>
                  )}
                </div>
              </div>
            </div>
          )
        })}
        {!meals.length && <div className="p-3 text-brand-muted">No meal records found.</div>}
      </div>
      <MealPagination pagination={pagination} />
    </Card>
  )
}

export function MealOverviewPanel({
  todayCount,
  mealCount,
  breakfastTotal
}: {
  todayCount: number
  mealCount: number
  breakfastTotal: number
}) {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Meals today" value={String(todayCount)} />
        <StatCard label="Meal records" value={String(mealCount)} />
        <StatCard label="Breakfast charges" value={`ETB ${breakfastTotal.toFixed(2)}`} />
      </div>
      <Card>
        <PageHeader title="Meal overview" description="Use Record meal to add a new service charge." />
        <div className="mt-5 rounded-xl border border-brand-line bg-brand-panel2 p-5">
          <div className="text-sm text-brand-muted">Quick total</div>
          <div className="mt-2 text-3xl font-bold text-brand-text">ETB {breakfastTotal.toFixed(2)}</div>
        </div>
      </Card>
    </div>
  )
}

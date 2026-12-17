import { Card } from './ui'
import { useLocale } from '../context/LocaleContext'

export type RevenueBucket = {
  key: string
  label: string
  amount: number
}

export type BreakdownEntry = {
  label: string
  value: number
  color: 'accent' | 'secondary' | 'muted' | 'danger'
}

const breakdownColors: Record<BreakdownEntry['color'], string> = {
  accent: 'bg-brand-accent',
  secondary: 'bg-brand-secondary',
  muted: 'bg-brand-muted',
  danger: 'bg-brand-danger'
}

function formatAmount(amount: number, locale: string) {
  return amount.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function BreakdownChart({
  title,
  description,
  entries,
  valueType = 'currency',
  className = ''
}: {
  title: string
  description: string
  entries: BreakdownEntry[]
  valueType?: 'currency' | 'count'
  className?: string
}) {
  const { t, language } = useLocale()
  const locale = language === 'am' ? 'am-ET' : language === 'om' ? 'om-ET' : 'en-US'
  const total = entries.reduce((sum, entry) => sum + entry.value, 0)
  const formatValue = (value: number) =>
    valueType === 'currency' ? `ETB ${formatAmount(value, locale)}` : String(value)

  return (
    <Card className={className}>
      <div className="mb-5">
        <h2 className="text-sm font-semibold text-brand-text">{title}</h2>
        <p className="mt-1 text-xs text-brand-muted">{description}</p>
      </div>
      {total > 0 ? (
        <div className="space-y-4">
          {entries.map(entry => (
            <div key={entry.label}>
              <div className="mb-1.5 flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-xs text-brand-muted">
                  <span className={`h-2.5 w-2.5 rounded-full ${breakdownColors[entry.color]}`} />
                  {t(entry.label)}
                </span>
                <span className="text-sm font-semibold text-brand-text">{formatValue(entry.value)}</span>
              </div>
              <div
                className="h-2 overflow-hidden rounded-full bg-brand-panel2"
                role="img"
                aria-label={t('{label}: {value}, {percent}%', { label: t(entry.label), value: formatValue(entry.value), percent: Math.round(entry.value / total * 100) })}
              >
                <div
                  className={`h-full rounded-full ${breakdownColors[entry.color]}`}
                  style={{ width: `${Math.max(0, Math.min(100, entry.value / total * 100))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex min-h-32 items-center justify-center rounded-lg border border-dashed border-brand-line text-sm text-brand-muted">
          {t('No data recorded for this period.')}
        </div>
      )}
    </Card>
  )
}

function formatCompactAmount(amount: number, locale: string) {
  return new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(amount)
}

export function RevenueTrendChart({
  points,
  title = 'Revenue trend',
  description,
  className = ''
}: {
  points: RevenueBucket[]
  title?: string
  description: string
  className?: string
}) {
  const { t, language } = useLocale()
  const locale = language === 'am' ? 'am-ET' : language === 'om' ? 'om-ET' : 'en-US'
  const width = 720
  const height = 240
  const left = 64
  const right = 12
  const top = 18
  const bottom = 194
  const chartWidth = width - left - right
  const chartHeight = bottom - top
  const maxAmount = Math.max(...points.map(point => point.amount), 0)
  const scaleMax = maxAmount || 1
  const slotWidth = points.length ? chartWidth / points.length : 0
  const barWidth = Math.min(34, slotWidth * 0.58)
  const labelStep = Math.max(1, Math.ceil(points.length / 7))
  const ticks = Array.from({ length: 5 }, (_, index) => maxAmount * index / 4)

  return (
    <Card className={className}>
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-brand-text">{t(title)}</h2>
        <p className="mt-1 text-xs text-brand-muted">{t(description)}</p>
      </div>
      {points.length && maxAmount > 0 ? (
        <div className="overflow-x-auto">
          <svg
            className="h-auto w-full min-w-[560px]"
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={t('{title} bar chart in Ethiopian birr', { title: t(title) })}
          >
            {ticks.map((tick, index) => {
              const y = bottom - (tick / scaleMax) * chartHeight
              return (
                <g key={index}>
                  <line x1={left} x2={width - right} y1={y} y2={y} stroke="rgb(var(--brand-line))" strokeWidth="1" />
                  <text x={left - 8} y={y + 4} textAnchor="end" fill="rgb(var(--brand-muted))" fontSize="10">
                    ETB {formatCompactAmount(tick, locale)}
                  </text>
                </g>
              )
            })}
            {points.map((point, index) => {
              const x = left + index * slotWidth + (slotWidth - barWidth) / 2
              const barHeight = (point.amount / scaleMax) * chartHeight
              const showLabel = points.length <= 10 || index % labelStep === 0 || index === points.length - 1
              return (
                <g key={point.key}>
                  <rect
                    x={x}
                    y={bottom - barHeight}
                    width={barWidth}
                    height={barHeight}
                    rx="4"
                    fill="rgb(var(--brand-accent))"
                  >
                    <title>{`${point.label}: ETB ${formatAmount(point.amount, locale)}`}</title>
                  </rect>
                  {showLabel && (
                    <text
                      x={x + barWidth / 2}
                      y={bottom + 18}
                      textAnchor="middle"
                      fill="rgb(var(--brand-muted))"
                      fontSize="10"
                    >
                      {point.label}
                    </text>
                  )}
                </g>
              )
            })}
          </svg>
        </div>
      ) : (
        <div className="flex min-h-40 items-center justify-center rounded-lg border border-dashed border-brand-line text-sm text-brand-muted">
          {t(points.length ? 'No revenue recorded in this period.' : 'No dates available for this period.')}
        </div>
      )}
    </Card>
  )
}

export function OccupancyChart({
  occupied,
  available,
  total,
  className = ''
}: {
  occupied: number
  available: number
  total: number
  className?: string
}) {
  const { t } = useLocale()
  const occupancy = total > 0 ? occupied / total * 100 : 0
  const occupiedWidth = Math.min(100, occupancy)

  return (
    <Card className={className}>
      <div className="mb-5">
        <h2 className="text-sm font-semibold text-brand-text">{t('Room occupancy')}</h2>
        <p className="mt-1 text-xs text-brand-muted">{t('Current room availability')}</p>
      </div>
      {total > 0 ? (
        <>
          <div
            className="flex h-4 overflow-hidden rounded-full bg-brand-panel2"
            role="img"
            aria-label={t('{occupied} of {total} rooms occupied, {available} available', { occupied, total, available: t('Available') })}
          >
            <div className="h-full bg-brand-accent transition-[width]" style={{ width: `${occupiedWidth}%` }} />
            <div className="h-full bg-brand-secondary transition-[width]" style={{ width: `${Math.max(0, 100 - occupiedWidth)}%` }} />
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div>
              <p className="flex items-center gap-2 text-xs text-brand-muted">
                <span className="h-2.5 w-2.5 rounded-full bg-brand-accent" /> {t('Occupied')}
              </p>
              <p className="mt-1 text-lg font-bold text-brand-text">{occupied}</p>
            </div>
            <div>
              <p className="flex items-center gap-2 text-xs text-brand-muted">
                <span className="h-2.5 w-2.5 rounded-full bg-brand-secondary" /> {t('Available')}
              </p>
              <p className="mt-1 text-lg font-bold text-brand-text">{available}</p>
            </div>
          </div>
          <p className="mt-4 text-xs text-brand-muted">{t('{percent}% occupied · {total} rooms total', { percent: occupancy.toFixed(0), total })}</p>
        </>
      ) : (
        <div className="flex min-h-40 items-center justify-center rounded-lg border border-dashed border-brand-line text-sm text-brand-muted">
          {t('No rooms configured for this branch.')}
        </div>
      )}
    </Card>
  )
}

export function PaymentMethodChart({
  cash,
  transfer,
  className = ''
}: {
  cash: number
  transfer: number
  className?: string
}) {
  const { t, language } = useLocale()
  const locale = language === 'am' ? 'am-ET' : language === 'om' ? 'om-ET' : 'en-US'
  const total = cash + transfer
  const cashWidth = total > 0 ? cash / total * 100 : 0

  return (
    <Card className={className}>
      <div className="mb-5">
        <h2 className="text-sm font-semibold text-brand-text">{t('Payment methods')}</h2>
        <p className="mt-1 text-xs text-brand-muted">{t('Room payments · cash vs bank transfer')}</p>
      </div>
      <div
        className="flex h-4 overflow-hidden rounded-full bg-brand-panel2"
        role="img"
        aria-label={t('Cash ETB {cash} and transfer ETB {transfer}', { cash: formatAmount(cash, locale), transfer: formatAmount(transfer, locale) })}
      >
        {total > 0 && (
          <>
            <div className="h-full bg-brand-accent" style={{ width: `${cashWidth}%` }} />
            <div className="h-full bg-brand-secondary" style={{ width: `${100 - cashWidth}%` }} />
          </>
        )}
      </div>
      <div className="mt-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-xs text-brand-muted">
            <span className="h-2.5 w-2.5 rounded-full bg-brand-accent" /> {t('Cash')}
          </p>
          <p className="text-sm font-semibold text-brand-text">ETB {formatAmount(cash, locale)}</p>
        </div>
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-xs text-brand-muted">
            <span className="h-2.5 w-2.5 rounded-full bg-brand-secondary" /> {t('Transfer')}
          </p>
          <p className="text-sm font-semibold text-brand-text">ETB {formatAmount(transfer, locale)}</p>
        </div>
      </div>
      {total === 0 && <p className="mt-4 text-xs text-brand-muted">{t('No payments recorded for this period.')}</p>}
    </Card>
  )
}

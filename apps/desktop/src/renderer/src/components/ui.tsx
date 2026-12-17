import { PropsWithChildren, useEffect, useId, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, MoreHorizontal } from 'lucide-react'
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '../lib/usePagination'
import { userFacingError } from '../lib/userFacingError'
import { useLocale } from '../context/LocaleContext'

const FOCUSABLE_SELECTOR = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

function useOverlayFocus(open: boolean, onClose: () => void, containerRef: React.RefObject<HTMLElement | null>) {
  const closeRef = useRef(onClose)
  useEffect(() => { closeRef.current = onClose }, [onClose])
  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    const focusableItems = () => Array.from(containerRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR) ?? [])
      .filter(element => element.getClientRects().length > 0)
    focusableItems()[0]?.focus()
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeRef.current()
        return
      }
      if (event.key !== 'Tab') return
      const items = focusableItems()
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      previous?.focus()
    }
  }, [open, containerRef])
}

export function Card({ children, className = '', ...props }: PropsWithChildren<{ className?: string } & React.HTMLAttributes<HTMLDivElement>>) {
  return <div className={`card ${className}`} {...props}>{children}</div>
}

export function Button({
  children,
  className = '',
  variant = 'primary',
  size = 'md',
  disabled,
  ...props
}: {
  children?: React.ReactNode
  className?: string
  variant?: 'primary' | 'secondary' | 'success' | 'danger'
  size?: 'sm' | 'md'
  disabled?: boolean
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const { t } = useLocale()
  const base = 'inline-flex items-center justify-center rounded-button font-semibold transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-brand-accent/30 disabled:opacity-50 disabled:pointer-events-none'
  const sizes: Record<string, string> = { sm: 'px-2.5 py-1.5 text-[11px]', md: 'px-3 py-2 text-[13px]' }
  const variants: Record<string, string> = {
    primary: 'bg-brand-accent text-white shadow-sm hover:bg-brand-accent2',
    secondary: 'bg-brand-panel border border-brand-line text-brand-text shadow-sm hover:bg-brand-panel2',
    success: 'bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100',
    danger: 'bg-brand-dangerBg border border-red-100 text-brand-danger hover:bg-red-100'
  }
  return (
    <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} disabled={disabled} {...props} aria-label={props['aria-label'] ? t(props['aria-label']) : undefined} title={props.title ? t(props.title) : undefined}>
      {children}
    </button>
  )
}

export type OverflowMenuAction = {
  label: string
  icon: React.ReactNode
  onSelect: () => void
  destructive?: boolean
}

export function OverflowMenu({
  label,
  actions
}: {
  label: string
  actions: OverflowMenuAction[]
}) {
  const { t } = useLocale()
  const [open, setOpen] = useState(false)
  const id = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    menuRef.current?.querySelector<HTMLButtonElement>('button')?.focus()
    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
        return
      }
      if (!menuRef.current?.contains(document.activeElement)) return
      const items = Array.from(menuRef.current.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'))
      const currentIndex = items.indexOf(document.activeElement as HTMLButtonElement)
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        const direction = event.key === 'ArrowDown' ? 1 : -1
        items[(currentIndex + direction + items.length) % items.length]?.focus()
      } else if (event.key === 'Home') {
        event.preventDefault()
        items[0]?.focus()
      } else if (event.key === 'End') {
        event.preventDefault()
        items[items.length - 1]?.focus()
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  return (
    <div
      ref={rootRef}
      className={`relative ${open ? 'z-20' : ''}`}
      onBlur={event => {
        const nextTarget = event.relatedTarget
        if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) setOpen(false)
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-label={t(label)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-controls={id}
        onClick={() => setOpen(value => !value)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-button border border-brand-line bg-brand-panel text-brand-text shadow-sm transition-colors hover:bg-brand-panel2 focus:outline-none focus:ring-2 focus:ring-brand-accent/30"
      >
        <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
      </button>
      {open && (
        <div
          ref={menuRef}
          id={id}
          role="menu"
          aria-label={t(label)}
          className="absolute right-0 top-full z-30 mt-2 w-48 rounded-xl border border-brand-line bg-brand-panel p-1.5 shadow-xl"
        >
          {actions.map(action => (
            <button
              key={action.label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                action.onSelect()
              }}
              className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm focus:outline-none ${
                action.destructive
                  ? 'text-brand-danger hover:bg-brand-dangerBg focus:bg-brand-dangerBg focus-visible:ring-2 focus-visible:ring-brand-accent/40'
                  : 'text-brand-text hover:bg-brand-panel2 focus:bg-brand-panel2 focus-visible:ring-2 focus-visible:ring-brand-accent/40'
              }`}
            >
              {action.icon}
              <span>{t(action.label)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function Input({ className = '', ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  const { t } = useLocale()
  return (
    <input
      className={`rounded-input border border-brand-line bg-brand-panel2 text-sm text-brand-text placeholder-brand-muted/70 focus:border-brand-accent focus:ring-1 focus:ring-brand-accent block w-full px-3 py-2 ${className}`}
      {...props}
      placeholder={props.placeholder ? t(props.placeholder) : undefined}
      aria-label={props['aria-label'] ? t(props['aria-label']) : undefined}
    />
  )
}

export function Textarea({ className = '', ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const { t } = useLocale()
  return (
    <textarea
      className={`rounded-input border border-brand-line bg-brand-panel2 text-sm text-brand-text placeholder-brand-muted/70 focus:border-brand-accent focus:ring-1 focus:ring-brand-accent block w-full px-3 py-2 ${className}`}
      {...props}
      placeholder={props.placeholder ? t(props.placeholder) : undefined}
      aria-label={props['aria-label'] ? t(props['aria-label']) : undefined}
    />
  )
}

export function Select({ className = '', ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  const { t } = useLocale()
  return (
    <select
      className={`rounded-input border border-brand-line bg-brand-panel2 text-sm text-brand-text focus:border-brand-accent focus:ring-1 focus:ring-brand-accent block w-full px-3 py-2 ${className}`}
      {...props}
      aria-label={props['aria-label'] ? t(props['aria-label']) : undefined}
    />
  )
}

export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange
}: {
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
  onPageSizeChange: (pageSize: number) => void
}) {
  const { t } = useLocale()
  if (!total || (total <= DEFAULT_PAGE_SIZE && pageSize === DEFAULT_PAGE_SIZE)) return null
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const currentPage = Math.min(page, pageCount)
  const firstItem = (currentPage - 1) * pageSize + 1
  const lastItem = Math.min(currentPage * pageSize, total)

  return (
    <nav aria-label={t('List pagination')} className="flex flex-col gap-3 border-t border-brand-line px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-brand-muted" aria-live="polite">
        {t('Showing {first}–{last} of {total}', { first: firstItem, last: lastItem, total })}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-xs text-brand-muted">
          {t('Rows')}
          <Select
            aria-label={t('Rows per page')}
            value={pageSize}
            onChange={event => onPageSizeChange(Number(event.target.value))}
            className="w-20 px-2 py-1.5"
          >
            {PAGE_SIZE_OPTIONS.map(size => <option key={size} value={size}>{size}</option>)}
          </Select>
        </label>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          aria-label={t('Previous page')}
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">{t('Previous')}</span>
        </Button>
        <span className="min-w-16 text-center text-xs text-brand-muted" aria-current="page">
          {currentPage} / {pageCount}
        </span>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          aria-label={t('Next page')}
          disabled={currentPage >= pageCount}
          onClick={() => onPageChange(currentPage + 1)}
        >
          <span className="hidden sm:inline">{t('Next')}</span>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </nav>
  )
}

export function Badge({ children, variant = 'default', className = '' }: { children?: React.ReactNode; variant?: 'default' | 'success' | 'danger'; className?: string }) {
  const { t } = useLocale()
  const variants: Record<string, string> = {
    default: 'bg-slate-100 border border-slate-200 text-slate-700',
    success: 'bg-emerald-50 border border-emerald-200 text-emerald-700',
    danger: 'bg-red-50 border border-red-100 text-red-700'
  }
  return <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${variants[variant]} ${className}`}>{typeof children === 'string' ? t(children) : children}</span>
}

export function StatCard({ label, value }: { label: string; value: string | number }) {
  const { t } = useLocale()
  return (
    <div className="card min-h-28 flex flex-col justify-between">
      <p className="text-xs font-semibold uppercase tracking-wider text-brand-muted">{t(label)}</p>
      <p className="mt-3 text-xl font-bold tracking-tight text-brand-text">{value}</p>
    </div>
  )
}

export function PageHeader({ title, description, className = '' }: { title: string; description?: string; className?: string }) {
  const { t } = useLocale()
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <h1 className="text-xl font-bold tracking-tight text-brand-text sm:text-2xl">{t(title)}</h1>
      {description && <p className="text-sm leading-6 text-brand-muted">{t(description)}</p>}
    </div>
  )
}

export function Container({ children, className = '' }: { children?: React.ReactNode; className?: string }) {
  return <div className={`max-w-7xl mx-auto px-4 ${className}`}>{children}</div>
}

export function Page({ children, className = '' }: { children?: React.ReactNode; className?: string }) {
  return <div className={`page space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8 ${className}`}>{children}</div>
}

export function Section({ children, className = '' }: { children?: React.ReactNode; className?: string }) {
  return <div className={`mb-6 ${className}`}>{children}</div>
}

export function Dialog({ open, onClose, label, children }: { open: boolean; onClose: () => void; label?: string; children: React.ReactNode }) {
  const { t } = useLocale()
  const dialogRef = useRef<HTMLDivElement | null>(null)
  useOverlayFocus(open, onClose, dialogRef)
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-sm" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={t(label ?? 'Dialog')}
        className="bg-brand-panel border border-brand-line rounded-2xl p-6 shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
        <div className="mt-4 flex justify-end">
          <Button variant="secondary" size="sm" onClick={onClose}>
            {t('Close')}
          </Button>
        </div>
      </div>
    </div>
  )
}

export function Modal({
  open,
  onClose,
  title,
  description,
  size = 'md',
  children
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  size?: 'sm' | 'md' | 'lg'
  children: React.ReactNode
}) {
  const { t } = useLocale()
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const titleId = useId()
  useOverlayFocus(open, onClose, dialogRef)
  if (!open) return null
  const maxWidth = size === 'sm' ? 'max-w-md' : size === 'lg' ? 'max-w-3xl' : 'max-w-xl'
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-sm" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`max-h-[92vh] w-full ${maxWidth} overflow-hidden rounded-2xl border border-brand-line bg-brand-panel shadow-2xl`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-brand-line px-6 py-5">
          <div>
            <h2 id={titleId} className="text-xl font-bold tracking-tight text-brand-text">{t(title)}</h2>
            {description && <p className="mt-1 text-sm text-brand-muted">{t(description)}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label={t('Close')} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-brand-line text-brand-muted hover:bg-brand-panel2 hover:text-brand-text">×</button>
        </div>
        <div className="max-h-[calc(92vh-84px)] overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  )
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  confirmingLabel = 'Please wait...',
  variant = 'danger'
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => Promise<void>
  title: string
  description: string
  confirmLabel?: string
  confirmingLabel?: string
  variant?: 'danger' | 'primary'
}) {
  const { t } = useLocale()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function close() {
    if (busy) return
    setError('')
    onClose()
  }

  async function confirm() {
    setBusy(true)
    setError('')
    try {
      await onConfirm()
      onClose()
    } catch (reason) {
      setError(userFacingError(reason, 'Could not complete this action. Please try again in a moment.', 'Confirm action'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={close} title={title} size="sm">
      <div className="space-y-4">
        <p className="text-sm leading-6 text-brand-muted">{t(description)}</p>
        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">{error}</p>}
        <div className="flex justify-end gap-3 border-t border-brand-line pt-4">
          <Button type="button" variant="secondary" onClick={close} disabled={busy}>{t('Cancel')}</Button>
          <Button type="button" variant={variant} onClick={confirm} disabled={busy}>
            {t(busy ? confirmingLabel : confirmLabel)}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

export type SlidingTab<T extends string> = { id: T; label: string; icon?: React.ReactNode }

export function SlidingTabs<T extends string>({
  tabs,
  activeTab,
  onChange,
  ariaLabel,
  idPrefix,
  children
}: {
  tabs: readonly SlidingTab<T>[]
  activeTab: T
  onChange: (tab: T) => void
  ariaLabel: string
  idPrefix: string
  children: React.ReactNode
}) {
  const { t } = useLocale()
  const [direction, setDirection] = useState<'left' | 'right'>('right')
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const activeTabIndex = tabs.findIndex(tab => tab.id === activeTab)

  function selectTab(tabId: T) {
    const nextIndex = tabs.findIndex(tab => tab.id === tabId)
    if (nextIndex < 0 || nextIndex === activeTabIndex) return
    setDirection(nextIndex > activeTabIndex ? 'right' : 'left')
    onChange(tabId)
  }

  function handleTabKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number
    switch (event.key) {
      case 'ArrowRight':
        nextIndex = (index + 1) % tabs.length
        break
      case 'ArrowLeft':
        nextIndex = (index + tabs.length - 1) % tabs.length
        break
      case 'Home':
        nextIndex = 0
        break
      case 'End':
        nextIndex = tabs.length - 1
        break
      default:
        return
    }
    event.preventDefault()
    selectTab(tabs[nextIndex].id)
    tabRefs.current[nextIndex]?.focus()
  }

  return (
    <div>
      <div role="tablist" aria-label={t(ariaLabel)} className="relative mb-5 flex border-b border-brand-line">
        {tabs.map((tab, index) => (
          <button
            key={tab.id}
            ref={element => { tabRefs.current[index] = element }}
            type="button"
            role="tab"
            id={`${idPrefix}-tab-${tab.id}`}
            aria-selected={activeTab === tab.id}
            aria-controls={`${idPrefix}-panel`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => selectTab(tab.id)}
            onKeyDown={event => handleTabKeyDown(event, index)}
            className={`flex flex-1 items-center justify-center gap-2 whitespace-normal break-words px-3 py-3 text-xs font-semibold leading-snug transition-colors sm:whitespace-nowrap sm:text-sm ${activeTab === tab.id ? 'text-brand-accent' : 'text-brand-muted hover:text-brand-text'}`}
          >
            {tab.icon}{t(tab.label)}
          </button>
        ))}
        <span
          aria-hidden="true"
          className="absolute bottom-0 left-0 h-0.5 bg-brand-accent transition-transform duration-300 ease-out motion-reduce:transition-none"
          style={{ width: `${100 / tabs.length}%`, transform: `translateX(${activeTabIndex * 100}%)` }}
        />
      </div>
      <div
        key={activeTab}
        id={`${idPrefix}-panel`}
        role="tabpanel"
        aria-labelledby={`${idPrefix}-tab-${activeTab}`}
        tabIndex={0}
        className={`tab-panel-enter tab-panel-${direction} focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-accent/40`}
      >
        {children}
      </div>
    </div>
  )
}

export function Drawer({ open, onClose, side = 'right', label, children }: { open: boolean; onClose: () => void; side?: 'left' | 'right'; label?: string; children: React.ReactNode }) {
  const { t } = useLocale()
  const drawerRef = useRef<HTMLDivElement | null>(null)
  useOverlayFocus(open, onClose, drawerRef)
  if (!open) return null
  return (
    <div className={`fixed inset-0 z-50 flex items-center ${side === 'left' ? 'justify-start' : 'justify-end'} p-4 bg-black/60 backdrop-blur-sm`} onClick={onClose}>
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label={t(label ?? 'Dialog')}
        className="bg-brand-panel border border-brand-line rounded-card p-6 shadow-xl w-full max-w-md h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
        <div className="mt-4 flex justify-end">
          <Button variant="secondary" size="sm" onClick={onClose}>
            {t('Close')}
          </Button>
        </div>
      </div>
    </div>
  )
}

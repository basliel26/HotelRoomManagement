import { PropsWithChildren, useRef, useState } from 'react'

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
  const base = 'inline-flex items-center justify-center rounded-button font-semibold transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-brand-accent/30 disabled:opacity-50 disabled:pointer-events-none'
  const sizes: Record<string, string> = { sm: 'px-2.5 py-1.5 text-[11px]', md: 'px-3 py-2 text-[13px]' }
  const variants: Record<string, string> = {
    primary: 'bg-brand-accent text-white shadow-sm hover:bg-brand-accent2',
    secondary: 'bg-brand-panel border border-brand-line text-brand-text shadow-sm hover:bg-brand-panel2',
    success: 'bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100',
    danger: 'bg-brand-dangerBg border border-red-100 text-brand-danger hover:bg-red-100'
  }
  return (
    <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} disabled={disabled} {...props}>
      {children}
    </button>
  )
}

export function Input({ className = '', ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`rounded-input border border-brand-line bg-brand-panel2 text-sm text-brand-text placeholder-brand-muted/70 focus:border-brand-accent focus:ring-1 focus:ring-brand-accent block w-full px-3 py-2 ${className}`}
      {...props}
    />
  )
}

export function Textarea({ className = '', ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={`rounded-input border border-brand-line bg-brand-panel2 text-sm text-brand-text placeholder-brand-muted/70 focus:border-brand-accent focus:ring-1 focus:ring-brand-accent block w-full px-3 py-2 ${className}`}
      {...props}
    />
  )
}

export function Select({ className = '', ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={`rounded-input border border-brand-line bg-brand-panel2 text-sm text-brand-text focus:border-brand-accent focus:ring-1 focus:ring-brand-accent block w-full px-3 py-2 ${className}`}
      {...props}
    />
  )
}

export function Badge({ children, variant = 'default', className = '' }: { children?: React.ReactNode; variant?: 'default' | 'success' | 'danger'; className?: string }) {
  const variants: Record<string, string> = {
    default: 'bg-slate-100 border border-slate-200 text-slate-700',
    success: 'bg-emerald-50 border border-emerald-200 text-emerald-700',
    danger: 'bg-red-50 border border-red-100 text-red-700'
  }
  return <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${variants[variant]} ${className}`}>{children}</span>
}

export function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="card min-h-28 flex flex-col justify-between">
      <p className="text-xs font-semibold uppercase tracking-wider text-brand-muted">{label}</p>
      <p className="mt-3 text-xl font-bold tracking-tight text-brand-text">{value}</p>
    </div>
  )
}

export function PageHeader({ title, description }: { title: string; description?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-xl font-bold tracking-tight text-brand-text sm:text-2xl">{title}</h1>
      {description && <p className="text-sm leading-6 text-brand-muted">{description}</p>}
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

export function Dialog({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-brand-panel border border-brand-line rounded-2xl p-6 shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        {children}
        <div className="mt-4 flex justify-end">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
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
  if (!open) return null
  const maxWidth = size === 'sm' ? 'max-w-md' : size === 'lg' ? 'max-w-3xl' : 'max-w-xl'
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`max-h-[92vh] w-full ${maxWidth} overflow-hidden rounded-2xl border border-brand-line bg-brand-panel shadow-2xl`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-brand-line px-6 py-5">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-brand-text">{title}</h2>
            {description && <p className="mt-1 text-sm text-brand-muted">{description}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-brand-line text-brand-muted hover:bg-brand-panel2 hover:text-brand-text">×</button>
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
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={close} title={title} size="sm">
      <div className="space-y-4">
        <p className="text-sm leading-6 text-brand-muted">{description}</p>
        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">{error}</p>}
        <div className="flex justify-end gap-3 border-t border-brand-line pt-4">
          <Button type="button" variant="secondary" onClick={close} disabled={busy}>Cancel</Button>
          <Button type="button" variant={variant} onClick={confirm} disabled={busy}>
            {busy ? confirmingLabel : confirmLabel}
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
    let nextIndex = index
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length
    else if (event.key === 'ArrowLeft') nextIndex = (index + tabs.length - 1) % tabs.length
    else if (event.key === 'Home') nextIndex = 0
    else if (event.key === 'End') nextIndex = tabs.length - 1
    else return
    event.preventDefault()
    selectTab(tabs[nextIndex].id)
    tabRefs.current[nextIndex]?.focus()
  }

  return (
    <div>
      <div role="tablist" aria-label={ariaLabel} className="relative mb-5 flex border-b border-brand-line">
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
            className={`flex flex-1 items-center justify-center gap-2 whitespace-nowrap px-3 py-3 text-xs font-semibold transition-colors sm:text-sm ${activeTab === tab.id ? 'text-brand-accent' : 'text-brand-muted hover:text-brand-text'}`}
          >
            {tab.icon}{tab.label}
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
        className={`tab-panel-enter tab-panel-${direction} outline-none`}
      >
        {children}
      </div>
    </div>
  )
}

export function Drawer({ open, onClose, side = 'right', children }: { open: boolean; onClose: () => void; side?: 'left' | 'right'; children: React.ReactNode }) {
  if (!open) return null
  const position = side === 'left' ? 'left-0' : 'right-0'
  return (
    <div className={`fixed inset-0 z-50 flex items-center ${side === 'left' ? 'justify-start' : 'justify-end'} p-4 bg-black/60 backdrop-blur-sm`} onClick={onClose}>
      <div className="bg-brand-panel border border-brand-line rounded-card p-6 shadow-xl w-full max-w-md h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        {children}
        <div className="mt-4 flex justify-end">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  )
}

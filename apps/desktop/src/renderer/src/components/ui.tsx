import { PropsWithChildren } from 'react'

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
  const base = 'inline-flex items-center justify-center rounded-button font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-brand-accent disabled:opacity-50 disabled:pointer-events-none'
  const sizes: Record<string, string> = { sm: 'px-2.5 py-1.5 text-xs', md: 'px-3 py-2 text-sm' }
  const variants: Record<string, string> = {
    primary: 'bg-brand-accent text-[#072016] hover:bg-brand-accent2',
    secondary: 'bg-brand-panel2 border border-brand-line text-brand-text hover:bg-brand-line',
    success: 'bg-[#163a2a] border border-[#1f6a3e] text-[#b9f0d5] hover:bg-[#1f6a3e]',
    danger: 'bg-transparent border border-brand-dangerBg text-brand-danger hover:bg-brand-dangerBg'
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
      className={`rounded-input border border-brand-line bg-brand-panel2 text-brand-text placeholder-brand-muted/70 focus:border-brand-accent focus:ring-1 focus:ring-brand-accent block w-full p-2.5 ${className}`}
      {...props}
    />
  )
}

export function Textarea({ className = '', ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={`rounded-input border border-brand-line bg-brand-panel2 text-brand-text placeholder-brand-muted/70 focus:border-brand-accent focus:ring-1 focus:ring-brand-accent block w-full p-2.5 ${className}`}
      {...props}
    />
  )
}

export function Select({ className = '', ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={`rounded-input border border-brand-line bg-brand-panel2 text-brand-text focus:border-brand-accent focus:ring-1 focus:ring-brand-accent block w-full p-2.5 ${className}`}
      {...props}
    />
  )
}

export function Badge({ children, variant = 'default', className = '' }: { children?: React.ReactNode; variant?: 'default' | 'success' | 'danger'; className?: string }) {
  const variants: Record<string, string> = {
    default: 'bg-brand-panel2 border border-brand-line text-brand-text',
    success: 'bg-[#163a2a] border border-[#1f6a3e] text-[#b9f0d5]',
    danger: 'bg-[#5a2a2a] border border-brand-dangerBg text-brand-danger'
  }
  return <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${variants[variant]} ${className}`}>{children}</span>
}

export function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="card">
      <p className="text-xs text-brand-muted">{label}</p>
      <p className="text-2xl font-bold text-brand-text">{value}</p>
    </div>
  )
}

export function PageHeader({ title, description }: { title: string; description?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-3xl font-bold text-brand-text">{title}</h1>
      {description && <p className="text-sm text-brand-muted">{description}</p>}
    </div>
  )
}

export function Container({ children, className = '' }: { children?: React.ReactNode; className?: string }) {
  return <div className={`max-w-7xl mx-auto px-4 ${className}`}>{children}</div>
}

export function Page({ children, className = '' }: { children?: React.ReactNode; className?: string }) {
  return <div className={`page space-y-6 px-4 sm:px-6 lg:px-8 ${className}`}>{children}</div>
}

export function Section({ children, className = '' }: { children?: React.ReactNode; className?: string }) {
  return <div className={`mb-6 ${className}`}>{children}</div>
}

export function Dialog({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-brand-panel border border-brand-line rounded-card p-6 shadow-xl max-w-md w-full" onClick={(e) => e.stopPropagation()}>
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

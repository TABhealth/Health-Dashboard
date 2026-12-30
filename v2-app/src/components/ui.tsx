import { useLayoutEffect, useRef, useId } from 'react'
import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  SelectHTMLAttributes,
  ReactNode,
} from 'react'
export function ModuleTabs({ label, children }: { label: string; children: ReactNode }) {
  const strip = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const nav = strip.current,
      active = nav?.querySelector<HTMLElement>('[aria-current=page]')
    if (!nav || !active) return
    const x = active.getBoundingClientRect().left - nav.getBoundingClientRect().left
    if (x < 0 || x + active.offsetWidth > nav.clientWidth)
      nav.scrollLeft += x - (nav.clientWidth - active.offsetWidth) / 2
  }, [children])
  return (
    <nav ref={strip} aria-label={label} className="module-tabs">
      {children}
    </nav>
  )
}
export function Button({
  className = '',
  variant = 'primary',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' }) {
  return (
    <button
      data-action={variant}
      className={`min-h-11 rounded-lg px-4 py-2.5 font-semibold disabled:opacity-50 ${variant === 'primary' ? 'bg-primary text-on-primary' : 'border border-line bg-surface text-ink'} ${className}`}
      {...props}
    />
  )
}
export function Card({ className = '', ...props }: HTMLAttributes<HTMLElement>) {
  return (
    <article
      data-panel=""
      className={`rounded-xl border border-line bg-card p-5 ${className}`}
      {...props}
    />
  )
}
export function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full border border-line px-2.5 py-1 text-xs font-semibold text-muted">
      {children}
    </span>
  )
}
export function PageHeader({ title, description }: { title: string; description?: string }) {
  return (
    <header>
      <h1 className="text-3xl font-semibold tracking-tight text-ink">{title}</h1>
      {description && <p className="mt-2 text-muted">{description}</p>}
    </header>
  )
}
export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <p data-empty="" className="text-sm leading-6 text-muted">
      {children}
    </p>
  )
}

export function IconButton({
  label,
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-line ${className}`}
      {...props}
    />
  )
}
export function StatValue({
  label,
  value,
  detail,
}: {
  label: ReactNode
  value: ReactNode
  detail?: ReactNode
}) {
  return (
    <div className="stat-value">
      <p>{label}</p>
      <p>{value}</p>
      {detail && <small>{detail}</small>}
    </div>
  )
}
export function MetricCard({
  title,
  value,
  detail,
}: {
  title: string
  value: ReactNode
  detail: string
}) {
  return (
    <Card>
      <p className="text-sm text-muted">{title}</p>
      <p className="mt-2 text-xl font-semibold">{value}</p>
      <p className="text-sm text-muted">{detail}</p>
    </Card>
  )
}
export function Input({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`w-full rounded-lg border border-line p-3 ${className}`} {...props} />
}
export function Select({ className = '', ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={`w-full rounded-lg border border-line p-3 ${className}`} {...props} />
}

export function Skeleton({ label = 'Wird geladen' }: { label?: string }) {
  return <div role="status" aria-label={label} className="h-5 w-full rounded bg-line" />
}
export function ProgressBar({
  value,
  max,
  label,
  hideLabel = false,
}: {
  value: number
  max: number
  label: string
  hideLabel?: boolean
}) {
  return (
    <label className="block text-sm text-muted">
      <span className={hideLabel ? 'sr-only' : undefined}>{label}</span>
      <progress className="mt-2 block h-2 w-full accent-primary" value={value} max={max} />
    </label>
  )
}
export function ErrorState({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-sm" style={{ color: 'var(--error)' }}>
      {children}
    </p>
  )
}
export function LoadingState({ children = 'Wird geladen …' }: { children?: ReactNode }) {
  return (
    <p role="status" className="text-sm text-muted">
      {children}
    </p>
  )
}
export function Tooltip({ children, text }: { children: ReactNode; text: string }) {
  return (
    <span title={text} className="underline decoration-dotted underline-offset-4">
      {children}
      <span className="sr-only">: {text}</span>
    </span>
  )
}
export function Tabs({
  items,
  value,
  onChange,
}: {
  items: { id: string; label: string; content?: ReactNode }[]
  value: string
  onChange: (id: string) => void
}) {
  const prefix = useId()
  const selected = Math.max(
    0,
    items.findIndex((item) => item.id === value),
  )
  return (
    <div>
      <div role="tablist" aria-label="Ansicht auswählen" className="flex flex-wrap gap-2">
        {items.map((item, index) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`${prefix}-tab-${index}`}
            aria-controls={`${prefix}-panel-${index}`}
            aria-selected={value === item.id}
            tabIndex={value === item.id ? 0 : -1}
            onClick={() => onChange(item.id)}
            onKeyDown={(event) => {
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
              event.preventDefault()
              const next =
                event.key === 'Home'
                  ? 0
                  : event.key === 'End'
                    ? items.length - 1
                    : (index + (event.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length
              onChange(items[next].id)
              document.getElementById(`${prefix}-tab-${next}`)?.focus()
            }}
            className={`min-h-11 rounded-lg px-4 text-sm ${value === item.id ? 'bg-primary text-on-primary' : 'bg-surface text-ink'}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      {items.map((item, index) => (
        <div
          key={item.id}
          role="tabpanel"
          id={`${prefix}-panel-${index}`}
          aria-labelledby={`${prefix}-tab-${index}`}
          hidden={index !== selected}
        >
          {item.content}
        </div>
      ))}
    </div>
  )
}

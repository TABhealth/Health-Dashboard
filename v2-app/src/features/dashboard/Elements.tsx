import { Suspense, type CSSProperties, type ReactNode } from 'react'
import { ArrowUpRight, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card, LoadingState } from '../../components/ui'

const fullWidth = (key: string) => key === 'metrics' || key === 'sync'
// Full-width sections keep their natural height even when moved between panels.
function tracks(order: string[], columns: number) {
  const rows: string[] = []
  let used = 0
  for (const key of order) {
    if (fullWidth(key)) {
      rows.push('auto')
      used = 0
    } else {
      if (!used) rows.push('1fr')
      used = (used + 1) % columns
    }
  }
  return rows.join(' ')
}
export function DashboardGrid({
  order,
  blocks,
}: {
  order: string[]
  blocks: Record<string, ReactNode>
}) {
  const keys = order.filter((key) => blocks[key])
  const style = { '--rows-two': tracks(keys, 2), '--rows-three': tracks(keys, 3) } as CSSProperties
  return (
    <div className="dash-grid" style={style}>
      {keys.map((key) => (
        <div key={key} className={fullWidth(key) ? 'dash-slot full' : 'dash-slot'}>
          <Suspense fallback={<LoadingState />}>{blocks[key]}</Suspense>
        </div>
      ))}
    </div>
  )
}
export function Panel({
  title,
  to,
  action,
  children,
}: {
  title: string
  to: string
  action?: string
  children: ReactNode
}) {
  return (
    <Card className="dash-panel">
      <h2 aria-label={title}>
        <Link to={to} aria-label={action}>
          {title}
          <ArrowUpRight size={17} aria-hidden />
        </Link>
      </h2>
      {children}
    </Card>
  )
}
export function Spark({ values }: { values: (number | null)[] }) {
  const data = values.filter((v): v is number => v != null && Number.isFinite(v))
  if (data.length < 3) return null
  const lo = Math.min(...data),
    hi = Math.max(...data)
  const points = values.map((v, i) =>
    v == null
      ? null
      : [3 + (i * 144) / (values.length - 1), lo === hi ? 17 : 30 - (26 * (v - lo)) / (hi - lo)],
  )
  return (
    <svg aria-hidden className="dash-spark" viewBox="0 0 150 34" preserveAspectRatio="none">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
        strokeLinecap="round"
        d={points.map((p, i) => (p ? (points[i - 1] ? 'L' : 'M') + p.join(' ') : '')).join(' ')}
      />
      {points.map(
        (p, i) =>
          p && (
            <circle
              key={i}
              cx={p[0]}
              cy={p[1]}
              r={i === values.length - 1 ? 2.6 : 1.55}
              fill="currentColor"
            />
          ),
      )}
    </svg>
  )
}
export function Metric({
  title,
  minimalOnPhone,
  icon: Icon,
  path,
  value,
  detail,
  values,
}: {
  title: string
  minimalOnPhone?: boolean
  icon: LucideIcon
  path: string
  value: string
  detail?: ReactNode
  values: (number | null)[]
}) {
  return (
    <article
      aria-label={title + ' im Hauptdashboard'}
      className={minimalOnPhone ? 'dash-metric dash-minimal' : 'dash-metric'}
    >
      <Link to={path}>
        <h3>
          <Icon size={17} aria-hidden />
          {title}
        </h3>
        <p className="dash-number">{value}</p>
        <Spark values={values} />
        {detail && <div className="dash-detail">{detail}</div>}
      </Link>
    </article>
  )
}
export function AmountRow({
  label,
  value,
  goal,
  unit,
  partial = false,
}: {
  label: string
  value: number | null
  goal?: number | null
  unit: string
  partial?: boolean
}) {
  const format = (n: number) =>
    n.toLocaleString('de-DE', { maximumFractionDigits: 1 }) + (unit ? ' ' + unit : '')
  return (
    <div className="dash-amount">
      <div>
        <span>{label}</span>
        <span>
          {value == null ? '—' : format(value)}
          {goal != null && <span className="text-muted"> / {format(goal)}</span>}
        </span>
      </div>
      {partial && <small>Unvollständig</small>}
      {goal != null && goal > 0 && value != null && (
        <progress aria-label={label} value={Math.min(goal, value)} max={goal} />
      )}
    </div>
  )
}

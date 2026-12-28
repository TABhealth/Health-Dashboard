import { Link } from 'react-router-dom'
import { dailyRows, nights, num } from '../apple-health/model'
import { ringRows } from '../apple-health/ringRows'
import type { useAppleReport } from '../apple-health/useAppleReport'
import { addDays } from '../body/analytics/prepare'
import { Panel, AmountRow } from './Elements'
type Props = { apple: ReturnType<typeof useAppleReport>; today: string }
export function ActivityPanel({ apple, today }: Props) {
  const report = apple?.report
  const rows = report ? ringRows(report, today, apple?.goals) : []
  const steps = report ? dailyRows(report, 'step_count') : []
  const sleep = report ? nights(report).filter((n) => n.minutes != null) : []
  return (
    <Panel title="Aktivität" to="/aktivitaet">
      {!report ? (
        <p role={apple?.error ? 'alert' : 'status'}>
          {apple?.error ? 'Aktivität nicht verfügbar.' : 'Wird geladen …'}
        </p>
      ) : (
        <>
          <div className="dash-rings">
            <svg viewBox="0 0 120 120" role="img" aria-label="Aktivitätsringe heute">
              {rows.map(({ id, ratio, color }, i) => (
                <g key={id} fill="none" strokeWidth="10" transform="rotate(-90 60 60)">
                  <circle
                    cx="60"
                    cy="60"
                    r={53 - i * 14}
                    stroke="var(--line)"
                    strokeDasharray={ratio == null ? '2 5' : undefined}
                  />
                  {ratio != null && ratio > 0 && (
                    <circle
                      cx="60"
                      cy="60"
                      r={53 - i * 14}
                      stroke={color}
                      pathLength="100"
                      strokeLinecap="round"
                      strokeDasharray={Math.min(100, ratio * 100) + ' 100'}
                    />
                  )}
                </g>
              ))}
            </svg>
            <dl>
              {rows.map(({ id, label, unit, color, value, goal }) => (
                <div key={id}>
                  <dt>
                    <i style={{ background: color }} />
                    {label}
                  </dt>
                  <dd>
                    {num(value, unit)}
                    {goal != null && <span className="text-muted"> / {num(goal, unit)}</span>}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <AmountRow
            label="Schritte"
            value={steps.find((d) => d.day === today)?.total ?? null}
            goal={apple.goals?.daily_steps}
            unit=""
          />
          <details>
            <summary>Letzte 7 Tage</summary>
            <p>
              {steps.length ? num(steps.reduce((v, r) => v + r.total, 0)) : '—'} Schritte ·{' '}
              {steps.length}/7 Tage
            </p>
            <Link to="/schlaf">
              Ø Schlaf{' '}
              {sleep.length
                ? num(
                    Math.round(sleep.reduce((v, r) => v + (r.minutes ?? 0), 0) / sleep.length),
                    'min',
                  )
                : '—'}{' '}
              · {sleep.length}/7 Nächte
            </Link>
          </details>
        </>
      )}
    </Panel>
  )
}
export function Endurance({ apple, today }: Props) {
  const start = addDays(
    today,
    -((new Date(today + 'T12:00Z').getUTCDay() - (apple?.weekStart ?? 1) + 7) % 7),
  )
  const rows = apple?.report
    ? dailyRows(apple.report, 'apple_exercise_time').filter((r) => r.day >= start)
    : []
  const goal = apple?.goals?.weekly_minutes
  return (
    <Link className="dash-line" to="/aktivitaet">
      <span>Ausdauer</span>
      <span>
        {apple?.error
          ? 'Nicht verfügbar'
          : !apple?.report
            ? '…'
            : rows.length
              ? num(
                  rows.reduce((n, r) => n + r.total, 0),
                  'min',
                )
              : '—'}
        {goal != null ? ' / ' + num(goal, 'min') : ''}
        <small className="block text-muted">Trainingsminuten</small>
      </span>
    </Link>
  )
}

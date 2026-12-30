import { useState } from 'react'
import { Temporal } from '@js-temporal/polyfill'
import { Card } from '../../components/ui'
import { stamp } from '../supplements/model'
import { minutes, totals, type Data } from './model'

export function Statistics({ data, today }: { data: Data; today: string }) {
  const day = Temporal.PlainDate.from(today)
  const rows = Array.from({ length: 6 }, (_, i) => {
    const start = day.subtract({ days: day.dayOfWeek - 1, weeks: 5 - i })
    const end = i === 5 ? today : start.add({ days: 6 }).toString()
    return {
      ...totals(data, start.toString(), end),
      label: stamp(start.toString()).slice(0, 6) + ' – ' + stamp(end).slice(0, 6),
    }
  })

  return (
    <section className="space-y-3">
      <h2>Letzte sechs Wochen</h2>
      <div className="motion-charts">
        {(['seconds', 'count', 'rate'] as const).map((metric) => (
          <WeekChart key={metric} metric={metric} rows={rows} />
        ))}
      </div>
    </section>
  )
}
type Week = ReturnType<typeof totals> & { label: string }
function WeekChart({ metric, rows }: { metric: 'seconds' | 'count' | 'rate'; rows: Week[] }) {
  const [active, show] = useState<number | null>(null)
  const title = {
    seconds: 'Trainingsdauer',
    count: 'Trainingseinheiten',
    rate: 'Routinen erfüllt',
  }[metric]
  const unit = { seconds: 'min', count: 'Einheiten', rate: '%' }[metric]
  const values = rows.map((r) => (metric === 'seconds' ? r.seconds / 60 : r[metric]))
  const peak = Math.max(0, ...values.flatMap((n) => (n == null ? [] : [n])))
  const step = peak > 20 ? 10 ** Math.floor(Math.log10(peak) - 1) * 5 : 1
  const max = metric === 'rate' ? 100 : Math.max(2, Math.ceil(peak / (step * 2)) * step * 2)
  return (
    <Card>
      <h3>{title}</h3>
      <div
        className="motion-plot"
        role="group"
        aria-label={title}
        onPointerLeave={(event) => {
          if (event.pointerType === 'mouse') show(null)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') show(null)
        }}
      >
        <div className="motion-axis" aria-hidden>
          <span className="motion-unit">{unit}</span>
          {[max, max / 2, 0].map((v) => (
            <span key={v}>{v.toLocaleString('de-DE')}</span>
          ))}
        </div>
        {rows.map((r, i) => {
          const n = values[i]
          const value =
            metric === 'seconds'
              ? minutes(r.seconds)
              : metric === 'rate'
                ? r.rate == null
                  ? 'Kein Plan'
                  : r.done + '/' + r.planned + ' · ' + r.rate + ' %'
                : r.count + (r.count === 1 ? ' Einheit' : ' Einheiten')
          return (
            <button
              key={r.label}
              aria-label={r.label + ' · ' + value}
              onFocus={() => show(i)}
              onBlur={() => show(null)}
              onPointerEnter={(event) => {
                if (event.pointerType === 'mouse') show(i)
              }}
              onClick={() => show(i)}
            >
              {n !== null && <i style={{ height: (100 * n) / max + '%' }} />}
              <span style={{ bottom: (100 * (n ?? 0)) / max + '%' }}>
                {n == null ? '—' : n.toLocaleString('de-DE', { maximumFractionDigits: 2 })}
              </span>
              <time>{r.label.slice(0, 6)}</time>
              {active === i && (
                <span role="tooltip">
                  <span>{r.label}</span>
                  <b>{value}</b>
                </span>
              )}
            </button>
          )
        })}
      </div>
      {metric === 'rate' && values.includes(null) && <small>— kein Plan</small>}
    </Card>
  )
}

import { useEffect, useRef, useState, useId, type PointerEvent } from 'react'
import { Card, Select } from '../../components/ui'
import { activityLabels, dailyRows, displayDate, type Report } from './model'
import { duration } from '../../lib/duration'
import {
  dateTicks,
  activityNumber,
  activityTicks,
  activitySeries,
  activityUnit,
} from './activitySeries'
import { addDays } from '../body/analytics/prepare'

export function ActivityChart({
  report,
  metric,
  choose,
  end,
  days,
  change,
}: {
  report: Report
  metric: string
  choose?: (key: string) => void
  end: string
  days: number
  change: (days: number) => void
}) {
  const title = activityLabels[metric as keyof typeof activityLabels]
  const unit = activityUnit(metric, dailyRows(report, metric)[0]?.unit)
  const points = activitySeries(report, metric, addDays(end, 1 - days), end)
  return (
    <Card className="end-chart">
      <header>
        <h2>{title} im Verlauf</h2>
        <div className="end-controls">
          {choose && (
            <Select aria-label="Messwert" value={metric} onChange={(e) => choose(e.target.value)}>
              {Object.entries(activityLabels)
                .filter(([key]) => key !== 'vo2_max')
                .map(([key, text]) => (
                  <option key={key} value={key}>
                    {text}
                  </option>
                ))}
            </Select>
          )}
          <Select
            aria-label={choose ? 'Zeitraum Aktivität' : 'Zeitraum VO₂max'}
            value={days}
            onChange={(e) => change(Number(e.target.value))}
          >
            {[7, 30, 90, 365].map((n) => (
              <option key={n} value={n}>
                {n} Tage
              </option>
            ))}
          </Select>
        </div>
      </header>
      <Plot key={metric + days + end} points={points} metric={metric} unit={unit} title={title} />
    </Card>
  )
}
export function Plot({
  band,
  points,
  metric,
  title,
  unit,
}: {
  band?: number[] | null
  points: { day: string; value: number | null; goal?: number | null }[]
  metric: string
  title: string
  unit: string
}) {
  const ref = useRef<HTMLElement>(null),
    id = useId()
  const [width, resize] = useState(420),
    [active, select] = useState<number | null>(null)
  useEffect(() => {
    const el = ref.current!
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) resize(entry.contentRect.width)
    })
    observer.observe(el)
    function outside(e: Event) {
      if (!el.contains(e.target as Node)) select(null)
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') select(null)
    }
    document.addEventListener('keydown', escape)
    document.addEventListener('pointerdown', outside)
    return () => {
      observer.disconnect()
      document.removeEventListener('keydown', escape)
      document.removeEventListener('pointerdown', outside)
    }
  }, [])
  const real = points.flatMap(({ value }, i) => (value == null ? [] : [{ value, i }]))
  const goals = points.flatMap(({ goal }, i) => (goal == null ? [] : [{ goal, i }]))
  const ticks = activityTicks(metric, [...real.map((p) => p.value), ...goals.map((p) => p.goal)])
  const fmt = (n: number) => (metric === 'sleep' ? duration(n) : activityNumber(metric, n))
  const left = Math.max(36, ...ticks.map((n) => fmt(n).length * 8 + 12)),
    right = width - 10
  const x = (i: number) => left + (i * (right - left)) / (points.length - 1)
  const y = (n: number) => 193 - ((n - ticks[0]) / (ticks[ticks.length - 1] - ticks[0])) * 156
  const dates = dateTicks(points.length, right - left)
  function pick(e: PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - rect.left) * width) / rect.width
    const i = Math.round(((px - left) * (points.length - 1)) / (right - left))
    select(Math.min(points.length - 1, Math.max(0, i)))
  }
  const selected = active == null ? null : points[active]
  let boundary = right + 1
  const annotations = []
  for (const { i, value } of real.slice().reverse()) {
    const half = fmt(value).length * 4 + 6
    const cx = Math.max(left + half, Math.min(right - half, x(i)))
    if (cx + half > boundary) continue
    boundary = cx - half
    annotations.push(
      <text key={i} x={cx} y={y(value) - 10} textAnchor="middle" className="end-label">
        {fmt(value)}
      </text>,
    )
  }
  return (
    <figure className="end-plot" ref={ref}>
      {!real.length ? (
        <p>Keine Messwerte im Zeitraum.</p>
      ) : (
        <svg
          role="img"
          aria-label={title + ' in ' + unit + '. Pfeiltasten für Tageswerte.'}
          aria-describedby={id}
          viewBox={'0 0 ' + width + ' 226'}
          tabIndex={0}
          onPointerMove={pick}
          onPointerDown={(e) => {
            e.currentTarget.focus({ preventScroll: true })
            pick(e)
          }}
          onPointerCancel={() => select(null)}
          onPointerLeave={(e) => {
            if (e.pointerType !== 'touch') select(null)
          }}
          onBlur={() => select(null)}
          onKeyDown={(e) => {
            if (!['Home', 'End', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return
            e.preventDefault()
            select(
              e.key === 'Home'
                ? 0
                : e.key === 'End'
                  ? points.length - 1
                  : e.key === 'ArrowRight'
                    ? Math.min(points.length - 1, (active ?? -1) + 1)
                    : Math.max(0, (active ?? points.length) - 1),
            )
          }}
        >
          <text x="0" y="12">
            {unit}
          </text>
          {band && (
            <rect
              data-band=""
              x={left}
              y={y(band[1]) - 1}
              width={right - left}
              height={Math.max(2, y(band[0]) - y(band[1]) + 2)}
              fill="var(--primary)"
              opacity=".12"
            />
          )}
          {ticks.map((n) => (
            <g key={n}>
              <text x={left - 9} y={y(n) + 4} textAnchor="end">
                {fmt(n)}
              </text>
              <line x1={left} x2={right} y1={y(n)} y2={y(n)} stroke="var(--dash-rule)" />
            </g>
          ))}
          {dates.map((i, j) => {
            return (
              <text
                key={i}
                data-day={points[i].day}
                x={x(i)}
                y="218"
                textAnchor={j === 0 ? 'start' : j === dates.length - 1 ? 'end' : 'middle'}
              >
                {displayDate(points[i].day).slice(0, 6)}
              </text>
            )
          })}
          {goals.length > 0 && (
            <path
              data-target=""
              d={goals
                .map(({ goal, i }) => {
                  const half = (right - left) / (points.length - 1) / 2
                  return (
                    (i && points[i - 1].goal != null ? 'L' : 'M') +
                    Math.max(left, x(i) - half) +
                    ' ' +
                    y(goal) +
                    'H' +
                    Math.min(right, x(i) + half)
                  )
                })
                .join(' ')}
              stroke="var(--muted)"
              strokeDasharray="5 3"
              strokeWidth="1.5"
              fill="none"
            />
          )}
          {active !== null && (
            <line
              x1={x(active)}
              x2={x(active)}
              y1="24"
              y2="193"
              stroke="var(--muted)"
              strokeDasharray="3 4"
            />
          )}
          <path
            d={real
              .map(
                ({ i, value }) =>
                  (i && points[i - 1].value != null ? 'L' : 'M') + x(i) + ' ' + y(value),
              )
              .join(' ')}
            fill="none"
            stroke="var(--primary)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {real.map(({ i, value }) => (
            <circle
              key={i}
              cx={x(i)}
              cy={y(value)}
              r={active === i ? 5 : points.length > 90 ? 1.6 : 3.4}
              fill="var(--primary)"
            />
          ))}
          {annotations}
        </svg>
      )}
      <div
        id={id}
        className={selected ? 'end-tip' : 'sr-only'}
        role={selected ? 'tooltip' : undefined}
        aria-live="polite"
        style={
          active === null
            ? undefined
            : { left: 'clamp(0px, ' + x(active) + 'px - var(--tip) / 2, 100% - var(--tip))' }
        }
      >
        {selected && (
          <>
            {displayDate(selected.day)} ·{' '}
            {selected.value == null
              ? '—'
              : fmt(selected.value) + (metric === 'sleep' ? '' : ' ' + unit)}
            {selected.goal != null && <div>Ziel · {duration(selected.goal)}</div>}
          </>
        )}
      </div>
    </figure>
  )
}

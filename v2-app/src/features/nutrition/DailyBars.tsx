import { useEffect, useId, useRef, useState } from 'react'
import { displayDay } from '../body/analytics/prepare'
import { axis, format, goalState, goalType, labels, unit, type Metric } from './presentation'

type Day = { day: string; value: number | null; complete: boolean; goal?: number | null }
export function DailyBars({ days, metric }: { days: Day[]; metric: Metric }) {
  const ref = useRef<HTMLElement>(null)
  const [width, setWidth] = useState(640)
  const [selection, select] = useState<number | null>(null)
  const id = useId()
  useEffect(() => {
    const figure = ref.current!
    const resize = new ResizeObserver(([entry]) => setWidth(Math.max(240, entry.contentRect.width)))
    resize.observe(figure)
    const dismiss = (e: PointerEvent) => {
      if (!figure.contains(e.target as Node)) select(null)
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') select(null)
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      resize.disconnect()
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [])
  const max = Math.max(
    ...days.map((d) => Math.max(d.goal ?? 0, d.complete ? (d.value ?? 0) : 0)),
    1,
  )
  const ticks = axis(max)
  const tickLabel = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 4 })
  const left = Math.max(42, 12 + Math.max(...ticks.map((t) => tickLabel(t).length)) * 7.5)
  const bottom = width < 500 ? 222 : 252
  const step = (width - left - 8) / days.length
  const barWidth = Math.min(56, step * 0.68)
  const x = (i: number) => left + step * (i + 0.5)
  const y = (value: number) => bottom - (value / ticks[ticks.length - 1]) * (bottom - 28)
  const every = Math.max(1, Math.ceil(52 / step))
  const selected = selection == null ? null : days[selection]
  function pick(e: React.PointerEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect()
    const i = Math.floor((((e.clientX - box.left) * width) / box.width - left) / step)
    select(i >= 0 && i < days.length ? i : null)
  }
  return (
    <figure className="daily-bars" ref={ref}>
      <svg
        viewBox={'0 0 ' + width + ' ' + (bottom + 32)}
        style={{ height: bottom + 32 }}
        role="img"
        aria-label={labels[metric] + ' pro Tag in ' + unit(metric) + '. Pfeiltasten für Details.'}
        aria-describedby={id}
        tabIndex={0}
        onPointerMove={pick}
        onPointerDown={(e) => {
          e.currentTarget.focus({ preventScroll: true })
          pick(e)
        }}
        onPointerLeave={(e) => {
          if (e.pointerType !== 'touch') select(null)
        }}
        onPointerCancel={() => select(null)}
        onBlur={() => select(null)}
        onKeyDown={(e) => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
          e.preventDefault()
          if (e.key === 'Home') select(0)
          else if (e.key === 'End') select(days.length - 1)
          else
            select(
              e.key === 'ArrowRight'
                ? Math.min(days.length - 1, (selection ?? -1) + 1)
                : Math.max(0, (selection ?? days.length) - 1),
            )
        }}
      >
        <text x={left - 8} y={14} textAnchor="end">
          {unit(metric)}
        </text>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={left} x2={width - 8} y1={y(t)} y2={y(t)} stroke="var(--dash-rule)" />
            <text x={left - 8} y={y(t) + 4} textAnchor="end">
              {tickLabel(t)}
            </text>
          </g>
        ))}
        {days.map(({ value, complete, day }, i) => (
          <g key={day}>
            {selection === i && (
              <rect
                x={x(i) - step / 2}
                y={22}
                width={step}
                height={bottom - 22}
                fill="var(--dash-soft)"
              />
            )}
            {complete && value !== null && (
              <>
                {value === 0 ? (
                  <circle data-value={value} cx={x(i)} cy={bottom} r={3} fill="var(--primary)" />
                ) : (
                  <rect
                    data-value={value}
                    x={x(i) - barWidth / 2}
                    y={y(value)}
                    width={barWidth}
                    height={bottom - y(value)}
                    rx={Math.min(5, barWidth / 4)}
                    fill={
                      goalState(metric, value, days[i].goal) === 'Überschritten'
                        ? 'var(--warning)'
                        : 'var(--primary)'
                    }
                  />
                )}
                {step > format(value).length * 8 + 9 &&
                  (days[i].goal == null || Math.abs(y(days[i].goal!) - (y(value) - 12)) > 8) && (
                    <text x={x(i)} y={y(value) - 8} textAnchor="middle">
                      {format(value)}
                    </text>
                  )}
              </>
            )}
            {i % every === 0 && (
              <text x={x(i)} y={bottom + 22} textAnchor="middle">
                {step < 44 ? Number(day.slice(-2)) : displayDay(day).slice(0, 6)}
              </text>
            )}
          </g>
        ))}
        {days.map((d, i) =>
          d.goal == null ? null : (
            <line
              key={d.day}
              data-goal={d.goal}
              x1={left + step * i}
              x2={left + step * (i + 1)}
              y1={y(d.goal)}
              y2={y(d.goal)}
              stroke="var(--ink)"
              strokeOpacity={0.72}
              strokeDasharray="4 3"
              strokeWidth={1.5}
            />
          ),
        )}
      </svg>
      {days.some((d) => d.goal != null) && <figcaption>Tagesziel</figcaption>}
      <div
        id={id}
        aria-live="polite"
        role={selected ? 'tooltip' : undefined}
        className={selected ? 'food-tip' : 'sr-only'}
        style={
          selected && selection !== null
            ? { left: 'clamp(0px, ' + x(selection) + 'px - var(--tip) / 2, 100% - var(--tip))' }
            : undefined
        }
      >
        {selected && (
          <>
            {displayDay(selected.day)} · {labels[metric]}
            <br />
            {selected.value === null
              ? '—'
              : format(selected.value) +
                ' ' +
                unit(metric) +
                (selected.complete ? '' : ' · unvollständig')}
            {selected.goal != null && (
              <div>
                {goalType(metric)} {format(selected.goal)} {unit(metric)}
              </div>
            )}
          </>
        )}
      </div>
    </figure>
  )
}

import { Card, StatValue } from '../../components/ui'
import { useState, useEffect } from 'react'
import type { Tables } from '../../lib/database.types'
import { exerciseStats } from './analysis'
import { catalog as presets } from './catalog'
type Point = { label: string; value: number | null }
const weight = (value: number) =>
  value.toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' kg'
function Plot({ points, line = false }: { points: Point[]; line?: boolean }) {
  const [active, select] = useState<number | null>(null)
  useEffect(() => {
    if (active === null) return
    const dismiss = (e: KeyboardEvent) => {
      if (e.key === 'Escape') select(null)
    }
    document.addEventListener('keydown', dismiss)
    return () => document.removeEventListener('keydown', dismiss)
  }, [active])
  if (!points.some((p) => p.value !== null))
    return <p className="py-12 text-center text-muted">Keine auswertbaren Daten</p>
  const max = points.reduce((m, p) => Math.max(m, p.value ?? 0), 1)
  const low = line ? Math.min(...points.flatMap((p) => (p.value === null ? [] : [p.value]))) : 0
  const range = Math.max(max - low, max * 0.04, 0.5)
  const power = 10 ** Math.floor(Math.log10(range / 4))
  const tick = power * ([1, 2, 2.5, 5, 10].find((v) => v * power >= range / 4) ?? 10)
  const base = Math.max(0, Math.floor((low - (line ? tick / 2 : 0)) / tick) * tick)
  const count = Math.max(2, Math.ceil((max - base) / tick))
  const ticks = Array.from({ length: count + 1 }, (_, i) => base + i * tick)
  const step = points.reduce(
    (w, p) => (p.value === null ? w : Math.max(w, weight(p.value).length * 9 + 20)),
    96,
  )
  const x = (i: number) => ((i + 0.5) * 100) / points.length + '%'
  const y = (n: number) => 184 - (148 * (n - base)) / (count * tick)
  const title = line ? 'Kraftverlauf' : 'Trainingsvolumen'
  return (
    <div
      className="flex min-w-0 relative"

      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) select(null)
      }}
      tabIndex={0}
      role="region"
      aria-label={title + ' im Verlauf'}
    >
      <svg width="54" height="222" className="shrink-0" aria-hidden="true">
        <text x="46" y="13" className="fill-muted" textAnchor="end" fontSize="11">
          kg
        </text>
        {ticks.map((n) => (
          <text key={n} x="46" y={y(n) + 4} textAnchor="end" className="fill-muted" fontSize="11">
            {n.toLocaleString('de-DE')}
          </text>
        ))}
      </svg>
      <div
        className="min-w-0 flex-1 overflow-x-auto"
        onPointerLeave={(e) => {
          if (e.pointerType !== 'touch') select(null)
        }}
      >
        <svg
          role="img"
          aria-label={title}
          className="w-full text-primary"
          height="222"
          style={{ minWidth: step * points.length }}
        >
          {ticks.map((i) => (
            <line
              key={i}
              x1="0"
              x2="100%"
              y1={y(i)}
              y2={y(i)}
              stroke="currentColor"
              opacity=".14"
            />
          ))}
          {line &&
            points.map((p, i) => {
              const previous = points[i - 1]?.value
              return p.value === null || previous == null ? null : (
                <line
                  key={i}
                  x1={x(i - 1)}
                  x2={x(i)}
                  y1={y(previous)}
                  y2={y(p.value)}
                  stroke="currentColor"
                  strokeWidth="2.5"
                />
              )
            })}
          {points.map((p, i) => (
            <g
              key={i}
              tabIndex={0}
              role="img"
              aria-label={p.label + ' · ' + (p.value === null ? 'Keine Daten' : weight(p.value))}
              onFocus={() => select(i)}
              onPointerEnter={() => select(i)}
              onPointerDown={(e) => {
                e.currentTarget.focus({ preventScroll: true })
                select(i)
              }}
            >
              {p.value !== null &&
                (line ? (
                  <circle cx={x(i)} cy={y(p.value)} r="5" fill="currentColor" />
                ) : (
                  <rect
                    x={x(i)}
                    transform="translate(-14 0)"
                    width="28"
                    y={y(p.value)}
                    height={184 - y(p.value)}
                    rx="5"
                    fill="currentColor"
                  />
                ))}
              <text
                x={x(i)}
                y={p.value === null ? 150 : y(p.value) - 12}
                textAnchor="middle"
                className="fill-ink stroke-surface font-semibold tabular-nums"
                strokeWidth="4"
                paintOrder="stroke"
                fontSize="13"
              >
                {p.value === null ? '–' : weight(p.value)}
              </text>
              <text x={x(i)} y="210" textAnchor="middle" className="fill-muted" fontSize="12">
                {p.label}
              </text>
              <rect
                x={x(i)}
                transform={'translate(' + -step / 2 + ' 0)'}
                width={step}
                height="220"
                fill="transparent"
              />
            </g>
          ))}
        </svg>
      </div>
      {active !== null && points[active] && (
        <div
          className="lift-tip"
          role="tooltip"
          style={{ left: '50%', transform: 'translateX(-50%)' }}
        >
          {points[active].label} ·{' '}
          {points[active].value === null ? 'Keine Daten' : weight(points[active].value!)}
        </div>
      )}
    </div>
  )
}
export function AnalyticsVisuals({
  sessions,
  rows,
  catalog,
}: {
  sessions: Tables<'strength_sessions'>[]
  rows: Tables<'strength_sets'>[]
  catalog: Tables<'strength_exercises'>[]
}) {
  const [chosen, choose] = useState('')
  const names = [...new Set(rows.map((r) => r.exercise))]
  const name = names.includes(chosen) ? chosen : names[0]
  const types = [...catalog, ...presets]
  const completed = rows.filter((r) => r.done && r.kind !== 'warmup')
  const volume = (items: typeof rows) => {
    if (!items.length) return null
    const valid = items.filter(
      (r) =>
        types.find((e) => e.name === r.exercise)?.modality === 'external' &&
        r.kg !== null &&
        r.reps !== null,
    )
    return valid.length === items.length ? valid.reduce((sum, r) => sum + r.kg! * r.reps!, 0) : null
  }
  const groups = new Map<string, number>()
  for (const r of completed) {
    const e = types.find((e) => e.name === r.exercise)
    const group = e?.primary_muscle || 'Nicht zugeordnet'
    groups.set(group, (groups.get(group) ?? 0) + 1)
  }
  const values = sessions.map((s) => ({
    label: new Date(s.started_at).toLocaleDateString('de-DE', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
      timeZone: s.timezone,
    }),
    value: volume(completed.filter((r) => r.session_id === s.id)),
  }))
  const [metric, setMetric] = useState<'record' | 'estimate'>('record')
  const series = sessions.map((s, i) => ({
    label: values[i].label,
    value: exerciseStats(
      rows.filter((r) => r.session_id === s.id && r.exercise === name),
      types.find((e) => e.name === name)?.modality === 'external',
    )[metric],
  }))
  const card = 'min-w-0 space-y-4'
  const total = volume(completed)
  return (
    <div className="space-y-5">
      <div className="stat-strip strength-strip">
        {[
          ['Einheiten', sessions.length],
          [
            'Dauer',
            !sessions.length
              ? '—'
              : Math.round(sessions.reduce((a, s) => a + s.elapsed_seconds, 0) / 60) + ' min',
          ],
          ['Volumen', total === null ? '–' : weight(total)],
          ['Arbeitssätze', sessions.length ? completed.length : '—'],
        ].map(([label, v]) => (
          <Card key={label} className="stat-tile">
            <StatValue label={label} value={v} />
          </Card>
        ))}
      </div>
      <div className="lift-charts">
        <Card className={card}>
          <h3>Trainingsvolumen · kg</h3>
          <Plot points={values} />
        </Card>
        <Card className={card}>
          <div className="lift-chart-head">
            <h3 className="text-xl font-semibold">Kraftentwicklung</h3>
            <div className="lift-chart-selects">
              <select
                aria-label="Kraftkennzahl"
                className="max-w-full rounded-lg border bg-transparent p-2"
                value={metric}
                onChange={(e) => setMetric(e.target.value === 'record' ? 'record' : 'estimate')}
              >
                <option value="record">Bestlast</option>
                <option value="estimate">Geschätztes 1RM</option>
              </select>
              <select
                aria-label="Übung für Kraftverlauf"
                value={name ?? ''}
                onChange={(e) => choose(e.target.value)}
                className="max-w-full rounded-lg border bg-transparent p-2"
              >
                {names.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </div>
          </div>
          <Plot key={name + metric} points={series} line />
        </Card>
        <Card className={card}>
          <h3>Primäre Muskelgruppen · Arbeitssätze</h3>
          {!groups.size && <p>—</p>}
          {[...groups]
            .sort((a, b) => b[1] - a[1])
            .map(([m, n]) => (
              <div key={m}>
                <div className="flex justify-between text-sm">
                  <span>{m}</span>
                  <span>
                    {n} {n === 1 ? 'Satz' : 'Sätze'}
                  </span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-current/5">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: (100 * n) / Math.max(1, completed.length) + '%' }}
                  />
                </div>
              </div>
            ))}
        </Card>
        <Card className={card}>
          <h3>Persönliche Rekorde · Bestlast</h3>
          {!names.length && <p>—</p>}
          {names.map((n) => {
            const x = exerciseStats(
              rows.filter((r) => r.exercise === n),
              types.find((e) => e.name === n)?.modality === 'external',
            )
            return (
              <div className="flex justify-between border-b border-line py-2" key={n}>
                <span>{n}</span>
                <strong>{x.record == null ? '—' : weight(x.record)}</strong>
              </div>
            )
          })}
        </Card>
      </div>
    </div>
  )
}

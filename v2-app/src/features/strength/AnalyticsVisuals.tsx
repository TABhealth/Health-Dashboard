import { Card } from '../../components/ui'
import { useState } from 'react'
import type { Tables } from '../../lib/database.types'
import { exerciseStats } from './analysis'
import { catalog as presets } from './catalog'
type Point = { label: string; value: number | null }
const weight = (value: number) =>
  value.toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' kg'
function Plot({ points, line = false }: { points: Point[]; line?: boolean }) {
  if (!points.some((p) => p.value !== null))
    return <p className="py-12 text-center text-muted">Keine auswertbaren Daten</p>
  const max = points.reduce((m, p) => Math.max(m, p.value ?? 0), 1)
  const step = points.reduce(
    (w, p) => (p.value === null ? w : Math.max(w, weight(p.value).length * 9 + 20)),
    96,
  )
  const x = (i: number) => ((i + 0.5) * 100) / points.length + '%'
  const y = (n: number) => 164 - (132 * n) / max
  const title = line ? 'Kraftverlauf' : 'Trainingsvolumen'
  return (
    <div
      className="min-w-0 overflow-x-auto"
      tabIndex={0}
      role="region"
      aria-label={title + ' im Verlauf'}
    >
      <svg
        role="img"
        aria-label={title}
        className="w-full text-primary"
        height="202"
        style={{ minWidth: step * points.length }}
      >
        {[0, 1, 2, 3].map((i) => (
          <line
            key={i}
            x1="0"
            x2="100%"
            y1={32 + i * 44}
            y2={32 + i * 44}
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
          <g key={i}>
            <title>
              {p.label}: {p.value === null ? 'Keine Daten' : weight(p.value)}
            </title>
            {p.value !== null &&
              (line ? (
                <circle cx={x(i)} cy={y(p.value)} r="5" fill="currentColor" />
              ) : (
                <rect
                  x={x(i)}
                  transform="translate(-14 0)"
                  width="28"
                  y={y(p.value)}
                  height={164 - y(p.value)}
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
            <text x={x(i)} y="189" textAnchor="middle" className="fill-muted" fontSize="12">
              {p.label}
            </text>
          </g>
        ))}
      </svg>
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
  const types = [...presets, ...catalog]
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
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ['Einheiten', sessions.length],
          ['Dauer', Math.round(sessions.reduce((a, s) => a + s.elapsed_seconds, 0) / 60) + ' min'],
          ['Volumen', total === null ? '–' : weight(total)],
          ['Arbeitssätze', completed.length],
        ].map(([label, v]) => (
          <div key={label} className={card}>
            <p className="text-sm text-muted">{label}</p>
            <p className="text-xl sm:text-2xl break-words font-semibold tabular-nums">{v}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className={card}>
          <h3>Trainingsvolumen · kg</h3>
          <Plot points={values} />
        </Card>
        <Card className={card}>
          <div className="flex flex-wrap justify-between gap-2">
            <h3 className="text-xl font-semibold">Kraftentwicklung</h3>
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
          <Plot points={series} line />
        </Card>
        <Card className={card}>
          <h3>Primäre Muskelgruppen · Arbeitssätze</h3>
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
          {names.map((n) => {
            const x = exerciseStats(
              rows.filter((r) => r.exercise === n),
              types.find((e) => e.name === n)?.modality === 'external',
            )
            return (
              <div className="flex justify-between border-b border-line py-2" key={n}>
                <span>{n}</span>
                <strong>{x.record ?? '–'} kg</strong>
              </div>
            )
          })}
        </Card>
      </div>
    </div>
  )
}

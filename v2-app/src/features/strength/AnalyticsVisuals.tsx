import { Card } from '../../components/ui'
import { useState } from 'react'
import type { Tables } from '../../lib/database.types'
import { exerciseStats } from './analysis'
import { catalog as presets } from './catalog'
type Point = { label: string; value: number | null }
function Plot({ points, line = false }: { points: Point[]; line?: boolean }) {
  const max = Math.max(1, ...points.flatMap((p) => (p.value === null ? [] : [p.value])))
  return !points.some((p) => p.value !== null) ? (
    <p className="py-12 text-center text-muted">Keine auswertbaren Daten</p>
  ) : (
    <svg
      viewBox="0 0 640 200"
      role="img"
      aria-label={line ? 'Kraftverlauf' : 'Trainingsvolumen'}
      className="w-full text-primary"
    >
      {[0, 1, 2, 3].map((i) => (
        <line
          key={i}
          x1="25"
          x2="630"
          y1={25 + i * 45}
          y2={25 + i * 45}
          stroke="currentColor"
          opacity=".1"
        />
      ))}
      {points.map((p, i) => {
        const x = 35 + (i * 580) / Math.max(1, points.length - 1),
          y = 160 - ((p.value ?? 0) / max) * 130
        const old = points[i - 1]
        return p.value === null ? null : (
          <g key={i}>
            <title>
              {p.label}: {p.value.toLocaleString('de-DE', { maximumFractionDigits: 1 })} kg
            </title>
            {line ? (
              <>
                {old?.value != null && (
                  <line
                    x1={35 + ((i - 1) * 580) / Math.max(1, points.length - 1)}
                    y1={160 - (old.value / max) * 130}
                    x2={x}
                    y2={y}
                    stroke="currentColor"
                    strokeWidth="3"
                  />
                )}
                <circle cx={x} cy={y} r="5" fill="currentColor" />
              </>
            ) : (
              <rect
                x={x - 8}
                y={y}
                width={Math.min(18, 500 / points.length)}
                height={160 - y}
                rx="3"
                fill="currentColor"
              />
            )}
            {(i === 0 || i === points.length - 1) && (
              <text
                x={x}
                y="190"
                fontSize="11"
                fill="currentColor"
                textAnchor={i === 0 ? 'start' : 'end'}
              >
                {p.label}
              </text>
            )}
          </g>
        )
      })}
    </svg>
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
    label: new Date(s.started_at).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }),
    value: volume(completed.filter((r) => r.session_id === s.id)),
  }))
  const series = sessions.map((s, i) => ({
    label: values[i].label,
    value: exerciseStats(
      rows.filter((r) => r.session_id === s.id && r.exercise === name),
      types.find((e) => e.name === name)?.modality === 'external',
    ).estimate,
  }))
  const card = 'space-y-4'
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ['Einheiten', sessions.length],
          ['Dauer', Math.round(sessions.reduce((a, s) => a + s.elapsed_seconds, 0) / 60) + ' min'],
          ['Volumen', volume(completed)?.toLocaleString('de-DE') ?? '–'],
          ['Arbeitssätze', completed.length],
        ].map(([label, v]) => (
          <div key={label} className={card}>
            <p className="text-sm text-muted">{label}</p>
            <p className="text-2xl font-semibold tabular-nums">{v}</p>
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
            <h3 className="text-xl font-semibold">Kraftentwicklung · 1RM kg</h3>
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
                  <span>{n}</span>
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

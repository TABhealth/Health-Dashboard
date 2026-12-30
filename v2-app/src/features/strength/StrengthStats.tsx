import { Link } from 'react-router-dom'
import { GoalHistory } from '../goals/GoalHistory'
import { useGoalHistory } from '../goals/history'
import { AnalyticsVisuals } from './AnalyticsVisuals'
import { createBodyService } from '../body/service'
import { representativeMeasurements, dayInZone } from '../body/analytics/prepare'
import { itemsOf, valuesOf } from '../nutrition/snapshot'
import { summarize, type Amounts } from '../nutrition/model'
import { exerciseStats, strengthTrend } from './analysis'
import { useContext } from 'react'
import { AuthContext } from '../auth/AuthContext'
import { useEffect, useState } from 'react'
import { Temporal } from '@js-temporal/polyfill'
import { useAuth } from '../auth/AuthContext'
import type { Tables } from '../../lib/database.types'
import { Sheet } from './TrainingParts'
import { catalog as presets } from './catalog'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button, Card } from '../../components/ui'

type SetRow = Tables<'strength_sets'>
export function StrengthStats({
  calendar,
  compact = false,
  refresh = 0,
}: {
  calendar?: { today: string; weekStart: number }
  compact?: boolean
  refresh?: number
}) {
  const session = useContext(AuthContext)?.session
  return (
    session && (
      <Report
        key={session.user.id}
        owner={session.user.id}
        compact={compact}
        calendar={calendar}
        refresh={refresh}
      />
    )
  )
}
function Report({
  owner,
  compact,
  refresh,
  calendar,
}: {
  calendar?: { today: string; weekStart: number }
  owner: string
  compact: boolean
  refresh: number
}) {
  const { client } = useAuth()
  const [sessions, setSessions] = useState<Tables<'strength_sessions'>[]>()
  const [rows, setRows] = useState<SetRow[]>([])
  const [catalog, library] = useState<Tables<'strength_exercises'>[]>([])
  const [goal, goals] = useState<Tables<'strength_goals'> | null>(null)
  const goalHistory = useGoalHistory(compact ? '' : 'strength_goals', goal)
  const [context, setContext] = useState<
    Record<string, { weight?: number; kcal: number | null; complete: boolean }>
  >({})
  const [editing, showGoals] = useState(false)
  const [offset, shift] = useState(0)
  const [period, periodChange] = useState('week')
  const [error, fail] = useState('')
  const [revision, reload] = useState(0)
  useEffect(() => {
    let active = true
    async function read() {
      const workouts: Tables<'strength_sessions'>[] = [],
        sets: SetRow[] = []
      for (let offset = 0; ; offset += 500) {
        const query = client
          .from('strength_sessions')
          .select('*')
          .eq('user_id', owner)
          .eq('state', 'completed')
          .order('started_at')
          .order('id')
          .range(offset, offset + 499)
        if (compact)
          query.gte(
            'started_at',
            Temporal.Now.plainDateISO()
              .with({ month: 1, day: 1 })
              .subtract({ days: 8 })
              .toString() + 'T00:00:00Z',
          )
        const r = await query
        if (r.error) throw r.error
        workouts.push(...r.data)
        if (r.data.length < 500) break
      }
      if (!compact)
        for (let offset = 0; ; offset += 500) {
          const r = await client
            .from('strength_sets')
            .select('*')
            .eq('user_id', owner)
            .order('id')
            .range(offset, offset + 499)
          if (r.error) throw r.error
          sets.push(...r.data)
          if (r.data.length < 500) break
        }
      const g = await client.from('strength_goals').select('*').eq('user_id', owner).maybeSingle()
      const c = compact
        ? { data: [], error: null }
        : await client.from('strength_exercises').select('*').eq('user_id', owner)
      if (g.error || c.error) throw Error()
      if (!compact && workouts.length) {
        const body = await createBodyService(client, owner).load()
        const nutrition = new Map<string, Amounts[]>()
        for (let offset = 0; ; offset += 500) {
          const r = await client
            .from('nutrition_records')
            .select('*')
            .eq('user_id', owner)
            .in('kind', ['meal', 'estimate'])
            .order('id')
            .range(offset, offset + 499)
          if (r.error) throw r.error
          for (const row of r.data)
            nutrition.set(row.local_date, [
              ...(nutrition.get(row.local_date) ?? []),
              ...itemsOf(row).map(valuesOf),
            ])
          if (r.data.length < 500) break
        }
        const weights = new Map<string, Map<string, number>>()
        for (const zone of new Set(workouts.map((s) => s.timezone)))
          weights.set(
            zone,
            new Map(
              representativeMeasurements(body.versions, zone).flatMap((m) => {
                const w = m.body_measurement_values.find((v) => v.metric_code === 'weight')
                return w ? [[dayInZone(m.measured_at, zone), w.value] as const] : []
              }),
            ),
          )
        if (active)
          setContext(
            Object.fromEntries(
              workouts.map((s) => {
                const day = dayInZone(s.started_at, s.timezone)
                const energy = summarize(nutrition.get(day) ?? [], 'kcal')
                return [
                  s.id,
                  {
                    weight: weights.get(s.timezone)?.get(day),
                    kcal: energy.value,
                    complete: energy.complete,
                  },
                ]
              }),
            ),
          )
      }
      if (active) {
        setSessions(workouts)
        setRows(sets)
        goals(g.data)
        library(c.data ?? [])
        fail('')
      }
    }
    void read().catch(() => {
      if (active) fail('Auswertung konnte nicht geladen werden.')
    })
    return () => {
      active = false
    }
  }, [client, owner, compact, refresh, revision])
  const today =
    compact && calendar ? Temporal.PlainDate.from(calendar.today) : Temporal.Now.plainDateISO()
  const week = today.subtract({
      days: (today.dayOfWeek - (compact ? (calendar?.weekStart ?? 1) : 1) + 7) % 7,
    }),
    year = today.with({ month: 1, day: 1 })
  const origin =
    period === 'all'
      ? Temporal.PlainDate.from('1900-01-01')
      : period === 'year'
        ? year
        : period === 'month'
          ? today.with({ day: 1 })
          : week
  const delta = period === 'year' ? { years: 1 } : period === 'month' ? { months: 1 } : { weeks: 1 }
  const start =
    period === 'all'
      ? origin
      : origin.add({
          years: (delta.years ?? 0) * offset,
          months: (delta.months ?? 0) * offset,
          weeks: (delta.weeks ?? 0) * offset,
        })
  const end = offset === 0 ? today : start.add(delta).subtract({ days: 1 })
  const previous =
    period === 'year'
      ? start.subtract({ years: 1 })
      : period === 'month'
        ? start.subtract({ months: 1 })
        : start.subtract({ weeks: 1 })
  const ends = previous.add({ days: start.until(end).days })
  function between(a: Temporal.PlainDate, b: Temporal.PlainDate) {
    return (
      sessions?.filter((s) => {
        const d = Temporal.Instant.from(s.started_at)
          .toZonedDateTimeISO(s.timezone)
          .toPlainDate()
          .toString()
        return d >= a.toString() && d <= b.toString()
      }) ?? []
    )
  }
  if (compact)
    return (
      <Link className="dash-line" to="/krafttraining">
        <span>Krafttraining</span>
        {error ? (
          <span role="alert">{error}</span>
        ) : !sessions ? (
          <span>…</span>
        ) : (
          <span>
            <span className="sr-only">Diese Woche </span>
            {between(week, today).length}
            {goal?.weekly ? ' / ' + goal.weekly : ''} Einheiten
            <small className="block text-muted">
              Dieses Jahr {between(year, today).length}
              {goal?.yearly ? ' / ' + goal.yearly : ''}
            </small>
          </span>
        )}
      </Link>
    )
  const current = between(start, end)
  const ids = new Set(current.map((s) => s.id)),
    selected = rows.filter((s) => ids.has(s.session_id))
  return (
    <section className="lift-stack">
      {error ? (
        <p role="alert">{error}</p>
      ) : !sessions ? (
        <p>Wird geladen …</p>
      ) : (
        <>
          <div className="lift-controls">
            <select
              className="rounded-lg border border-line bg-surface px-3 py-2 text-sm"
              aria-label="Analysezeitraum"
              value={period}
              onChange={(e) => {
                periodChange(e.target.value)
                shift(0)
              }}
            >
              <option value="week">Woche</option>
              <option value="month">Monat</option>
              <option value="year">Jahr</option>
              <option value="all">Gesamt</option>
            </select>

            {period !== 'all' && (
              <div className="lift-row">
                <button
                  aria-label="Vorheriger Zeitraum"
                  className="lift-icon"
                  onClick={() => shift(offset - 1)}
                >
                  <ChevronLeft size={18} />
                </button>
                <span>
                  {period === 'year'
                    ? start.year
                    : period === 'month'
                      ? start.toLocaleString('de-DE', { month: 'long', year: 'numeric' })
                      : [start, end]
                          .map((d) => d.toLocaleString('de-DE', { dateStyle: 'short' }))
                          .join(' – ')}
                </span>
                <button
                  aria-label="Nächster Zeitraum"
                  className="lift-icon"
                  disabled={!offset}
                  onClick={() => shift(offset + 1)}
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            )}
            <Button variant="secondary" onClick={() => showGoals(true)}>
              Trainingsziele
            </Button>
          </div>
          <AnalyticsVisuals sessions={current} rows={selected} catalog={catalog} />
          <Card className="lift-details">
            <h3>Trainingsvergleich</h3>{' '}
            <p>
              Diese Woche {between(week, today).length}
              {goal?.weekly ? ' / ' + goal.weekly : ''} · Dieses Jahr {between(year, today).length}
              {goal?.yearly ? ' / ' + goal.yearly : ''}
            </p>
            {period !== 'all' && (
              <small>
                Vorzeitraum ·{' '}
                {
                  between(
                    previous,
                    Temporal.PlainDate.compare(ends, start) >= 0
                      ? start.subtract({ days: 1 })
                      : ends,
                  ).length
                }{' '}
                Einheiten
              </small>
            )}
            {[...new Set(selected.map((s) => s.exercise))].map((name) => {
              const e = [...catalog, ...presets].find((e) => e.name === name)
              const stats = exerciseStats(
                selected.filter((s) => s.exercise === name),
                e?.modality === 'external',
              )
              const series = current.flatMap((w) => {
                const x = exerciseStats(
                  selected.filter((s) => s.session_id === w.id && s.exercise === name),
                  e?.modality === 'external',
                )
                return x.sets ? [{ w, x }] : []
              })
              const recent = series.slice(-3).map((v) => v.x.estimate)
              const trend = strengthTrend(recent)
              return (
                <details key={name}>
                  <summary>
                    {name} · {stats.sets} Arbeitssätze
                  </summary>
                  <p>
                    {stats.reps ?? '–'} Wdh. · {stats.volume ?? '–'} kg Volumen · Bestlast{' '}
                    {stats.record ?? '–'} kg · geschätztes 1RM {stats.estimate?.toFixed(1) ?? '–'}{' '}
                    kg
                  </p>
                  <p>
                    {e?.primary_muscle} {e?.secondary_muscle}
                  </p>
                  {trend !== null && (
                    <p>
                      {trend.status} · {Math.round(trend.change * 100)} % über drei Einheiten.{' '}
                      {trend.status === 'Kraftzuwachs'
                        ? 'Bei sauberer Ausführung zuerst eine zusätzliche Wiederholung versuchen.'
                        : trend.status === 'Rückgang' || trend.status === 'Schwankender Verlauf'
                          ? 'Last beibehalten und die nächsten Einheiten vergleichen.'
                          : 'Bei gut kontrollierten Sätzen zunächst eine Wiederholung mehr versuchen.'}
                    </p>
                  )}
                  <table>
                    <caption>Vergleich je Trainingstag</caption>
                    <thead>
                      <tr>
                        <th>Datum</th>
                        <th>1RM kg</th>
                        <th>Körper kg</th>
                        <th>Zufuhr kcal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {series.map(({ w, x }) => (
                        <tr key={w.id}>
                          <td>{dayInZone(w.started_at, w.timezone)}</td>
                          <td>{x.estimate?.toFixed(1) ?? '–'}</td>
                          <td>{context[w.id]?.weight ?? '–'}</td>
                          <td>
                            {context[w.id]?.kcal?.toFixed(0) ?? '–'}{' '}
                            {context[w.id]?.kcal != null && !context[w.id]?.complete
                              ? '(unvollständig)'
                              : ''}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </details>
              )
            })}
          </Card>
          {editing && (
            <Sheet title="Trainingsziele" close={() => showGoals(false)}>
              <form
                key={revision}
                onSubmit={async (e) => {
                  e.preventDefault()
                  const f = new FormData(e.currentTarget)
                  const fields = {
                    weekly: Number(f.get('weekly')) || null,
                    yearly: Number(f.get('yearly')) || null,
                  }
                  let q = client.from('strength_goals').update(fields).eq('user_id', owner)
                  if (goal)
                    for (const k of ['weekly', 'yearly'] as const) {
                      const v = goal[k]
                      q = v === null ? q.is(k, null) : q.eq(k, v)
                    }
                  const r = await (goal ? q : client.from('strength_goals').insert(fields))
                    .select()
                    .single()
                  if (r.error) window.alert('Ziele konnten nicht gespeichert werden.')
                  else {
                    showGoals(false)
                    reload((n) => n + 1)
                  }
                }}
              >
                <label>
                  Pro Woche{' '}
                  <input
                    name="weekly"
                    type="number"
                    min="1"
                    max="100"
                    defaultValue={goal?.weekly ?? ''}
                  />
                </label>
                <label>
                  Pro Jahr{' '}
                  <input
                    name="yearly"
                    type="number"
                    min="1"
                    max="5000"
                    defaultValue={goal?.yearly ?? ''}
                  />
                </label>
                <Button>Ziele speichern</Button>
              </form>
              <GoalHistory result={goalHistory} />
            </Sheet>
          )}
        </>
      )}
    </section>
  )
}

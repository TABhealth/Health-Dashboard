import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, Tables } from '../../lib/database.types'
import type { Report } from '../apple-health/model'
import { activityLabels, vitalLabels, stages } from '../apple-health/model.ts'
import { metrics, type Measurement } from '../body/model.ts'

export type Entry = Tables<'measurement_adjustments'>
export type Point = {
  day: string
  item: string
  domain: 'body' | 'apple'
  label: string
  unit: string
  value: string
  source: string
  max?: number
  positive?: boolean
  integer?: boolean
  section: string
  history: Entry[]
}
export async function adjustments(
  client: SupabaseClient<Database>,
  owner: string,
  domain: Point['domain'],
  from?: string,
  to?: string,
  authorization?: string,
) {
  const rows: Entry[] = []
  for (let offset = 0; ; offset += 500) {
    let q = client
      .from('measurement_adjustments')
      .select('*')
      .eq('user_id', owner)
      .eq('domain', domain)
    if (from && to) q = q.gte('local_date', from).lte('local_date', to)
    if (authorization) q = q.setHeader('Authorization', authorization)
    const r = await q
      .order('local_date')
      .order('item')
      .order('revision', { ascending: false })
      .range(offset, offset + 499)
    if (r.error) throw Error('Korrekturen nicht geladen')
    rows.push(...r.data)
    if (r.data.length < 500) return rows
  }
}
export function valid(p: Point, v: string) {
  if (p.unit === 'Phase') return Object.hasOwn(stages, v)
  if (!/^\d{1,9}(\.\d{1,8})?$/.test(v)) return false
  const n = Number(v)
  return (!p.integer || Number.isInteger(n)) && (!p.positive || n > 0) && n <= (p.max ?? 999999999)
}
function project(history: Entry[], points: Point[]) {
  const byKey = new Map<string, Entry[]>()
  for (const row of history) {
    const key = row.local_date + row.item
    const list = byKey.get(key) ?? []
    list.push(row)
    byKey.set(key, list)
  }
  return (fields: Omit<Point, 'history'>) => {
    const p = { ...fields, history: byKey.get(fields.day + fields.item) ?? [] }
    points.push(p)
    const prev = p.history[0]
    if (prev?.original === p.value && prev.replacement !== null && valid(p, prev.replacement))
      return prev.replacement
    return p.value
  }
}
export function bodyProjection(rows: Measurement[], history: Entry[]) {
  const points: Point[] = []
  const apply = project(history, points)
  const versions = rows.map((m) =>
    m.source === 'manual'
      ? m
      : {
          ...m,
          body_measurement_values: m.body_measurement_values.map((v) => {
            const spec = metrics.find((x) => x.code === v.metric_code)
            if (!spec) return v
            const value = Number(
              apply({
                day: m.local_date,
                item: JSON.stringify([m.id, v.metric_code]),
                domain: 'body',
                section: m.id,
                label: spec.label,
                source: m.device || m.source,
                value: String(v.value),
                unit: v.unit,
                positive: !spec.zero,
                max: spec.max,
              }),
            )
            return { ...v, value }
          }),
        },
  )
  return { versions, points }
}
export function appleProjection(raw: Report, history: Entry[]) {
  const points: Point[] = []
  const apply = project(history, points)
  const report = structuredClone(raw)
  const sleepLabels: Record<string, string> = {
    totalsleep: 'Schlafdauer',
    asleep: 'Schlaf ohne Phasenzuordnung',
    core: 'Kernschlaf',
    deep: 'Tiefschlaf',
    rem: 'REM-Schlaf',
    inbed: 'Bettzeit',
    awake: 'Wachzeit',
    onset_clock: 'Einschlafzeit',
    wake_clock: 'Aufwachzeit',
  }
  for (const d of report.daily) {
    const clock = d.unit === 'min_since_midnight'
    const vital = Object.hasOwn(vitalLabels, d.metric)
    const sleep = d.metric.startsWith('sleep_analysis_')
    const avg = vital || d.metric === 'vo2_max'
    const label =
      ({ ...vitalLabels, ...activityLabels } as Record<string, string>)[d.metric] ??
      sleepLabels[d.metric.slice(15)] ??
      'Schlaf'
    const grouped = d.kind === 'aggregate:week' || d.kind === 'aggregate:month'
    const fields: ('latest' | 'total' | 'mean')[] =
      grouped || clock ? ['latest'] : avg ? ['mean', 'latest'] : ['total']
    for (const f of fields) {
      if (!Number.isFinite(d[f])) continue
      const unit = clock
        ? 'Minuten ab Mitternacht'
        : d.unit === 'count/min'
          ? d.metric === 'respiratory_rate'
            ? 'Atemzüge/min'
            : 'Schläge/min'
          : d.unit === 'count'
            ? 'Anzahl'
            : d.unit
      d[f] = Number(
        apply({
          day: d.day,
          item: JSON.stringify([d.metric, d.kind, d.unit, d.source, d.at, f]),
          domain: 'apple',
          section: vital ? 'vitalwerte' : sleep ? 'schlaf' : 'aktivitaet',
          label:
            label +
            (grouped
              ? d.kind === 'aggregate:week'
                ? ' · Woche'
                : ' · Monat'
              : f === 'mean'
                ? ' · Mittel'
                : f === 'latest'
                  ? ' · Letzter Wert'
                  : ''),
          unit,
          value: String(d[f]),
          source: d.source,
          positive: avg,
          integer: clock || ['step_count', 'apple_stand_hour'].includes(d.metric),
          max: clock
            ? 1439
            : grouped
              ? undefined
              : sleep
                ? 25
                : d.metric === 'apple_stand_hour'
                  ? 24
                  : d.metric === 'oxygen_saturation'
                    ? 100
                    : d.metric === 'apple_exercise_time'
                      ? 1500
                      : undefined,
        }),
      )
    }
  }
  for (const s of report.segments) {
    if (!Object.hasOwn(stages, s.stage)) continue
    s.stage = apply({
      day: s.day,
      item: JSON.stringify(['sleep', s.at, s.ends, s.source]),
      section: 'schlaf',
      domain: 'apple',
      source: s.source,
      label:
        new Date(s.at).toLocaleTimeString('de-DE', {
          timeZone: s.zone,
          hour: '2-digit',
          minute: '2-digit',
        }) + ' · Schlafphase',
      value: s.stage,
      unit: 'Phase',
    })
  }
  for (const w of report.workouts) {
    const labels: Record<string, string> = {
      duration: 'Trainingsdauer',
      workout_distance: 'Distanz',
      workout_active_energy: 'Energie',
      workout_ascent: 'Anstieg',
      workout_descent: 'Abstieg',
      workout_average_speed: 'Ø Geschwindigkeit',
      workout_max_speed: 'Max. Geschwindigkeit',
      pulse: 'Ø Puls',
    }
    const value = (field: string, n: number, unit: string) =>
      Number(
        apply({
          day: w.day,
          item: JSON.stringify(['workout', w.identity ?? w.at, w.source, field, unit]),
          domain: 'apple',
          section: 'aktivitaet',
          source: w.source,
          label:
            new Date(w.at).toLocaleTimeString('de-DE', {
              timeZone: w.zone,
              hour: '2-digit',
              minute: '2-digit',
            }) +
            ' · ' +
            (labels[field] ?? field),
          unit,
          value: String(n),
          positive: field === 'duration' || field === 'pulse',
        }),
      )
    w.value = value('duration', w.value, 's')
    if (w.heart_rate != null) w.heart_rate = value('pulse', w.heart_rate, 'bpm')
    for (const [key, m] of Object.entries(w.performance ?? {}))
      m.value = value(key, m.value, m.unit)
  }
  return { report, points }
}

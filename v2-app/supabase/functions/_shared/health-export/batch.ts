import {
  metricKey,
  dailyFamily,
  dailyFamilies,
  parseHealthExport,
  exportInstant,
  validWorkoutId,
  workoutSeries,
  workoutQuantities,
  type HealthReading,
} from './parser.ts'
import { sampleUnit, sleepStage, workoutUnit } from './labels.ts'
import { formatCode } from './handler.ts'

type Settings = Parameters<typeof parseHealthExport>[1]
type Obj = Record<string, unknown>
const record = (o: unknown): o is Obj => !!o && typeof o === 'object' && !Array.isArray(o)
const independent = new Set([
  'sleep_analysis',
  'vo2_max',
  'weight',
  'lean_body_mass',
  'body_fat_percentage',
])
const recoverable = new Set(['VO2_UNIT', 'LEAN_MASS_UNIT', 'INVALID_UNIT', 'SLEEP_STAGE'])
export type Batch = { rows: HealthReading[]; issues: string[]; omitted: string[] }

// Inspect independent fields even if a malformed workout header blocked strict parsing.
function workoutDiagnostics(w: Obj, issues: Set<string>) {
  const quantity = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0
  if (!validWorkoutId(w.id)) issues.add('INVALID_WORKOUT_ID')
  if (typeof w.name !== 'string' || !w.name.trim() || w.name.length > 100)
    issues.add('INVALID_WORKOUT')
  if (!record(w.source) || !w.source.name) issues.add('SOURCE_MISSING')
  if (typeof w.duration !== 'number') issues.add('MISSING_DURATION')
  else if (!quantity(w.duration)) issues.add('INVALID_DURATION')
  try {
    const span = (Date.parse(exportInstant(w.end)) - Date.parse(exportInstant(w.start))) / 1000
    if (span < 0) issues.add('INVALID_WORKOUT')
    else if (typeof w.duration === 'number' && w.duration > span + 1) issues.add('INVALID_DURATION')
  } catch {
    issues.add('INVALID_TIMESTAMP')
  }
  for (const [field, , , factors] of workoutQuantities(2)) {
    const part = field === 'avgSpeed' ? (w.avgSpeed ?? w.speed) : w[field]
    if (
      part != null &&
      (!record(part) || !quantity(part.qty) || !Object.hasOwn(factors, workoutUnit(part.units)))
    )
      issues.add('INVALID_WORKOUT_QUANTITY')
  }
  for (const [field, , factors] of workoutSeries) {
    const items = w[field]
    if (items == null) continue
    if (!Array.isArray(items) || items.length > 10000) {
      issues.add('INVALID_SERIES')
      continue
    }
    for (const item of items) {
      if (!record(item)) {
        issues.add('INVALID_SERIES')
        continue
      }
      if (!Object.hasOwn(factors, workoutUnit(item.units))) issues.add('INVALID_SERIES_UNIT')
      if (item.source !== undefined && record(w.source) && w.source.name !== item.source)
        issues.add('SOURCE_NOT_SELECTED')
      try {
        exportInstant(item.date)
      } catch {
        issues.add('INVALID_TIMESTAMP')
      }
      const values =
        field.startsWith('heartRate') && item.qty === undefined
          ? [item.Min, item.Avg, item.Max]
          : [item.qty]
      if (!values.every(quantity)) issues.add('INVALID_SERIES_VALUE')
    }
  }
}

// Strict parsing remains the only write path. On failure collect bounded, static
// categories, then revalidate the whole remaining packet, including identity checks.
export function inspectBatch(payload: unknown, config: Settings): Batch {
  const issues = new Set<string>()
  const omitted = new Set<string>()
  const rejected = (): Batch => ({ rows: [], issues: [...issues], omitted: [] })
  try {
    const conflicts = new Map<string, Set<'SPLIT' | 'LABEL'>>()
    const rows = parseHealthExport(payload, config, conflicts)
    if (!conflicts.size) return { rows, issues: [], omitted: [] }
    if (rows.some((r) => !dailyFamilies.has(dailyFamily(r.metric)))) throw Error('MULTIPLE_SOURCES')
    return {
      rows,
      omitted: [...conflicts.keys()],
      issues: [
        'MULTIPLE_SOURCES',
        ...Array.from(conflicts, ([name, codes]) =>
          Array.from(codes, (code) => code + ':' + name),
        ).flat(),
      ],
    }
  } catch (error) {
    issues.add(formatCode(error))
  }
  if (
    config.version !== 2 ||
    !record(payload) ||
    !record(payload.data) ||
    issues.has('BATCH_LIMIT')
  )
    return rejected()
  const data = payload.data
  const metrics: unknown[] = Array.isArray(data.metrics) ? data.metrics : []
  if (data.metrics !== undefined && !Array.isArray(data.metrics)) issues.add('INVALID_METRICS')
  const workouts = data.workouts === undefined ? [] : data.workouts
  if (metrics.length > 10000 || (Array.isArray(workouts) && workouts.length > 10000)) {
    issues.add('BATCH_LIMIT')
    return rejected()
  }
  let safe = config.kind === 'sample' && Array.isArray(workouts) && workouts.length === 0
  let count = 0
  const sources = new Map<string, unknown>(),
    ids = new Set<string>()
  const kept: Obj[] = []
  for (const raw of metrics) {
    if (
      !record(raw) ||
      typeof raw.name !== 'string' ||
      !raw.name.trim() ||
      !Array.isArray(raw.data)
    ) {
      issues.add('INVALID_METRIC')
      safe = false
      continue
    }
    if (!raw.data.length) continue
    if (raw.name.length > 100 || (typeof raw.units === 'string' && raw.units.length > 100)) {
      issues.add('INVALID_METRIC')
      safe = false
      continue
    }
    count += raw.data.length
    if (count > 10000) {
      issues.add('BATCH_LIMIT')
      return rejected()
    }
    const name = metricKey(raw.name)
    if (!independent.has(name)) safe = false
    const missingUnit = typeof raw.units !== 'string'
    if (missingUnit) {
      issues.add('INVALID_UNIT')
      safe = false
    }
    let failed = false
    for (const row of raw.data) {
      if (record(row) && config.kind === 'sample') {
        if (sources.has(name) && sources.get(name) !== row.source) issues.add('MULTIPLE_SOURCES')
        sources.set(name, row.source)
        if (
          name === 'sleep_analysis' &&
          !sleepStage(row.value) &&
          !('totalSleep' in row || 'sleepStart' in row)
        )
          issues.add('SLEEP_STAGE')
        if (
          name === 'vo2_max' &&
          typeof raw.units === 'string' &&
          sampleUnit(name, raw.units) !== 'mL/min·kg'
        )
          issues.add('VO2_UNIT')
      }
      try {
        const parsed = parseHealthExport(
          { data: { metrics: [{ name: raw.name, units: raw.units, data: [row] }] } },
          config,
        )
        for (const entry of parsed) {
          const key = entry.metric + '/' + entry.at
          if (ids.has(key)) issues.add('AMBIGUOUS_IDENTITY')
          ids.add(key)
        }
      } catch (error) {
        failed = true
        issues.add(formatCode(error))
      }
    }
    if (failed) omitted.add(name)
    else kept.push(raw)
  }
  if (Array.isArray(workouts)) {
    for (const workout of workouts) {
      try {
        parseHealthExport({ data: { workouts: [workout] } }, config)
      } catch (error) {
        issues.add(formatCode(error))
        if (record(workout)) workoutDiagnostics(workout, issues)
      }
    }
  } else issues.add('INVALID_WORKOUTS')
  if (!safe || !omitted.size || [...issues].some((code) => !recoverable.has(code)))
    return rejected()
  const complete = kept.filter((m) => !omitted.has(metricKey(String(m.name))))
  if (!complete.length) return rejected()
  try {
    return {
      rows: parseHealthExport({ data: { metrics: complete } }, config),
      issues: [...issues],
      omitted: [...omitted],
    }
  } catch (error) {
    issues.add(formatCode(error))
    return rejected()
  }
}

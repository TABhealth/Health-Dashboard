export type Daily = {
  day: string
  metric: string
  source: string
  unit: string
  kind: string
  mean: number
  total: number
  latest: number
  at: string
}
export type Segment = {
  day: string
  at: string
  ends: string
  stage: string
  zone: string
  source: string
}
export type Workout = Segment & {
  value: number
  metric: string
  identity?: string
  heart_rate?: number | null
  performance?: Record<string, { value: number; unit: string }>
}
export type Report = {
  daily: Daily[]
  segments: Segment[]
  workouts: Workout[]
  bytes: number
  synced: string | null
}
export const vitalLabels = {
  heart_rate_avg: 'Herzfrequenz',
  resting_heart_rate: 'Ruhepuls',
  heart_rate_variability: 'HRV',
  respiratory_rate: 'Atemfrequenz',
  oxygen_saturation: 'SpO₂',
}
export const activityLabels = {
  step_count: 'Schritte',
  walking_running_distance: 'Geh- und Laufdistanz',
  cycling_distance: 'Radstrecke',
  swimming_distance: 'Schwimmstrecke',
  active_energy: 'Aktivitätsenergie',
  vo2_max: 'VO₂max',
  apple_exercise_time: 'Trainingsminuten',
  apple_stand_hour: 'Stehstunden',
}
export function dailyRows(report: Report, metric: string) {
  return report.daily.filter(
    (d) => d.metric === metric && !['aggregate:week', 'aggregate:month'].includes(d.kind),
  )
}
export const avg = (values: number[]) =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : null
export function reference(values: number[]) {
  if (values.length < 7) return null
  const sorted = [...values].sort((a, b) => a - b)
  const percentile = (q: number) => {
    const index = (sorted.length - 1) * q,
      lo = Math.floor(index)
    return sorted[lo] + (sorted[Math.ceil(index)] - sorted[lo]) * (index - lo)
  }
  return [percentile(0.1), percentile(0.9)]
}
export const stages: Record<string, string> = {
  Awake: 'Wach',
  Core: 'Kernschlaf',
  Deep: 'Tiefschlaf',
  REM: 'REM',
  Asleep: 'Schlaf',
  Unspecified: 'Unbestimmt',
  'In Bed': 'Im Bett',
}
const sleeping = (s: Segment) => ['Asleep', 'Core', 'Deep', 'REM'].includes(s.stage)
function intervals(rows: Segment[]) {
  const merged: { start: number; end: number }[] = []
  for (const s of [...rows].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))) {
    const start = Date.parse(s.at),
      end = Date.parse(s.ends),
      last = merged.at(-1)
    if (last && start <= last.end) last.end = Math.max(last.end, end)
    else merged.push({ start, end })
  }
  return merged
}
export function nights(report: Report) {
  const summaries = dailyRows(report, 'sleep_analysis_totalsleep')
  const sleepRows = report.daily.filter(
    (r) =>
      r.metric.startsWith('sleep_analysis_') &&
      !['aggregate:week', 'aggregate:month'].includes(r.kind),
  )
  const days = [
    ...new Set([...sleepRows.map((r) => r.day), ...report.segments.map((r) => r.day)]),
  ].sort()
  return days.map((day) => {
    const segments = report.segments.filter((s) => s.day === day),
      asleep = intervals(segments.filter(sleeping)),
      awake = intervals(segments.filter((s) => s.stage === 'Awake'))
    const summary = summaries.find((r) => r.day === day)
    const awakeSummary = sleepRows.find((r) => r.day === day && r.metric === 'sleep_analysis_awake')
    const stageHours = ['asleep', 'core', 'deep', 'rem'].map(
      (stage) =>
        sleepRows.find((r) => r.day === day && r.metric === 'sleep_analysis_' + stage)?.total,
    )
    const totalHours =
      summary?.total ??
      (stageHours.every((v): v is number => v !== undefined)
        ? stageHours.reduce((sum, v) => sum + v, 0)
        : null)
    return {
      day,
      segments,
      source: segments[0]?.source ?? summary?.source,
      zone: segments[0]?.zone,
      minutes: asleep.length
        ? asleep.reduce((sum, i) => sum + (i.end - i.start) / 60000, 0)
        : totalHours !== null
          ? totalHours * 60
          : null,
      startClock: sleepRows.find((r) => r.day === day && r.metric === 'sleep_analysis_onset_clock')
        ?.latest,
      endClock: sleepRows.find((r) => r.day === day && r.metric === 'sleep_analysis_wake_clock')
        ?.latest,
      start: asleep[0]?.start,
      end: asleep.at(-1)?.end,
      awake: awake.length || null,
      awakeMinutes: awake.length
        ? awake.reduce((sum, i) => sum + (i.end - i.start) / 60000, 0)
        : awakeSummary
          ? awakeSummary.total * 60
          : null,
    }
  })
}
export function wakeVariation(rows: ReturnType<typeof nights>) {
  const values = rows.flatMap((n) => {
    if (n.end === undefined || !n.zone) return n.endClock === undefined ? [] : [n.endClock]
    const time = new Intl.DateTimeFormat('en-GB', {
      timeZone: n.zone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(n.end)
    const [h, m] = time.split(':').map(Number)
    return h * 60 + m
  })
  if (values.length < 2) return null
  const radians = values.map((v) => (v * 2 * Math.PI) / 1440),
    center =
      (Math.atan2(avg(radians.map(Math.sin))!, avg(radians.map(Math.cos))!) * 1440) / (2 * Math.PI)
  return avg(values.map((v) => Math.abs(((v - center + 2160) % 1440) - 720)))
}
export const num = (v: number | null | undefined, unit = '') =>
  v == null
    ? '—'
    : new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 }).format(v) +
      (unit ? ' ' + unit : '')

export function sleepAssociation(report: Report, metric: string) {
  const daily = new Map(dailyRows(report, metric).map((r) => [r.day, r.mean]))
  const pairs = nights(report).flatMap((n) =>
    n.minutes !== null && daily.has(n.day) ? [[n.minutes, daily.get(n.day)!]] : [],
  )
  const count = pairs.length
  if (count < 7) return { count, r: null }
  const x = avg(pairs.map((p) => p[0]))!,
    y = avg(pairs.map((p) => p[1]))!
  let xx = 0,
    yy = 0,
    xy = 0
  for (const [a, b] of pairs) {
    xx += (a - x) ** 2
    yy += (b - y) ** 2
    xy += (a - x) * (b - y)
  }
  return { count, r: xx && yy ? xy / Math.sqrt(xx * yy) : null }
}

export const displayDate = (day: string) =>
  new Intl.DateTimeFormat('de-DE', { timeZone: 'UTC' }).format(new Date(day + 'T12:00:00Z'))
export function sleepDetails(report: Report, day: string) {
  const night = nights(report).find((n) => n.day === day)
  const segments = night?.segments ?? []
  const duration = (rows: Segment[]) =>
    intervals(rows).reduce((sum, i) => sum + (i.end - i.start) / 60000, 0)
  const observed = segments.filter((s) => s.stage !== 'In Bed')
  const phaseKeys = ['Deep', 'Core', 'REM', 'Asleep', 'Awake', 'Unspecified']
  const fields: Record<string, string> = {
    Deep: 'deep',
    Core: 'core',
    REM: 'rem',
    Asleep: 'asleep',
    Awake: 'awake',
  }
  const phases = phaseKeys.flatMap((stage) => {
    const rows = segments.filter((s) => s.stage === stage)
    const summary = dailyRows(report, 'sleep_analysis_' + fields[stage]).find((r) => r.day === day)
    return rows.length
      ? [{ stage, minutes: duration(rows) }]
      : summary
        ? [{ stage, minutes: summary.total * 60 }]
        : []
  })
  const overlap = observed.some((a, i) =>
    observed
      .slice(i + 1)
      .some(
        (b) =>
          a.stage !== b.stage &&
          Date.parse(a.at) < Date.parse(b.ends) &&
          Date.parse(b.at) < Date.parse(a.ends),
      ),
  )
  const bed = segments.filter((s) => s.stage === 'In Bed')
  const bedSummary = dailyRows(report, 'sleep_analysis_inbed').find((r) => r.day === day)
  const bedMinutes = bed.length ? duration(bed) : bedSummary ? bedSummary.total * 60 : null
  const asleep = segments.filter(sleeping)
  const covered =
    !bed.length || !asleep.length || Math.abs(duration([...bed, ...asleep]) - duration(bed)) < 0.001
  const efficiency =
    night?.minutes != null &&
    bedMinutes != null &&
    bedMinutes > 0 &&
    night.minutes <= bedMinutes &&
    covered &&
    !overlap
      ? (night.minutes / bedMinutes) * 100
      : null
  return { night, phases, overlap, bedMinutes, efficiency }
}

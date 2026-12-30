import { addDays, dayNumber } from '../body/analytics/prepare'
import { dailyRows, vitalLabels, type Report } from './model'

export function activityUnit(metric: string, fallback = '') {
  if (metric === 'step_count') return 'Schritte'
  if (metric === 'vo2_max') return 'ml/kg/min'
  if (metric.endsWith('_distance')) return 'km'
  if (metric === 'apple_stand_hour') return 'h'
  return fallback
}
export function activityNumber(metric: string, value: number) {
  const precision = metric === 'step_count' ? 0 : metric.endsWith('_distance') ? 2 : 1
  return value.toLocaleString('de-DE', {
    minimumFractionDigits: metric === 'vo2_max' ? 1 : 0,
    maximumFractionDigits: precision,
  })
}
export function activitySeries(report: Report, metric: string, start: string, end: string) {
  const rows = dailyRows(report, metric)
  const byDay = new Map(rows.map((r) => [r.day, r]))
  return Array.from({ length: dayNumber(end) - dayNumber(start) + 1 }, (_, i) => {
    const day = addDays(start, i),
      r = byDay.get(day)
    const v = metric === 'vo2_max' || Object.hasOwn(vitalLabels, metric) ? r?.mean : r?.total
    return { day, value: v == null ? null : metric.endsWith('_distance') ? v / 1000 : v }
  })
}
export function activityTicks(metric: string, values: number[]) {
  if (!values.length) return []
  const min = Math.min(...values),
    max = Math.max(...values)
  const minimumStep =
    metric === 'sleep' ? 1 : metric === 'step_count' ? 1 : metric.endsWith('_distance') ? 0.01 : 0.1
  const raw = Math.max(minimumStep, (max - min) / 4)
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = ([1, 2, 5, 10].find((v) => v * power >= raw) ?? 10) * power
  const base = Math.max(0, Math.floor(min / step) - (max - min < 2 * step ? 1 : 0))
  const count = Math.max(2, Math.ceil(max / step) - base)
  return Array.from({ length: count + 1 }, (_, i) => Number(((base + i) * step).toPrecision(10)))
}

export function dateTicks(days: number, width: number) {
  const compact = width < 320
  const step =
    days === 7
      ? compact
        ? 3
        : 2
      : days === 30
        ? compact
          ? 14
          : 7
        : days === 90
          ? compact
            ? 42
            : 21
          : 91 * (compact ? 2 : 1)
  const indices: number[] = []
  for (let i = days - 1; i >= 0; i -= step) indices.unshift(i)
  return indices
}
export function sleepSeries(
  start: string,
  days: number,
  nights: { day: string; minutes: number | null }[],
  target: (day: string) => number | null,
) {
  const measured = new Map(nights.map((n) => [n.day, n.minutes]))
  return Array.from({ length: days }, (_, i) => {
    const day = addDays(start, i)
    return { day, value: measured.get(day) ?? null, goal: target(day) }
  })
}

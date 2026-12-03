import { Temporal } from '@js-temporal/polyfill'
import { addDays, dayNumber, type Observation, type Period } from './prepare.ts'

export type TrendPoint = { day: string; value: number | null; count: number }
export function rollingAverage(
  points: Observation[],
  period: Period,
  window: 7 | 30,
): TrendPoint[] {
  const minimum = window === 7 ? 4 : 15
  let first = 0,
    last = 0,
    sum = 0
  const sorted = [...points].sort((a, b) => a.day.localeCompare(b.day))
  const result: TrendPoint[] = []
  for (let day = period.start; day <= period.end; day = addDays(day, 1)) {
    while (last < sorted.length && sorted[last].day <= day) sum += sorted[last++].value
    const lower = addDays(day, 1 - window)
    while (first < last && sorted[first].day < lower) sum -= sorted[first++].value
    const count = last - first
    result.push({ day, count, value: count >= minimum ? sum / count : null })
  }
  return result
}
export function statistics(raw: Observation[], daily: Observation[], period: Period) {
  const selected = daily.filter((p) => p.day >= period.start && p.day <= period.end)
  const values = selected.map((p) => p.value).sort((a, b) => a - b),
    n = values.length
  const days = dayNumber(period.end) - dayNumber(period.start) + 1
  return {
    measurements: raw.filter((p) => p.day >= period.start && p.day <= period.end).length,
    days: n,
    calendarDays: days,
    missingDays: days - n,
    coverage: n / days,
    mean: n ? values.reduce((a, b) => a + b, 0) / n : null,
    median: n ? (values[Math.floor((n - 1) / 2)] + values[Math.floor(n / 2)]) / 2 : null,
    min: n ? values[0] : null,
    max: n ? values[n - 1] : null,
    change: n >= 2 ? selected[n - 1].value - selected[0].value : null,
  }
}
export function monthlyComparisons(
  raw: Observation[],
  daily: Observation[],
  period: Period,
  today: string,
) {
  const result = []
  let previous: {
    mean: number | null
    days: number
    calendarDays: number
    isFull: boolean
  } | null = null
  for (
    let month = Temporal.PlainDate.from(period.start).with({ day: 1 });
    month.toString() <= period.end;
    month = month.add({ months: 1 })
  ) {
    const monthStart = month.toString(),
      monthEnd = month.with({ day: month.daysInMonth }).toString()
    const start = monthStart < period.start ? period.start : monthStart
    const end = [monthEnd, period.end, today].sort()[0]
    const stats = statistics(raw, daily, { start, end })
    const isFull = start === monthStart && end === monthEnd
    // Product rule: comparisons need 50% coverage AND at least four days, full calendar months only.
    const enough = stats.days >= 4 && stats.coverage >= 0.5 && isFull
    const previousEnough =
      previous &&
      previous.days >= 4 &&
      previous.days / previous.calendarDays >= 0.5 &&
      previous.isFull
    result.push({
      month: monthStart.slice(0, 7),
      start,
      end,
      ...stats,
      isFull,
      delta:
        enough && previousEnough && stats.mean !== null && previous!.mean !== null
          ? stats.mean - previous!.mean
          : null,
    })
    previous = { ...stats, isFull }
  }
  return result
}
export function regression(points: Observation[]) {
  if (points.length < 2) return null
  const origin = dayNumber(points[0].day),
    xs = points.map((p) => dayNumber(p.day) - origin)
  const xMean = xs.reduce((a, b) => a + b, 0) / xs.length,
    yMean = points.reduce((s, p) => s + p.value, 0) / points.length
  let xx = 0,
    xy = 0,
    yy = 0
  points.forEach((p, i) => {
    xx += (xs[i] - xMean) ** 2
    xy += (xs[i] - xMean) * (p.value - yMean)
    yy += (p.value - yMean) ** 2
  })
  if (!xx) return null
  const slope = xy / xx
  const intercept = yMean - slope * xMean
  const residual = points.reduce(
    (sum, p, i) => sum + (p.value - (intercept + slope * xs[i])) ** 2,
    0,
  )
  const slopeError = points.length > 2 ? Math.sqrt(residual / (points.length - 2) / xx) : Infinity
  return {
    count: points.length,
    slope,
    weekly: slope * 7,
    monthly: slope * 30.4375,
    r2: yy ? Math.max(0, 1 - residual / yy) : 0,
    slopeError,
    span: xs[xs.length - 1] + 1,
  }
}

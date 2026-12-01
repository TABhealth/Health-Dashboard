import { Temporal } from '@js-temporal/polyfill'
import {
  calculateProgress,
  calculateWeeklyTargetProgress,
  type Activity,
  type Progress,
  type WeekTarget,
} from './engine.ts'

export type Period = 'day' | 'week' | 'month' | 'year'

/** Boundaries are calendar days, not UTC timestamps. */
export function periodBounds(
  date: string,
  period: Period,
  weekStartsOn: 0 | 1,
): { start: string; end: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new RangeError('Ungültiges Datum')
  const day = Temporal.PlainDate.from(date, { overflow: 'reject' })
  if (day.toString() !== date || (weekStartsOn !== 0 && weekStartsOn !== 1))
    throw new RangeError('Ungültiger Kalenderkontext')
  let start = day
  let end = day
  if (period === 'week') {
    start = day.subtract({ days: ((day.dayOfWeek % 7) - weekStartsOn + 7) % 7 })
    end = start.add({ days: 6 })
  } else if (period === 'month') {
    start = day.with({ day: 1 })
    end = start.add({ months: 1 }).subtract({ days: 1 })
  } else if (period === 'year') {
    start = day.with({ month: 1, day: 1 })
    end = start.add({ years: 1 }).subtract({ days: 1 })
  } else if (period !== 'day') throw new RangeError('Ungültiger Zeitraum')
  return { start: start.toString(), end: end.toString() }
}

export function progressForPeriod(
  activities: Activity[],
  input: {
    date: string
    today: string
    period: Period
    weekStartsOn: 0 | 1
    routineId?: string
    category?: string
  },
): Progress {
  const bounds = periodBounds(input.date, input.period, input.weekStartsOn)
  return calculateProgress(
    activities.filter(
      (item) =>
        (!input.routineId || item.routineId === input.routineId) &&
        (!input.category || item.category === input.category),
    ),
    { ...bounds, today: input.today },
  )
}

/** Inputs must represent the entire week, including a complete pause decision. */
export function progressForWeeklyTarget(
  target: WeekTarget | null,
  completions: { id: string; routineId: string; date: string }[],
  weekStartsOn: 0 | 1,
  today: string,
): Progress | null {
  return target ? calculateWeeklyTargetProgress(target, completions, weekStartsOn, today) : null
}

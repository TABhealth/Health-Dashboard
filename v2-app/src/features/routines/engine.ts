import { Temporal } from '@js-temporal/polyfill'

export type LocalDate = string
export type RoutineStatus = 'planned' | 'completed' | 'skipped' | 'moved' | 'paused'
export type Recurrence =
  | { kind: 'daily' }
  | { kind: 'weekdays'; weekdays: number[] }
  | { kind: 'interval_days' | 'interval_weeks'; interval: number }
  | { kind: 'monthly'; day: number }
  | { kind: 'weekly_target'; target: number }
export type RoutineVersion = {
  id: string
  routineId: string
  effectiveFrom: LocalDate
  endDate: LocalDate | null
  title: string
  category: string
  durationMinutes: number | null
  localTime: string | null
  dayPeriod: string | null
  recurrence: Recurrence
}
export type RoutineException = {
  routineId: string
  startsOn: LocalDate
  endsOn: LocalDate
  kind: 'rest' | 'illness' | 'holiday' | 'pause' | 'custom'
}
export type OneOffTask = { id: string; title: string; category: string; localDate: LocalDate }
export type Activity = {
  modulePath?: string | null
  automatic?: 'supplements' | 'strength' | 'mobility'
  instanceId?: string
  taskId?: string
  dailyTarget?: number
  executions?: number
  linkedCredit?: boolean
  revision?: number
  id: string
  routineId: string | null
  versionId: string | null
  date: LocalDate
  title: string
  category: string
  durationMinutes: number | null
  localTime: string | null
  dayPeriod: string | null
  status: RoutineStatus
  movedTo: LocalDate | null
  exception: RoutineException['kind'] | null
  timeResolution?:
    { state: 'resolved'; instant: string } | { state: 'invalid_local_time'; message: string }
}
export type WeekTarget = {
  routineId: string
  versionId: string
  weekStart: LocalDate
  target: number
  category: string
}
export type Plan = { activities: Activity[]; weeklyTargets: WeekTarget[] }

function parseDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new RangeError('Ungültiges lokales Datum')
  const parsed = Temporal.PlainDate.from(value, { overflow: 'reject' })
  if (parsed.toString() !== value) throw new RangeError('Ungültiges lokales Datum')
  return parsed
}
function weekStart(date: Temporal.PlainDate, startsOn: 0 | 1) {
  const sundayBased = date.dayOfWeek % 7
  return date.subtract({ days: (sundayBased - startsOn + 7) % 7 })
}
function validRule(rule: Recurrence) {
  if (
    rule.kind === 'weekdays' &&
    (!rule.weekdays.length || rule.weekdays.some((x) => !Number.isInteger(x) || x < 0 || x > 6))
  )
    throw new RangeError('Ungültige Wochentage')
  if (
    (rule.kind === 'interval_days' || rule.kind === 'interval_weeks') &&
    (!Number.isInteger(rule.interval) || rule.interval < 1 || rule.interval > 365)
  )
    throw new RangeError('Ungültiges Intervall')
  if (rule.kind === 'monthly' && (!Number.isInteger(rule.day) || rule.day < 1 || rule.day > 31))
    throw new RangeError('Ungültiger Monatstag')
  if (
    rule.kind === 'weekly_target' &&
    (!Number.isInteger(rule.target) || rule.target < 1 || rule.target > 7)
  )
    throw new RangeError('Ungültiges Wochenziel')
}
function occurs(
  date: Temporal.PlainDate,
  start: Temporal.PlainDate,
  rule: Recurrence,
  startsOn: 0 | 1,
) {
  const days = start.until(date, { largestUnit: 'days' }).days
  switch (rule.kind) {
    case 'daily':
      return true
    case 'weekdays':
      return rule.weekdays.includes(date.dayOfWeek % 7)
    case 'interval_days':
      return days % rule.interval === 0
    case 'interval_weeks':
      return (
        date.dayOfWeek === start.dayOfWeek &&
        weekStart(start, startsOn).until(weekStart(date, startsOn), { largestUnit: 'days' }).days %
          (rule.interval * 7) ===
          0
      )
    case 'monthly':
      return date.day === Math.min(rule.day, date.daysInMonth)
    case 'weekly_target':
      return false
  }
}

/** Local wall-clock times are never guessed across DST gaps or overlaps. */
export function resolveLocalTime(date: string, time: string, timezone: string): string {
  const day = parseDate(date)
  const clock = Temporal.PlainTime.from(time, { overflow: 'reject' })
  return day
    .toPlainDateTime(clock)
    .toZonedDateTime(timezone, { disambiguation: 'reject' })
    .toInstant()
    .toString()
}

export function calculatePlan(input: {
  start: LocalDate
  end: LocalDate
  weekStartsOn: 0 | 1
  versions: RoutineVersion[]
  exceptions: RoutineException[]
  tasks: OneOffTask[]
  archivedDates?: Record<string, LocalDate>
  timezone?: string
}): Plan {
  const start = parseDate(input.start),
    end = parseDate(input.end)
  const span = start.until(end, { largestUnit: 'days' }).days
  if (span < 0 || span > 3660)
    throw new RangeError('Zeitraum muss zwischen 1 und 3661 Tagen liegen')
  if (input.weekStartsOn !== 0 && input.weekStartsOn !== 1)
    throw new RangeError('Ungültiger Wochenbeginn')
  if (input.timezone !== undefined) {
    // Validate configuration once; a bad zone is not a per-activity DST issue.
    new Intl.DateTimeFormat('de-DE', { timeZone: input.timezone }).format(0)
  }
  const grouped = new Map<string, RoutineVersion[]>()
  for (const version of input.versions) {
    const first = parseDate(version.effectiveFrom)
    if (version.endDate && Temporal.PlainDate.compare(parseDate(version.endDate), first) < 0)
      throw new RangeError('Ungültiger Versionszeitraum')
    validRule(version.recurrence)
    const list = grouped.get(version.routineId) ?? []
    list.push(version)
    grouped.set(version.routineId, list)
  }
  for (const versions of grouped.values()) {
    versions.sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom))
    for (let i = 1; i < versions.length; i++) {
      const previous = versions[i - 1],
        current = versions[i]
      if (
        previous.effectiveFrom === current.effectiveFrom ||
        (previous.endDate && previous.endDate >= current.effectiveFrom)
      )
        throw new RangeError('Überlappende Routineversionen')
    }
  }
  for (const exception of input.exceptions)
    if (Temporal.PlainDate.compare(parseDate(exception.startsOn), parseDate(exception.endsOn)) > 0)
      throw new RangeError('Ungültiger Ausnahmezeitraum')
  for (let i = 0; i < input.exceptions.length; i++) {
    for (let j = i + 1; j < input.exceptions.length; j++) {
      const a = input.exceptions[i],
        b = input.exceptions[j]
      if (a.routineId === b.routineId && a.startsOn <= b.endsOn && b.startsOn <= a.endsOn)
        throw new RangeError('Überlappende Ausnahmen müssen zuerst aufgelöst werden')
    }
  }
  const activities: Activity[] = [],
    targets = new Map<string, WeekTarget>()
  for (let day = start; Temporal.PlainDate.compare(day, end) <= 0; day = day.add({ days: 1 })) {
    const date = day.toString()
    for (const [routineId, versions] of grouped) {
      if (input.archivedDates?.[routineId] && date >= input.archivedDates[routineId]) continue
      const version = versions.filter((entry) => entry.effectiveFrom <= date).at(-1)
      if (!version || (version.endDate && version.endDate < date)) continue
      const exception = input.exceptions.find(
        (entry) => entry.routineId === routineId && entry.startsOn <= date && date <= entry.endsOn,
      )
      if (version.recurrence.kind === 'weekly_target') {
        const week = weekStart(day, input.weekStartsOn).toString()
        if (
          [...targets.values()].some(
            (target) =>
              target.routineId === routineId &&
              target.weekStart === week &&
              target.versionId !== version.id,
          )
        )
          throw new RangeError(
            'Wochenziel-Versionen innerhalb derselben Woche sind noch nicht unterstützt',
          )
        if (!exception)
          targets.set(`${routineId}:${week}:${version.id}`, {
            routineId,
            versionId: version.id,
            weekStart: week,
            target: version.recurrence.target,
            category: version.category,
          })
      } else if (
        occurs(day, parseDate(version.effectiveFrom), version.recurrence, input.weekStartsOn)
      ) {
        if (exception?.kind === 'rest') continue
        let timeResolution: Activity['timeResolution']
        if (input.timezone && version.localTime) {
          try {
            timeResolution = {
              state: 'resolved',
              instant: resolveLocalTime(date, version.localTime, input.timezone),
            }
          } catch (error) {
            if (!(error instanceof RangeError)) throw error
            timeResolution = {
              state: 'invalid_local_time',
              message: 'Diese Ortszeit ist ungültig oder wegen der Zeitumstellung nicht eindeutig.',
            }
          }
        }
        activities.push({
          id: `${routineId}:${date}`,
          routineId,
          versionId: version.id,
          date,
          title: version.title,
          category: version.category,
          durationMinutes: version.durationMinutes,
          localTime: version.localTime,
          dayPeriod: version.dayPeriod,
          status: exception ? 'paused' : 'planned',
          movedTo: null,
          exception: exception?.kind ?? null,
          ...(timeResolution && { timeResolution }),
        })
      }
    }
  }
  for (const task of input.tasks) {
    parseDate(task.localDate)
    if (task.localDate >= input.start && task.localDate <= input.end)
      activities.push({
        id: `task:${task.id}`,
        routineId: null,
        versionId: null,
        date: task.localDate,
        title: task.title,
        category: task.category,
        durationMinutes: null,
        localTime: null,
        dayPeriod: null,
        status: 'planned',
        movedTo: null,
        exception: null,
      })
  }
  return {
    activities: activities.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)),
    weeklyTargets: [...targets.values()],
  }
}

export type Progress = {
  planned: number
  completed: number
  skipped: number
  paused: number
  open: number
  ratio: number | null
}
/** Future activities are excluded; moved activities are evaluated on their destination day. */
export function calculateProgress(
  activities: Activity[],
  range: { start: LocalDate; end: LocalDate; today: LocalDate },
): Progress {
  parseDate(range.start)
  parseDate(range.end)
  parseDate(range.today)
  if (range.start > range.end) throw new RangeError('Ungültiger Zeitraum')
  const unique = new Set<string>()
  const result: Progress = { planned: 0, completed: 0, skipped: 0, paused: 0, open: 0, ratio: null }
  for (const item of activities) {
    if (unique.has(item.id)) throw new Error('Doppelte Aktivität')
    unique.add(item.id)
    const date = item.status === 'moved' ? item.movedTo : item.date
    if (!date) throw new Error('Verschiebedatum fehlt')
    parseDate(date)
    if (date < range.start || date > range.end || date > range.today) continue
    if (item.status === 'paused') {
      result.paused++
      continue
    }
    result.planned++
    if (item.status === 'completed') result.completed++
    else if (item.status === 'skipped') result.skipped++
    else result.open++
  }
  result.ratio = result.planned ? result.completed / result.planned : null
  return result
}

/** Count unique recorded completions for an explicit, closed weekly target period. */
export function calculateWeeklyTargetProgress(
  target: WeekTarget,
  completions: { id: string; routineId: string; date: LocalDate }[],
  weekStartsOn: 0 | 1,
  today: LocalDate,
): Progress {
  const first = parseDate(target.weekStart)
  parseDate(today)
  if (weekStartsOn !== 0 && weekStartsOn !== 1) throw new RangeError('Ungültiger Wochenbeginn')
  if (!weekStart(first, weekStartsOn).equals(first)) throw new RangeError('Ungültiger Wochenanfang')
  if (!Number.isInteger(target.target) || target.target < 1 || target.target > 7)
    throw new RangeError('Ungültiges Wochenziel')
  const end = first.add({ days: 6 }).toString()
  const seen = new Set<string>()
  let count = 0
  for (const completion of completions) {
    parseDate(completion.date)
    if (seen.has(completion.id)) throw new Error('Doppelte Erfüllung')
    seen.add(completion.id)
    if (
      completion.routineId === target.routineId &&
      completion.date >= target.weekStart &&
      completion.date <= end &&
      completion.date <= today
    )
      count++
  }
  const completed = Math.min(count, target.target)
  return {
    planned: target.target,
    completed,
    skipped: 0,
    paused: 0,
    open: target.target - completed,
    ratio: completed / target.target,
  }
}

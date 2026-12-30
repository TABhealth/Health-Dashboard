import { categoryAt, type Change } from './category.ts'
import {
  latest as latestPrograms,
  mobilityPlan,
  type Data as MobilityData,
} from '../mobility/model.ts'
import {
  daysBetween,
  indexPlan,
  summary,
  type Snapshot as SupplementData,
} from '../supplements/model.ts'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Temporal } from '@js-temporal/polyfill'
import type { Database, TablesInsert, Tables } from '../../lib/database.types'
import {
  calculatePlan,
  resolveLocalTime,
  calculateProgress,
  calculateWeeklyTargetProgress,
  type Activity,
  type RoutineVersion,
  type Recurrence,
} from './engine.ts'
import { periodBounds, type Period } from './progress.ts'

type Functions = Database['public']['Functions']
export type StatusInput = Omit<
  Functions['health_os_v2_change_routine_status']['Args'],
  'p_instance_id' | 'p_task_id' | 'p_moved_to_date'
> & {
  p_instance_id: string | null
  p_task_id: string | null
  p_moved_to_date: string | null
}
export type RoutineServiceErrorCode =
  | 'auth'
  | 'invalid'
  | 'not_found'
  | 'network'
  | 'database'
  | 'conflict'
  | 'calendar'
  | 'historical_exception'
export type RoutineServiceError = { code: RoutineServiceErrorCode; message: string }
export type ServiceResult<T> = { ok: true; data: T } | { ok: false; error: RoutineServiceError }
type Failure = { code?: string; message?: string }

function classify(error: unknown): RoutineServiceError {
  const problem = error as Failure | null
  if (problem?.code === 'AUTH_REQUIRED')
    return { code: 'auth', message: 'Bitte melde dich erneut an.' }
  if (problem?.code === 'PGRST116' || problem?.code === 'P0002')
    return { code: 'not_found', message: 'Der Eintrag wurde nicht gefunden.' }
  if (problem?.code === '40001' || problem?.code === '23505')
    return {
      code: 'conflict',
      message: 'Die Daten wurden zwischenzeitlich geändert. Bitte lade sie erneut.',
    }
  if (problem?.message?.includes('Historical exception'))
    return {
      code: 'historical_exception',
      message: 'Vergangene Ausnahmen können derzeit nicht geändert werden.',
    }
  if (
    problem?.message?.includes('Timezone change') ||
    problem?.message?.includes('Week start change') ||
    problem?.message?.includes('Calendar settings')
  )
    return { code: 'calendar', message: 'Diese Kalenderänderung wird derzeit nicht unterstützt.' }
  if (problem?.code === '22023' || problem?.code === '23514')
    return {
      code: 'invalid',
      message: 'Die Eingaben oder der gewählte Zeitraum sind nicht zulässig.',
    }
  if (error instanceof TypeError || problem?.message?.includes('fetch'))
    return { code: 'network', message: 'Die lokale Verbindung ist fehlgeschlagen.' }
  return { code: 'database', message: 'Die Daten konnten nicht verarbeitet werden.' }
}

function validateRange(start: string, end: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end))
    throw { code: '22023' }
  try {
    const first = Temporal.PlainDate.from(start, { overflow: 'reject' })
    const last = Temporal.PlainDate.from(end, { overflow: 'reject' })
    const days = first.until(last, { largestUnit: 'day' }).days
    if (days < 0 || days > 3660) throw { code: '22023' }
  } catch {
    throw { code: '22023' }
  }
}

/** Supabase RLS remains authoritative. No cache or localStorage is used. */
export function createRoutineService(client: SupabaseClient<Database>) {
  async function load(uid: string, start: string, end: string) {
    validateRange(start, end)
    const { data: p, error: pe } = await client.from('profiles').select('*').eq('id', uid).single()
    const { data: s, error: se } = await client
      .from('user_settings')
      .select('*')
      .eq('user_id', uid)
      .single()
    if (pe || se) throw pe || se
    if (s.week_starts_on !== 0 && s.week_starts_on !== 1) throw { code: '22023' }
    const first = periodBounds(start, 'week', s.week_starts_on).start,
      last = periodBounds(end, 'week', s.week_starts_on).end
    // A logout can finish while the calendar settings are loading.
    if ((await client.auth.getSession()).data.session?.user.id !== uid)
      throw { code: 'AUTH_REQUIRED' }
    const [{ data, error }, supplements, mobility] = await Promise.all([
      client.rpc('health_os_v2_plan_snapshot', { p_start: first, p_end: last }),
      client.rpc('supplement_snapshot', { p_start: start, p_end: end }),
      client.rpc('mobility_snapshot', { p_start: start, p_end: end }),
    ])
    if (error) throw error
    type Snapshot = {
      categories?: Change[]
      definitions: Tables<'routine_definitions'>[]
      versions: Tables<'routine_versions'>[]
      instances: (Tables<'routine_instances'> & { effective_date: string })[]
      tasks: (Tables<'routine_tasks'> & { effective_date: string })[]
      events: Tables<'routine_status_events'>[]
      exceptions: {
        routine_id: string
        starts_on: string
        ends_on: string
        kind: 'rest' | 'illness' | 'holiday' | 'pause' | 'custom'
      }[]
    }
    const snap = data as unknown as Snapshot
    const categories = new Map<string, Change[]>()
    for (const c of snap.categories ?? []) {
      const group = categories.get(c.routine_id) ?? []
      group.push(c)
      categories.set(c.routine_id, group)
    }
    const versions: RoutineVersion[] = snap.versions.map((v) => {
      let recurrence: Recurrence
      switch (v.recurrence_kind) {
        case 'daily':
          recurrence = { kind: 'daily' }
          break
        case 'weekdays':
          recurrence = { kind: 'weekdays', weekdays: v.weekdays! }
          break
        case 'interval_days':
        case 'interval_weeks':
          recurrence = { kind: v.recurrence_kind, interval: v.interval_count! }
          break
        case 'monthly':
          recurrence = { kind: 'monthly', day: v.month_day! }
          break
        case 'weekly_target':
          recurrence = { kind: 'weekly_target', target: v.weekly_target! }
          break
        default:
          throw { code: '22023' }
      }
      return {
        id: v.id,
        routineId: v.routine_id,
        effectiveFrom: v.effective_from,
        endDate: v.end_date,
        title: v.title,
        category: v.category,
        durationMinutes: v.duration_minutes,
        localTime: v.local_time,
        dayPeriod: v.day_period,
        recurrence,
      }
    })
    const archivedDates = Object.fromEntries(
      snap.definitions
        .filter((d) => d.archived_at)
        .map((d) => [
          d.id,
          Temporal.Instant.from(d.archived_at!)
            .toZonedDateTimeISO(p.timezone)
            .toPlainDate()
            .toString(),
        ]),
    )
    const plan = calculatePlan({
      start: first,
      end: last,
      weekStartsOn: s.week_starts_on,
      timezone: p.timezone,
      versions,
      exceptions: snap.exceptions.map((e) => ({
        routineId: e.routine_id,
        startsOn: e.starts_on,
        endsOn: e.ends_on,
        kind: e.kind,
      })),
      tasks: [],
      archivedDates,
    })
    const items = new Map(plan.activities.map((a) => [a.id, a]))
    for (const i of snap.instances) {
      items.delete(`${i.routine_id}:${i.local_date}`)
      const v = versions.find((v) => v.id === i.version_id)
      if (!v) throw { code: 'P0002' }
      let timeResolution: Activity['timeResolution']
      if (v.localTime) {
        try {
          timeResolution = {
            state: 'resolved',
            instant: resolveLocalTime(i.local_date, v.localTime, i.timezone),
          }
        } catch {
          timeResolution = {
            state: 'invalid_local_time',
            message: 'Diese Ortszeit ist ungültig oder nicht eindeutig.',
          }
        }
      }
      const event = snap.events.find((e) => e.instance_id === i.id)
      items.set(i.id, {
        instanceId: i.id,
        executions: event?.executions ?? (event?.status === 'completed' ? 1 : 0),
        revision: event?.revision ?? 0,
        id: i.id,
        routineId: i.routine_id,
        versionId: i.version_id,
        date: i.effective_date,
        title: v.title,
        category: v.category,
        durationMinutes: v.durationMinutes,
        localTime: v.localTime,
        dayPeriod: v.dayPeriod,
        status: (event?.status ?? 'planned') as Activity['status'],
        movedTo: event?.status === 'moved' ? i.effective_date : null,
        exception: null,
        ...(timeResolution && { timeResolution }),
      })
    }
    for (const t of snap.tasks) {
      const event = snap.events.find((e) => e.task_id === t.id)
      items.set(t.id, {
        taskId: t.id,
        revision: event?.revision ?? 0,
        id: t.id,
        routineId: null,
        versionId: null,
        date: t.effective_date,
        title: t.title,
        category: 'tasks',
        durationMinutes: null,
        localTime: null,
        dayPeriod: null,
        status: (event?.status ?? 'planned') as Activity['status'],
        movedTo: event?.status === 'moved' ? t.effective_date : null,
        exception: null,
      })
    }
    const today = Temporal.Now.instant().toZonedDateTimeISO(p.timezone).toPlainDate().toString()
    if (supplements.error) throw supplements.error
    const entries = indexPlan(supplements.data as unknown as SupplementData)
    const supplementDays = new Map<string, ReturnType<typeof entries>>()
    for (const day of daysBetween(start, end)) {
      const rows = entries(day)
      if (!rows.length) continue
      supplementDays.set(day, rows)
      const counts = summary(rows)
      const id = 'supplements:' + day
      items.set(id, {
        id,
        date: day,
        title: 'Supplements',
        modulePath: '/supplements',
        automatic: 'supplements',
        routineId: null,
        versionId: null,
        category: 'Supplements',
        localTime: null,
        durationMinutes: null,
        dayPeriod: null,
        movedTo: null,
        exception: null,
        status:
          counts.taken === rows.length
            ? 'completed'
            : counts.skipped && !counts.open
              ? 'skipped'
              : 'planned',
      })
    }
    if (mobility.error) throw mobility.error
    const mobilityData = mobility.data as unknown as MobilityData
    const mobilityRows = mobilityPlan(mobilityData, start, end)
    const all: Activity[] = [...items.values(), ...mobilityRows]
    const paths = new Map(snap.versions.map((v) => [v.id, v]))
    for (const a of all)
      if (a.versionId) {
        const v = paths.get(a.versionId)
        if (v) a.category = categoryAt(v, a.date, categories.get(v.routine_id))
        a.modulePath = v?.module_path
        if (v && v.daily_target > 1) a.dailyTarget = v.daily_target
      }
    const linked = all.filter((a) => a.instanceId && (a.status === 'completed' || !!a.executions))
    for (let i = 0; i < linked.length; i += 100) {
      const chunk = linked.slice(i, i + 100)
      const links = await client
        .from('strength_routine_links')
        .select('instance_id')
        .eq('user_id', uid)
        .in(
          'instance_id',
          chunk.map((a) => a.instanceId!),
        )
      if (links.error) throw links.error
      for (const row of chunk)
        if (links.data.some((l) => l.instance_id === row.instanceId)) {
          if (row.dailyTarget) row.linkedCredit = true
          else row.automatic = 'strength'
          row.modulePath = '/krafttraining?ansicht=history'
        }
    }
    const activities = all
      .filter(
        (a) =>
          a.date >= start &&
          a.date <= end &&
          versions.find((v) => v.id === a.versionId)?.recurrence.kind !== 'weekly_target',
      )
      .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    const weeklyTargets = plan.weeklyTargets.map((target) => ({
      ...target,
      category: categoryAt(
        paths.get(target.versionId)!,
        [
          end,
          today < target.weekStart ? target.weekStart : today,
          Temporal.PlainDate.from(target.weekStart).add({ days: 6 }).toString(),
        ].sort()[0],
        categories.get(target.routineId),
      ),
      title: versions.find((v) => v.id === target.versionId)?.title,
      modulePath: paths.get(target.versionId)?.module_path,
      entries: all.filter(
        (a) =>
          a.routineId === target.routineId &&
          a.date >= target.weekStart &&
          a.date <= Temporal.PlainDate.from(target.weekStart).add({ days: 6 }).toString(),
      ),
      progress: calculateWeeklyTargetProgress(
        target,
        all
          .filter((a) => a.routineId === target.routineId && a.status === 'completed')
          .map((a) => ({ id: a.id, routineId: a.routineId!, date: a.date })),
        s.week_starts_on as 0 | 1,
        today,
      ),
    }))
    return {
      start,
      end,
      timezone: p.timezone,
      weekStartsOn: s.week_starts_on,
      activities,
      supplementDays,
      mobilitySessions: mobilityData.sessions.map(({ local_date, seconds }) => ({
        local_date,
        seconds,
      })),
      mobilityScheduled: latestPrograms(mobilityData.programs, end).some((p) => p.weekdays.length),
      weeklyTargets,
      days: Array.from(
        {
          length:
            Temporal.PlainDate.from(start).until(Temporal.PlainDate.from(end), {
              largestUnit: 'day',
            }).days + 1,
        },
        (_, i) => {
          const date = Temporal.PlainDate.from(start).add({ days: i }).toString()
          return {
            date,
            progress: calculateProgress(activities, { start: date, end: date, today }),
          }
        },
      ),
      upcoming: activities.filter((a) => a.status === 'planned' || a.status === 'moved'),
      completed: activities.filter((a) => a.status === 'completed'),
      paused: activities.filter((a) => a.status === 'paused'),
      skipped: activities.filter((a) => a.status === 'skipped'),
      errors: activities.filter((a) => a.timeResolution?.state === 'invalid_local_time'),
      future: activities.filter((a) => a.date > today),
      progress: calculateProgress(activities, { start, end, today }),
    }
  }
  async function run<T>(operation: (userId: string) => Promise<T>): Promise<ServiceResult<T>> {
    try {
      const { data, error } = await client.auth.getUser()
      if (error?.name === 'AuthSessionMissingError') throw { code: 'AUTH_REQUIRED' }
      if (error) throw error
      if (!data.user) throw { code: 'AUTH_REQUIRED' }
      return { ok: true, data: await operation(data.user.id) }
    } catch (error) {
      return { ok: false, error: classify(error) }
    }
  }
  return {
    createPauses: (routineIds: string[], start: string, end: string, kind: string) =>
      run(async () => {
        validateRange(start, end)
        const { data, error } = await client.rpc('health_os_v2_create_routine_pauses', {
          p_routine_ids: routineIds,
          p_start: start,
          p_end: end,
          p_kind: kind,
        })
        if (error) throw error
        return data
      }),
    catalog: () =>
      run(async (uid) => {
        const { data, error, count } = await client
          .from('routine_definitions')
          .select('*,routine_versions(*),routine_category_changes(*)', { count: 'exact' })
          .eq('user_id', uid)
          .order('created_at')
          .limit(1000)
        if (error) throw error
        if (count === null || count > data.length) throw { code: '22023' }
        const profile = await client.from('profiles').select('timezone').eq('id', uid).single()
        const settings = await client
          .from('user_settings')
          .select('week_starts_on')
          .eq('user_id', uid)
          .single()
        if (profile.error || settings.error) throw profile.error || settings.error
        return {
          routines: data,
          timezone: profile.data.timezone,
          weekStartsOn: settings.data.week_starts_on,
        }
      }),
    loadPlan: (start: string, end: string) => run((uid) => load(uid, start, end)),
    dayPlan: (date: string) => run((uid) => load(uid, date, date)),
    weekPlan: (date: string) =>
      run(async (uid) => {
        const { data, error } = await client
          .from('user_settings')
          .select('week_starts_on')
          .eq('user_id', uid)
          .single()
        if (error) throw error
        const range = periodBounds(date, 'week', data.week_starts_on as 0 | 1)
        return load(uid, range.start, range.end)
      }),
    progress: (date: string, period: Period, filter?: { routineId?: string; category?: string }) =>
      run(async (uid) => {
        const { data, error } = await client
          .from('user_settings')
          .select('week_starts_on')
          .eq('user_id', uid)
          .single()
        if (error) throw error
        const range = periodBounds(date, period, data.week_starts_on as 0 | 1)
        const plan = await load(uid, range.start, range.end)
        const today = Temporal.Now.instant()
          .toZonedDateTimeISO(plan.timezone)
          .toPlainDate()
          .toString()
        return {
          daily: calculateProgress(
            plan.activities.filter(
              (a) =>
                (!filter?.routineId || a.routineId === filter.routineId) &&
                (!filter?.category || a.category === filter.category),
            ),
            { ...range, today },
          ),
          weekly: plan.weeklyTargets.filter(
            (t) =>
              (!filter?.routineId || t.routineId === filter.routineId) &&
              (!filter?.category || t.category === filter.category),
          ),
        }
      }),
    recordWeeklyCompletion: (routineId: string, date: string, requestId: string) =>
      run(async () => {
        const { data, error } = await client.rpc('health_os_v2_record_weekly_completion', {
          p_routine_id: routineId,
          p_date: date,
          p_request_id: requestId,
        })
        if (error) throw error
        return data
      }),
    listRoutines: () =>
      run(async (uid) => {
        const { data, error, count } = await client
          .from('routine_definitions')
          .select('*', { count: 'exact' })
          .eq('user_id', uid)
          .order('created_at')
          .limit(1001)
        if (error) throw error
        if (count === null || count > data.length) throw { code: '22023' }
        return data
      }),
    createRoutine: (
      input: Functions['health_os_v2_create_routine']['Args'],
      modulePath?: string,
      dailyTarget = 1,
    ) =>
      run(async () => {
        const { data, error } =
          dailyTarget > 1
            ? await client.rpc('create_counted_routine', {
                ...input,
                p_daily_target: dailyTarget,
                p_module_path: modulePath ?? null,
              } as Functions['create_counted_routine']['Args'])
            : modulePath
              ? await client.rpc('create_linked_routine', { ...input, p_module_path: modulePath })
              : await client.rpc('health_os_v2_create_routine', input)
        if (error) throw error
        return data
      }),
    createVersion: (input: Omit<TablesInsert<'routine_versions'>, 'user_id'>) =>
      run(async (uid) => {
        const { data, error } = await client
          .from('routine_versions')
          .insert({ ...input, user_id: uid })
          .select()
          .single()
        if (error) throw error
        return data
      }),
    manageRoutine: (
      routine: Tables<'routine_definitions'> & {
        routine_versions: Tables<'routine_versions'>[]
        routine_category_changes: Change[]
      },
      command: { action: 'delete' } | { action: 'category'; category: string },
    ) =>
      run(async (uid) => {
        if (uid !== routine.user_id) throw { code: 'AUTH_REQUIRED' }
        const latest = [...routine.routine_versions].sort((a, b) =>
          b.effective_from.localeCompare(a.effective_from),
        )[0]
        const { error } = await client.rpc('manage_routine', {
          p_id: routine.id,
          p_updated: routine.updated_at,
          p_latest: latest.id,
          p_revision: Math.max(0, ...routine.routine_category_changes.map((c) => c.revision)),
          p_action: command.action,
          p_category: command.action === 'category' ? command.category : undefined,
        })
        if (error) throw error
      }),
    archiveRoutine: (id: string) =>
      run(async (uid) => {
        const { data, error } = await client
          .from('routine_definitions')
          .update({ is_active: false, archived_at: new Date().toISOString() })
          .eq('user_id', uid)
          .eq('id', id)
          .select()
          .single()
        if (error) throw error
        return data
      }),
    createTask: (input: Omit<TablesInsert<'routine_tasks'>, 'user_id'>) =>
      run(async (uid) => {
        const { data, error } = await client
          .from('routine_tasks')
          .insert({ ...input, user_id: uid })
          .select()
          .single()
        if (error) throw error
        return data
      }),
    listTasks: (start: string, end: string) =>
      run(async (uid) => {
        validateRange(start, end)
        const { data, error, count } = await client
          .from('routine_tasks')
          .select('*', { count: 'exact' })
          .eq('user_id', uid)
          .gte('local_date', start)
          .lte('local_date', end)
          .order('local_date')
          .limit(1001)
        if (error) throw error
        if (count === null || count > data.length) throw { code: '22023' }
        return data
      }),
    listVersions: (routineId: string, through: string) =>
      run(async (uid) => {
        validateRange(through, through)
        const { data, error, count } = await client
          .from('routine_versions')
          .select('*', { count: 'exact' })
          .eq('user_id', uid)
          .eq('routine_id', routineId)
          .lte('effective_from', through)
          .order('effective_from')
          .limit(1001)
        if (error) throw error
        if (count === null || count > data.length) throw { code: '22023' }
        return data
      }),
    listInstances: (start: string, end: string) =>
      run(async (uid) => {
        validateRange(start, end)
        const { data, error, count } = await client
          .from('routine_instances')
          .select('*', { count: 'exact' })
          .eq('user_id', uid)
          .gte('local_date', start)
          .lte('local_date', end)
          .order('local_date')
          .limit(1001)
        if (error) throw error
        if (count === null || count > data.length) throw { code: '22023' }
        return data
      }),
    listExceptions: (start: string, end: string) =>
      run(async (uid) => {
        validateRange(start, end)
        const { data, error, count } = await client
          .from('routine_current_exceptions')
          .select('*', { count: 'exact' })
          .eq('user_id', uid)
          .lte('starts_on', end)
          .gte('ends_on', start)
          .limit(1001)
        if (error) throw error
        if (count === null || count > data.length) throw { code: '22023' }
        return data
      }),
    listHistory: (
      target: { instanceId: string } | { taskId: string },
      start: string,
      end: string,
    ) =>
      run(async (uid) => {
        validateRange(start, end)
        let query = client
          .from('routine_status_events')
          .select('*', { count: 'exact' })
          .eq('user_id', uid)
          .gte('created_at', `${start}T00:00:00Z`)
          .lt('created_at', `${Temporal.PlainDate.from(end).add({ days: 1 })}T00:00:00Z`)
        query =
          'instanceId' in target
            ? query.eq('instance_id', target.instanceId)
            : query.eq('task_id', target.taskId)
        const { data, error, count } = await query.order('revision').limit(1001)
        if (error) throw error
        if (count === null || count > data.length) throw { code: '22023' }
        return data
      }),
    materialize: (input: Functions['health_os_v2_materialize_routine']['Args']) =>
      run(async () => {
        const { data, error } = await client.rpc('health_os_v2_materialize_routine', input)
        if (error) throw error
        return data
      }),
    changeStatus: (input: StatusInput) =>
      run(async () => {
        // PostgreSQL accepts NULL for these mutually exclusive arguments; generated RPC types omit nullability.
        const { data, error } = await client.rpc(
          'health_os_v2_change_routine_status',
          input as Functions['health_os_v2_change_routine_status']['Args'],
        )
        if (error) throw error
        return data
      }),
    createException: (
      input: Pick<
        TablesInsert<'routine_exceptions'>,
        'routine_id' | 'starts_on' | 'ends_on' | 'kind' | 'note'
      >,
    ) =>
      run(async (uid) => {
        const { data, error } = await client
          .from('routine_exceptions')
          .insert({ ...input, user_id: uid })
          .select()
          .single()
        if (error) throw error
        return data
      }),
    reviseException: (input: Functions['health_os_v2_revise_routine_exception']['Args']) =>
      run(async () => {
        const { data, error } = await client.rpc('health_os_v2_revise_routine_exception', input)
        if (error) throw error
        return data
      }),
  }
}

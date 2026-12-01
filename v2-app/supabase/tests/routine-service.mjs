import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { createRoutineService } from '../../src/features/routines/service.ts'
import { calculateProgress } from '../../src/features/routines/engine.ts'

const local = JSON.parse(
  execFileSync(
    process.execPath,
    ['node_modules/supabase/dist/supabase.js', 'status', '-o', 'json'],
    { encoding: 'utf8' },
  ),
)
const key = local.PUBLISHABLE_KEY || local.ANON_KEY
assert.ok(key)
const client = () =>
  createClient('http://127.0.0.1:54321', key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
async function signedIn() {
  const c = client(),
    email = `synthetic-service-${randomUUID()}@example.test`,
    password = `Synthetic-${randomUUID()}-9a!`
  const signup = await c.auth.signUp({ email, password })
  assert.ifError(signup.error)
  const login = await c.auth.signInWithPassword({ email, password })
  assert.ifError(login.error)
  return c
}
const a = await signedIn(),
  b = await signedIn()
const service = createRoutineService(a),
  other = createRoutineService(b)
const created = await service.createRoutine({
  p_effective_from: '2020-01-01',
  p_title: 'Synthetische Routine',
  p_category: 'Test',
  p_recurrence_kind: 'daily',
})
assert.equal(created.ok, true, JSON.stringify(created))
const routines = await service.listRoutines()
assert.equal(routines.ok, true)
assert.ok(routines.data.some((x) => x.id === created.data))
const foreign = await other.listRoutines()
assert.equal(foreign.ok, true)
assert.ok(!foreign.data.some((x) => x.id === created.data))
const versions = await service.listVersions(created.data, '2099-01-10')
assert.equal(versions.ok, true)
assert.equal(versions.data.length, 1)
const version = await a
  .from('routine_versions')
  .select('id')
  .eq('routine_id', created.data)
  .single()
assert.ifError(version.error)
const params = {
  p_routine_id: created.data,
  p_version_id: version.data.id,
  p_local_date: '2099-01-10',
  p_timezone: 'UTC',
  p_week_starts_on: 1,
}
const first = await service.materialize(params),
  again = await service.materialize(params)
assert.equal(first.ok, true, JSON.stringify(first))
assert.equal(again.ok, true)
assert.equal(first.data.id, again.data.id)
const action = {
  p_instance_id: first.data.id,
  p_task_id: null,
  p_status: 'completed',
  p_moved_to_date: null,
  p_expected_revision: 0,
  p_client_request_id: randomUUID(),
}
const done = await service.changeStatus(action)
assert.equal(done.ok, true, JSON.stringify(done))
const stale = await service.changeStatus({
  ...action,
  p_status: 'skipped',
  p_client_request_id: randomUUID(),
})
assert.equal(stale.ok, false)
assert.equal(stale.error.code, 'conflict')
const instances = await service.listInstances('2099-01-10', '2099-01-10')
assert.equal(instances.ok, true)
assert.equal(instances.data.length, 1)
const invalidRange = await service.listTasks('2000-01-01', '2099-01-01')
assert.equal(invalidRange.ok, false)
assert.equal(invalidRange.error.code, 'invalid')
const activity = {
  id: first.data.id,
  routineId: created.data,
  versionId: version.data.id,
  date: first.data.local_date,
  title: 'Synthetisch',
  category: 'Test',
  durationMinutes: null,
  localTime: null,
  dayPeriod: null,
  status: done.data.status,
  movedTo: null,
  exception: null,
}
const progress = calculateProgress([activity], {
  start: '2099-01-10',
  end: '2099-01-10',
  today: '2099-01-10',
})
assert.equal(progress.completed, 1)
assert.equal(progress.ratio, 1)
const denied = await other.materialize(params)
assert.equal(denied.ok, false)
const anonymous = await createRoutineService(client()).listRoutines()
assert.equal(anonymous.ok, false)
const today = new Date().toISOString().slice(0, 10)
const day = await service.dayPlan(today)
assert.equal(day.ok, true, JSON.stringify(day))
assert.ok(day.data.activities.find((x) => x.routineId === created.data))
const instance = await service.materialize({ ...params, p_local_date: today })
assert.equal(instance.ok, true, JSON.stringify(instance))
assert.equal(
  (
    await service.changeStatus({
      ...action,
      p_instance_id: instance.data.id,
      p_client_request_id: randomUUID(),
    })
  ).ok,
  true,
)
const reloaded = await service.dayPlan(today)
assert.equal(reloaded.ok, true, JSON.stringify(reloaded))
assert.equal(reloaded.data.completed.filter((x) => x.id === instance.data.id).length, 1)
const measured = await service.progress(today, 'day')
assert.equal(measured.ok, true, JSON.stringify(measured))
assert.equal(measured.data.daily.completed, 1)
const moved = await service.changeStatus({
  ...action,
  p_instance_id: first.data.id,
  p_status: 'moved',
  p_moved_to_date: '2100-01-04',
  p_expected_revision: 1,
  p_client_request_id: randomUUID(),
})
assert.equal(moved.ok, true, JSON.stringify(moved))
const origin = await service.weekPlan('2099-01-10'),
  destination = await service.weekPlan('2100-01-04')
assert.equal(origin.ok, true, JSON.stringify(origin))
assert.equal(destination.ok, true, JSON.stringify(destination))
assert.ok(!origin.data.activities.some((x) => x.id === first.data.id))
assert.equal(destination.data.activities.filter((x) => x.id === first.data.id).length, 1)
const correctedMove = await service.changeStatus({
  ...action,
  p_instance_id: first.data.id,
  p_status: 'completed',
  p_expected_revision: 2,
  p_client_request_id: randomUUID(),
})
assert.equal(correctedMove.ok, true, JSON.stringify(correctedMove))
const correctedDestination = await service.dayPlan('2100-01-04')
assert.equal(correctedDestination.ok, true, JSON.stringify(correctedDestination))
assert.equal(correctedDestination.data.completed.filter((x) => x.id === first.data.id).length, 1)
const pause = await service.createException({
  routine_id: created.data,
  starts_on: '2099-02-01',
  ends_on: '2099-02-03',
  kind: 'illness',
})
assert.equal(pause.ok, true, JSON.stringify(pause))
const pausedDay = await service.dayPlan('2099-02-02')
assert.equal(pausedDay.ok, true, JSON.stringify(pausedDay))
assert.equal(pausedDay.data.paused.length, 1)
const weekly = await service.createRoutine({
  p_effective_from: '2020-01-01',
  p_title: 'Synthetic weekly',
  p_category: 'Test',
  p_recurrence_kind: 'weekly_target',
  p_weekly_target: 3,
})
assert.equal(weekly.ok, true, JSON.stringify(weekly))
const completion = await service.recordWeeklyCompletion(weekly.data, today, randomUUID())
assert.equal(completion.ok, true, JSON.stringify(completion))
const week = await service.weekPlan(today)
assert.equal(week.ok, true, JSON.stringify(week))
assert.equal(week.data.weeklyTargets.find((x) => x.routineId === weekly.data).progress.completed, 1)
assert.ok(!week.data.activities.some((x) => x.routineId === weekly.data))
const isolated = await other.dayPlan(today)
assert.equal(isolated.ok, true, JSON.stringify(isolated))
assert.equal(isolated.data.activities.length, 0)
console.log(
  'Lokaler Service-Integrationstest: Routine, Materialisierung, Status, Konflikt, Isolation und Fortschritt bestanden.',
)

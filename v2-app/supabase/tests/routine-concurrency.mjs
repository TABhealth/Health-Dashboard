import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'

const base = 'http://127.0.0.1:54321'
const local = JSON.parse(
  execFileSync(
    process.execPath,
    ['node_modules/supabase/dist/supabase.js', 'status', '-o', 'json'],
    { encoding: 'utf8' },
  ),
)
const key = local.PUBLISHABLE_KEY || local.ANON_KEY
assert.ok(key)
async function request(path, { token, method = 'GET', body } = {}) {
  const headers = {
    apikey: key,
    'Content-Type': 'application/json',
    Prefer: 'return=representation',
  }
  if (token) headers.Authorization = `Bearer ${token}`
  const response = await fetch(base + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const raw = await response.text()
  return { status: response.status, data: raw ? JSON.parse(raw) : null }
}
async function user() {
  const email = `synthetic-routine-${randomUUID()}@example.test`
  const password = `Synthetic-${randomUUID()}-9a!`
  assert.ok(
    [200, 201].includes(
      (await request('/auth/v1/signup', { method: 'POST', body: { email, password } })).status,
    ),
  )
  const login = await request('/auth/v1/token?grant_type=password', {
    method: 'POST',
    body: { email, password },
  })
  assert.equal(login.status, 200)
  return { id: login.data.user.id, token: login.data.access_token }
}
const a = await user(),
  b = await user()
const routine = randomUUID(),
  version = randomUUID(),
  task = randomUUID()
async function insert(table, body) {
  const r = await request(`/rest/v1/${table}`, { method: 'POST', token: a.token, body })
  assert.ok(r.status < 300, `${table} setup: ${JSON.stringify(r.data)}`)
}
await insert('routine_definitions', { id: routine, user_id: a.id })
await insert('routine_versions', {
  id: version,
  user_id: a.id,
  routine_id: routine,
  effective_from: '2026-01-01',
  title: 'Synthetic',
  category: 'Test',
  recurrence_kind: 'daily',
})
await insert('routine_tasks', {
  id: task,
  user_id: a.id,
  title: 'Synthetic task',
  local_date: '2026-12-01',
  timezone: 'UTC',
})
const rpc = (name, body, token = a.token) =>
  request(`/rest/v1/rpc/${name}`, { method: 'POST', token, body })
const material = {
  p_routine_id: routine,
  p_version_id: version,
  p_local_date: '2026-12-01',
  p_timezone: 'UTC',
  p_week_starts_on: 1,
}
const materialize = (body = material, token = a.token) =>
  rpc('health_os_v2_materialize_routine', body, token)
const [m1, m2] = await Promise.all([materialize(), materialize()])
assert.equal(m1.status, 200, JSON.stringify(m1.data))
assert.equal(m2.status, 200, JSON.stringify(m2.data))
assert.equal(m1.data.id, m2.data.id, 'concurrent materialization must return the same instance')
assert.equal((await materialize()).data.id, m1.data.id)
assert.ok(
  (await materialize({ ...material, p_version_id: randomUUID(), p_local_date: '2026-12-02' }))
    .status >= 400,
)
assert.ok(
  (await materialize({ ...material, p_timezone: 'Europe/Berlin' })).status >= 400,
  'existing snapshots cannot be replaced',
)
assert.ok((await materialize(material, b.token)).status >= 400)
assert.ok((await materialize(material, '')).status >= 400)
const direct = await request('/rest/v1/routine_instances', {
  method: 'POST',
  token: a.token,
  body: {
    user_id: a.id,
    routine_id: routine,
    version_id: version,
    local_date: '2026-12-02',
    timezone: 'UTC',
    week_starts_on: 1,
  },
})
assert.ok(direct.status >= 400, 'direct instance insert must be denied')
const status = (body, token = a.token) => rpc('health_os_v2_change_routine_status', body, token)
const action = {
  p_instance_id: m1.data.id,
  p_task_id: null,
  p_status: 'completed',
  p_moved_to_date: null,
  p_expected_revision: 0,
  p_client_request_id: randomUUID(),
}
const [s1, s2] = await Promise.all([status(action), status(action)])
assert.equal(s1.status, 200, JSON.stringify(s1.data))
assert.equal(s2.status, 200, JSON.stringify(s2.data))
assert.equal(s1.data.id, s2.data.id)
assert.ok(
  (await status({ ...action, p_status: 'paused' })).status >= 400,
  'reused request id with a changed payload must fail',
)
const correctionA = {
  ...action,
  p_status: 'skipped',
  p_expected_revision: 1,
  p_client_request_id: randomUUID(),
}
const correctionB = {
  ...action,
  p_status: 'paused',
  p_expected_revision: 1,
  p_client_request_id: randomUUID(),
}
const concurrent = await Promise.all([status(correctionA), status(correctionB)])
assert.equal(concurrent.filter((x) => x.status === 200).length, 1)
assert.equal(
  concurrent.filter((x) => x.data?.code === '40001').length,
  1,
  JSON.stringify(concurrent),
)
assert.equal((await status({ ...action, p_client_request_id: randomUUID() })).data.code, '40001')
assert.ok(
  (await status({ ...action, p_expected_revision: 2, p_client_request_id: randomUUID() }, b.token))
    .status >= 400,
)
assert.ok(
  (await status({ ...action, p_expected_revision: 2, p_client_request_id: randomUUID() }, ''))
    .status >= 400,
)
const move = await status({
  ...action,
  p_status: 'moved',
  p_moved_to_date: '2026-12-03',
  p_expected_revision: 2,
  p_client_request_id: randomUUID(),
})
assert.equal(move.status, 200, JSON.stringify(move.data))
assert.equal(move.data.revision, 3)
const corrected = await status({
  ...action,
  p_expected_revision: 3,
  p_client_request_id: randomUUID(),
})
assert.equal(corrected.status, 200, JSON.stringify(corrected.data))
assert.equal(corrected.data.revision, 4)
const events = await request(
  `/rest/v1/routine_status_events?instance_id=eq.${m1.data.id}&order=revision`,
  { token: a.token },
)
assert.equal(events.status, 200)
assert.deepEqual(
  events.data.map((x) => x.revision),
  [1, 2, 3, 4],
)
assert.equal(events.data[2].moved_to_date, '2026-12-03')
const instances = await request(`/rest/v1/routine_instances?routine_id=eq.${routine}`, {
  token: a.token,
})
assert.equal(instances.data.length, 1)
assert.equal(instances.data[0].local_date, '2026-12-01')
assert.equal(
  (await request(`/rest/v1/routine_status_events?instance_id=eq.${m1.data.id}`, { token: b.token }))
    .data.length,
  0,
)
assert.ok(
  (
    await request('/rest/v1/routine_status_events', {
      method: 'POST',
      token: a.token,
      body: {
        user_id: a.id,
        instance_id: m1.data.id,
        status: 'completed',
        revision: 5,
        expected_revision: 4,
        client_request_id: randomUUID(),
      },
    })
  ).status >= 400,
)
assert.ok(
  (
    await request(`/rest/v1/routine_instances?id=eq.${m1.data.id}`, {
      method: 'PATCH',
      token: a.token,
      body: { local_date: '2026-12-04' },
    })
  ).status >= 400,
)
assert.ok(
  (
    await request(`/rest/v1/routine_tasks?id=eq.${task}`, {
      method: 'PATCH',
      token: a.token,
      body: { local_date: '2026-12-04' },
    })
  ).status >= 400,
)
const taskResult = await status({
  ...action,
  p_instance_id: null,
  p_task_id: task,
  p_status: 'moved',
  p_moved_to_date: '2026-12-02',
  p_expected_revision: 0,
  p_client_request_id: randomUUID(),
})
assert.equal(taskResult.status, 200, JSON.stringify(taskResult.data))
assert.ok(
  (
    await status({
      ...action,
      p_instance_id: null,
      p_task_id: task,
      p_status: 'moved',
      p_moved_to_date: '2026-12-01',
      p_expected_revision: 1,
      p_client_request_id: randomUUID(),
    })
  ).status >= 400,
)
const weeklyRoutine = randomUUID(),
  weeklyVersion = randomUUID()
await insert('routine_definitions', { id: weeklyRoutine, user_id: a.id })
await insert('routine_versions', {
  id: weeklyVersion,
  user_id: a.id,
  routine_id: weeklyRoutine,
  effective_from: '2026-01-01',
  title: 'Synthetic weekly goal',
  category: 'Test',
  recurrence_kind: 'weekly_target',
  weekly_target: 3,
})
assert.ok(
  (await materialize({ ...material, p_routine_id: weeklyRoutine, p_version_id: weeklyVersion }))
    .status >= 400,
  'weekly targets must not become daily obligations',
)
const monthlyRoutine = randomUUID(),
  monthlyVersion = randomUUID()
await insert('routine_definitions', { id: monthlyRoutine, user_id: a.id })
await insert('routine_versions', {
  id: monthlyVersion,
  user_id: a.id,
  routine_id: monthlyRoutine,
  effective_from: '2026-01-01',
  title: 'Synthetic monthly',
  category: 'Test',
  recurrence_kind: 'monthly',
  month_day: 31,
})
assert.ok(
  (
    await materialize({
      ...material,
      p_routine_id: monthlyRoutine,
      p_version_id: monthlyVersion,
      p_local_date: '2026-02-27',
    })
  ).status >= 400,
)
assert.equal(
  (
    await materialize({
      ...material,
      p_routine_id: monthlyRoutine,
      p_version_id: monthlyVersion,
      p_local_date: '2026-02-28',
    })
  ).status,
  200,
)
console.log(
  'Routine-Paralleltests bestanden: Materialisierung, Revisionen, Verschiebung, Isolation und direkte Zugriffe.',
)

const dailyId = randomUUID(),
  dailyVersion = randomUUID()
await insert('routine_definitions', { id: dailyId, user_id: a.id })
await insert('routine_versions', {
  id: dailyVersion,
  user_id: a.id,
  routine_id: dailyId,
  effective_from: '2026-01-01',
  title: 'Synthetic count',
  category: 'Sonstiges',
  recurrence_kind: 'daily',
  daily_target: 2,
})
const instance = await materialize({
  ...material,
  p_routine_id: dailyId,
  p_version_id: dailyVersion,
})
assert.equal(instance.status, 200)
const plus = () =>
  rpc('health_os_v2_change_routine_status', {
    p_instance_id: instance.data.id,
    p_task_id: null,
    p_status: 'completed',
    p_moved_to_date: null,
    p_expected_revision: 0,
    p_client_request_id: randomUUID(),
  })
const race = await Promise.all([plus(), plus()])
assert.equal(race.filter((r) => r.status === 200).length, 1)
assert.equal(race.find((r) => r.status === 200).data.executions, 1)
const tracker = {
  p_owner: a.id,
  p_id: randomUUID(),
  p_revision: 0,
  p_action: 'create_many',
  p_name: 'Test',
}
assert.ok((await rpc('edit_tracker', tracker)).status < 300)
const inc = () =>
  rpc('edit_tracker', { ...tracker, p_action: 'increment', p_day: '2026-03-29', p_revision: 1 })
assert.equal((await Promise.all([inc(), inc()])).filter((r) => r.status < 300).length, 1)

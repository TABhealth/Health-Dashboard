import '../../server/block-cloud-tests.mjs'
// Explicit V2-only cloud test. No database reset, migration or secret persistence.
// Reuses exactly two synthetic accounts and rotates their random test passwords.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { Temporal } from '@js-temporal/polyfill'
import { createRoutineService } from '../../src/features/routines/service.ts'
const ref = 'xdldkdhzybggvtvkvedt',
  base = `https://${ref}.supabase.co`
assert.equal(
  process.env.HEALTH_OS_CLOUD_TEST_APPROVED,
  ref,
  'Explicit cloud-test approval required',
)
assert.equal(readFileSync('supabase/.temp/project-ref', 'utf8').trim(), ref)
const raw = JSON.parse(
  execFileSync(
    process.execPath,
    [
      'node_modules/supabase/dist/supabase.js',
      'projects',
      'api-keys',
      `--remote=${ref}`,
      '--output-format',
      'json',
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
  ),
)
let publicKey, adminKey
function find(x) {
  if (!x || typeof x !== 'object') return
  if (x.type === 'publishable') publicKey = x.api_key
  if (x.name === 'service_role' && x.type === 'legacy') adminKey = x.api_key
  Object.values(x)
    .filter((v) => v && typeof v === 'object')
    .forEach(find)
}
find(raw)
assert.ok(publicKey?.startsWith('sb_publishable_'))
assert.ok(adminKey?.startsWith('eyJ'))
const settings = await (
  await fetch(base + '/auth/v1/settings', { headers: { apikey: publicKey } })
).json()
assert.equal(settings.disable_signup, true)
assert.equal(settings.external.anonymous_users, false)
assert.equal(settings.external.email, true)
const make = () =>
  createClient(base, publicKey, { auth: { persistSession: false, autoRefreshToken: false } })
const adminHeaders = {
  apikey: adminKey,
  Authorization: `Bearer ${adminKey}`,
  'Content-Type': 'application/json',
}
const existingResponse = await fetch(base + '/auth/v1/admin/users?page=1&per_page=100', {
  headers: adminHeaders,
})
assert.equal(existingResponse.status, 200)
const existing = (await existingResponse.json()).users
assert.ok(
  existing.length === 0 ||
    (existing.length === 2 &&
      existing.every((u) => /^synthetic-cloud-[ab]-[a-f0-9-]+@example\.test$/.test(u.email))),
  'Unexpected users: stop without mutation',
)
async function account(label) {
  const email = `synthetic-cloud-${label}-${randomUUID()}@example.test`,
    password = `Synthetic-${randomUUID()}-9a!`
  const prior = existing.find((u) => u.email.startsWith(`synthetic-cloud-${label}-`))
  const response = await fetch(base + '/auth/v1/admin/users' + (prior ? '/' + prior.id : ''), {
    method: prior ? 'PUT' : 'POST',
    headers: adminHeaders,
    body: JSON.stringify(prior ? { password } : { email, password, email_confirm: true }),
  })
  assert.equal(
    response.status,
    200,
    'Administrative account creation failed; no response body logged',
  )
  const c = make(),
    second = make()
  const login = { email: prior?.email || email, password }
  assert.ifError((await c.auth.signInWithPassword(login)).error)
  assert.ifError((await second.auth.signInWithPassword(login)).error)
  return { client: c, second, login }
}
const aa = await account('a'),
  bb = await account('b'),
  a = aa.client,
  b = bb.client,
  sa = createRoutineService(a),
  sa2 = createRoutineService(aa.second),
  sb = createRoutineService(b)
const aid = (await a.auth.getUser()).data.user.id,
  bid = (await b.auth.getUser()).data.user.id
async function own(table, column) {
  const own = await a.from(table).select('*').eq(column, aid)
  assert.ifError(own.error)
  assert.equal(own.data.length, 1)
  const foreign = await a.from(table).select('*').eq(column, bid)
  assert.ifError(foreign.error)
  assert.equal(foreign.data.length, 0)
  assert.ok((await make().from(table).select('*')).error)
}
await own('profiles', 'id')
await own('user_settings', 'user_id')
const args = {
  p_locale: 'de',
  p_timezone: 'Europe/Berlin',
  p_weight_unit: 'kg',
  p_distance_unit: 'km',
  p_volume_unit: 'ml',
  p_energy_unit: 'kcal',
  p_week_starts_on: 1,
}
assert.ifError((await a.rpc('health_os_v2_save_settings', args)).error)
assert.ok(
  (await a.rpc('health_os_v2_save_settings', { ...args, p_locale: 'en', p_weight_unit: 'invalid' }))
    .error,
)
assert.equal(
  (await a.from('profiles').select('locale').eq('id', aid).single()).data.locale,
  'de',
  'atomic rollback',
)
assert.ok((await a.from('profiles').delete().eq('id', aid)).error)
assert.equal(
  (await a.from('profiles').update({ locale: 'en' }).eq('id', bid).select()).data.length,
  0,
)
console.log('Cloud profiles, settings, anonymous access and owner isolation passed.')
const today = Temporal.Now.instant().toZonedDateTimeISO('Europe/Berlin').toPlainDate().toString()
const future = Temporal.PlainDate.from(today).add({ days: 14 }).toString()
const created = await sa.createRoutine({
  p_effective_from: today,
  p_title: 'Synthetische Cloudroutine',
  p_category: 'Test',
  p_recurrence_kind: 'daily',
})
assert.equal(created.ok, true, 'routine create')
const day = await sa.dayPlan(today)
assert.equal(day.ok, true, 'day plan')
const activity = day.data.activities.find((x) => x.routineId === created.data)
assert.ok(activity)
const material = {
  p_routine_id: created.data,
  p_version_id: activity.versionId,
  p_local_date: today,
  p_timezone: 'Europe/Berlin',
  p_week_starts_on: 1,
}
const [m1, m2] = await Promise.all([sa.materialize(material), sa2.materialize(material)])
assert.equal(m1.ok, true)
assert.equal(m2.ok, true)
assert.equal(m1.data.id, m2.data.id)
const action = {
  p_instance_id: m1.data.id,
  p_task_id: null,
  p_status: 'completed',
  p_moved_to_date: null,
  p_expected_revision: 0,
  p_client_request_id: randomUUID(),
}
assert.equal((await sa.changeStatus(action)).ok, true)
const [r1, r2] = await Promise.all([
  sa.changeStatus({
    ...action,
    p_status: 'skipped',
    p_expected_revision: 1,
    p_client_request_id: randomUUID(),
  }),
  sa2.changeStatus({
    ...action,
    p_status: 'paused',
    p_expected_revision: 1,
    p_client_request_id: randomUUID(),
  }),
])
assert.equal([r1, r2].filter((x) => x.ok).length, 1)
assert.equal([r1, r2].filter((x) => !x.ok && x.error.code === 'conflict').length, 1)
assert.equal((await sb.materialize(material)).ok, false)
assert.equal(
  (await a.from('routine_instances').update({ local_date: future }).eq('id', m1.data.id)).error !==
    null,
  true,
)
assert.ok(
  (
    await a
      .from('routine_status_events')
      .update({ status: 'planned' })
      .eq('instance_id', m1.data.id)
  ).error,
)
assert.equal((await sa.weekPlan(today)).ok, true)
const other = await sa.createRoutine({
  p_effective_from: today,
  p_title: 'Synthetische zweite Pausenroutine',
  p_category: 'Test',
  p_recurrence_kind: 'daily',
})
assert.equal(other.ok, true)
assert.equal(
  (await sa.createPauses([created.data, other.data], future, future, 'holiday')).ok,
  true,
)
const pausedPlan = await sa.dayPlan(future)
assert.equal(pausedPlan.ok, true)
assert.equal(
  pausedPlan.data.paused.filter((p) => [created.data, other.data].includes(p.routineId)).length,
  2,
)
assert.equal(
  (
    await sa.createException({
      routine_id: created.data,
      starts_on: today,
      ends_on: today,
      kind: 'illness',
    })
  ).ok,
  false,
)
const weekly = await sa.createRoutine({
  p_effective_from: today,
  p_title: 'Synthetisches Cloudwochenziel',
  p_category: 'Test',
  p_recurrence_kind: 'weekly_target',
  p_weekly_target: 3,
})
assert.equal(weekly.ok, true)
assert.equal((await sa.recordWeeklyCompletion(weekly.data, today, randomUUID())).ok, true)
const week = await sa.weekPlan(today)
assert.equal(week.ok, true)
assert.equal(week.data.weeklyTargets.find((x) => x.routineId === weekly.data).progress.completed, 1)
assert.equal((await sb.dayPlan(today)).data.activities.length, 0)
if (process.env.HEALTH_OS_CLOUD_BROWSER_TEST === '1') {
  const { chromium } = await import('@playwright/test')
  const server = spawn(
    process.execPath,
    [
      'node_modules/vite/bin/vite.js',
      '--host',
      '127.0.0.1',
      '--port',
      '5173',
      '--strictPort',
      '--mode',
      'cloud-test',
    ],
    { stdio: 'ignore', windowsHide: true },
  )
  let browser
  try {
    let ready = false
    for (let i = 0; i < 60; i++) {
      if (server.exitCode !== null)
        throw Error('Cloud-test Vite failed to start (port may be occupied)')
      try {
        ready = (await fetch('http://127.0.0.1:5173')).ok
      } catch {}
      if (ready) break
      await new Promise((r) => setTimeout(r, 500))
    }
    assert.ok(ready, 'Cloud-test Vite unavailable')
    browser = await chromium.launch({
      executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
      headless: true,
    })
    const page = await browser.newPage()
    await page.goto('http://127.0.0.1:5173/login')
    await page.getByLabel('E-Mail', { exact: true }).fill(aa.login.email)
    await page.getByLabel('Passwort', { exact: true }).fill(aa.login.password)
    await page.getByRole('button', { name: 'Anmelden', exact: true }).click()
    await page.waitForURL('http://127.0.0.1:5173/')
    await page.goto('http://127.0.0.1:5173/einstellungen')
    await page.getByRole('button', { name: 'Speichern', exact: true }).waitFor()
    assert.equal(await page.getByText('Konfiguration erforderlich', { exact: true }).count(), 0)
    await page.reload()
    await page.getByRole('button', { name: 'Speichern', exact: true }).waitFor()
    console.log(
      'Real local React cloud-test login, protected settings and restored session passed.',
    )
  } finally {
    await browser?.close()
    server.kill()
  }
}
assert.ifError((await a.auth.signOut()).error)
assert.ifError((await b.auth.signOut()).error)
assert.ifError((await aa.second.auth.signOut()).error)
assert.ifError((await bb.second.auth.signOut()).error)
console.log(
  'Cloud routine/service, parallel revisions, weekly target, pause and historical protection passed. Two synthetic accounts retained; no credentials persisted.',
)

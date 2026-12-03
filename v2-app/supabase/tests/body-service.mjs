import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { createBodyService } from '../../src/features/body/service.ts'
import { bmi } from '../../src/features/body/model.ts'
const local = JSON.parse(
  execFileSync(
    process.execPath,
    ['node_modules/supabase/dist/supabase.js', 'status', '-o', 'json'],
    { encoding: 'utf8' },
  ),
)
assert.equal(local.API_URL, 'http://127.0.0.1:54321')
const key = local.PUBLISHABLE_KEY || local.ANON_KEY
const make = () =>
  createClient(local.API_URL, key, { auth: { persistSession: false, autoRefreshToken: false } })
async function account() {
  const c = make()
  const result = await c.auth.signUp({
    email: `synthetic-body-${randomUUID()}@example.test`,
    password: `Synthetic-${randomUUID()}-9a!`,
  })
  assert.ifError(result.error)
  assert.ok(result.data.session)
  return c
}
const a = await account(),
  b = await account(),
  anon = make(),
  service = createBodyService(a, (await a.auth.getUser()).data.user.id),
  other = createBodyService(b)
const input = {
  p_measurement_id: randomUUID(),
  p_expected_revision: 0,
  p_client_request_id: randomUUID(),
  p_measured_at: '2026-01-01T23:30:00Z',
  p_timezone: 'Europe/Berlin',
  p_notes: 'Synthetische Messung',
  p_values: [{ metric_code: 'weight', value: 81, value_kind: 'measured' }],
}
const id = await service.saveMeasurement(input)
assert.equal(await service.saveMeasurement(input), id)
let state = await service.load()
assert.equal(state.current.length, 1)
assert.equal(state.current[0].local_date, '2026-01-02')
assert.equal(state.current[0].body_measurement_values.length, 1)
assert.equal((await other.load()).current.length, 0)
assert.ok((await anon.from('body_measurement_versions').select('*')).error)
assert.ok((await anon.rpc('health_os_v2_save_body_measurement', input)).error)
assert.ok((await a.from('body_measurement_versions').delete().eq('id', id)).error)
assert.ok(
  (await b.from('body_measurement_values').update({ value: 40 }).eq('version_id', id)).error,
)
assert.ok(
  (
    await b.from('body_measurement_versions').insert({
      measurement_id: randomUUID(),
      user_id: (await a.auth.getUser()).data.user.id,
      revision: 1,
      client_request_id: randomUUID(),
      measured_at: input.p_measured_at,
      timezone: 'UTC',
      local_date: '2026-01-01',
      source: 'manual',
    })
  ).error,
)
await assert.rejects(
  service.saveMeasurement({
    ...input,
    p_client_request_id: randomUUID(),
    p_expected_revision: 1,
    p_values: [
      ...input.p_values,
      { metric_code: 'water_percent', value: 101, value_kind: 'estimated' },
    ],
  }),
)
assert.equal((await service.load()).versions.length, 1)
await assert.rejects(
  service.saveMeasurement({
    ...input,
    p_values: [{ metric_code: 'weight', value: 82, value_kind: 'measured' }],
  }),
)
const corrected = {
  ...input,
  p_expected_revision: 1,
  p_client_request_id: randomUUID(),
  p_values: [
    { metric_code: 'weight', value: 82, value_kind: 'measured' },
    { metric_code: 'body_fat_percent', value: 0, value_kind: 'estimated' },
  ],
}
const concurrent = await Promise.allSettled([
  service.saveMeasurement(corrected),
  service.saveMeasurement({ ...corrected, p_client_request_id: randomUUID() }),
])
assert.equal(concurrent.filter((x) => x.status === 'fulfilled').length, 1)
state = await service.load()
assert.equal(state.versions.length, 2)
assert.equal(state.current.length, 1)
assert.equal(state.current[0].revision, 2)
const second = {
  ...input,
  p_measurement_id: randomUUID(),
  p_client_request_id: randomUUID(),
  p_measured_at: '2026-01-02T00:30:00Z',
}
await service.saveMeasurement(second)
assert.equal((await service.load()).current.length, 2)
const config = {
  p_expected_revision: 0,
  p_client_request_id: randomUUID(),
  p_height_cm: 180,
  p_height_valid_from: '2025-01-01T00:00:00Z',
  p_target_weight_kg: 90,
  p_start_date: '2026-01-01',
  p_target_date: '2027-01-01',
  p_baseline_weight_kg: 81,
}
const settingId = await service.saveSettings(config)
assert.equal(await service.saveSettings(config), settingId)
await assert.rejects(
  service.saveSettings({
    ...config,
    p_expected_revision: 1,
    p_client_request_id: randomUUID(),
    p_height_cm: 0,
  }),
)
state = await service.load()
assert.equal(state.settings.length, 1)
assert.equal(bmi(state.current[0], state.settings), 25)
await service.saveSettings({
  ...config,
  p_expected_revision: 1,
  p_client_request_id: randomUUID(),
  p_height_cm: 190,
  p_height_valid_from: '2026-02-01T00:00:00Z',
  p_target_weight_kg: 91,
})
state = await service.load()
assert.equal(bmi(state.current[0], state.settings), 25)
assert.equal(state.settings.length, 2)
await assert.rejects(
  other.saveMeasurement({
    ...input,
    p_expected_revision: 2,
    p_client_request_id: randomUUID(),
    p_values: [],
    p_delete: true,
  }),
)
assert.equal((await other.load()).versions.length, 0)
const deletion = {
  ...input,
  p_expected_revision: 2,
  p_client_request_id: randomUUID(),
  p_notes: '',
  p_values: [],
  p_delete: true,
}
await service.saveMeasurement(deletion)
await service.saveMeasurement(deletion)
state = await service.load()
assert.equal(state.current.length, 1)
assert.equal(state.versions.filter((x) => x.measurement_id === input.p_measurement_id).length, 3)
await assert.rejects(
  service.saveMeasurement({
    ...corrected,
    p_expected_revision: 3,
    p_client_request_id: randomUUID(),
  }),
)
assert.equal((await other.load()).settings.length, 0)
await a.auth.signOut()
await assert.rejects(service.load())
const bSession = (await b.auth.getSession()).data.session
assert.ifError(
  (
    await a.auth.setSession({
      access_token: bSession.access_token,
      refresh_token: bSession.refresh_token,
    })
  ).error,
)
await assert.rejects(
  service.saveMeasurement({
    ...input,
    p_measurement_id: randomUUID(),
    p_client_request_id: randomUUID(),
  }),
)
assert.equal((await other.load()).current.length, 0)
console.log(
  'Body service/API: creation, ownership, anonymous/direct-write denial, validation/rollback, retry, parallel conflict, same-day records, goal/height history, BMI, correction, deletion and logout passed. Synthetic local data only.',
)

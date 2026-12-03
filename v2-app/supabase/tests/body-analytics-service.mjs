import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { createBodyService } from '../../src/features/body/service.ts'
import { syntheticHistory } from '../../src/features/body/analytics/synthetic.ts'
import { analyzeBody } from '../../src/features/body/analytics/analyze.ts'
import { defaultWindow } from '../../src/features/body/analytics/prepare.ts'
const local = JSON.parse(
  execFileSync(
    process.execPath,
    ['node_modules/supabase/dist/supabase.js', 'status', '-o', 'json'],
    { encoding: 'utf8' },
  ),
)
assert.equal(local.API_URL, 'http://127.0.0.1:54321')
const make = () =>
  createClient(local.API_URL, local.PUBLISHABLE_KEY || local.ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
async function account() {
  const c = make()
  const result = await c.auth.signUp({
    email: `synthetic-analytics-${randomUUID()}@example.test`,
    password: `Synthetic-${randomUUID()}-9a!`,
  })
  assert.ifError(result.error)
  return c
}
const a = await account(),
  b = await account()
const fixture = syntheticHistory('2025-01-01', 550),
  service = createBodyService(a)
assert.ok(fixture.current.length > 500)
for (let offset = 0; offset < fixture.current.length; offset += 10)
  await Promise.all(
    fixture.current.slice(offset, offset + 10).map(async (m) => {
      const { error } = await a.rpc('health_os_v2_save_body_measurement', {
        p_measurement_id: m.measurement_id,
        p_expected_revision: 0,
        p_client_request_id: randomUUID(),
        p_measured_at: m.measured_at,
        p_timezone: m.timezone,
        p_notes: '',
        p_values: m.body_measurement_values.map((v) => ({
          metric_code: v.metric_code,
          value: v.value,
          value_kind: v.value_kind,
        })),
      })
      assert.ifError(error)
    }),
  )
const data = await service.load()
assert.equal(data.current.length, fixture.current.length)
assert.equal((await createBodyService(b).load()).current.length, 0)
const actual = analyzeBody(data, 'UTC', defaultWindow, { start: '2026-03-01', end: '2026-04-30' })
const expected = analyzeBody(fixture, 'UTC', defaultWindow, {
  start: '2026-03-01',
  end: '2026-04-30',
})
assert.equal(actual.stats.measurements, expected.stats.measurements)
assert.equal(actual.stats.days, expected.stats.days)
assert.ok(Math.abs(actual.stats.mean - expected.stats.mean) < 0.0001)
assert.equal(actual.seven[0].count, expected.seven[0].count)
assert.ok(actual.seven[0].value !== null)
const row = data.current[0]
assert.ifError(
  (
    await a.rpc('health_os_v2_save_body_measurement', {
      p_measurement_id: row.measurement_id,
      p_expected_revision: row.revision,
      p_client_request_id: randomUUID(),
      p_measured_at: row.measured_at,
      p_timezone: row.timezone,
      p_notes: '',
      p_values: [],
      p_delete: true,
    })
  ).error,
)
assert.equal((await service.load()).current.length, fixture.current.length - 1)
console.log(
  'Body analytics integration: more than 500 real local measurements, complete cursor pagination, multi-month daily selection, statistics, lookback, deletion and owner isolation passed. Public key/user sessions only.',
)

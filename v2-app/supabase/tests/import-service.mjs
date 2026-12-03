// Actual local API + loopback mock + PostgreSQL tests. Never accepts remote destinations.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { writeFileSync, mkdirSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { createBodyService } from '../../src/features/body/service.ts'
import { analyzeBody } from '../../src/features/body/analytics/analyze.ts'
import { defaultWindow, addDays, dayInZone } from '../../src/features/body/analytics/prepare.ts'
import { createMockWithingsAdapter } from '../../src/features/imports/mockAdapter.ts'
import { createLocalImportStore } from '../../src/features/imports/localStore.ts'
import { runImport } from '../../src/features/imports/engine.ts'
import { syntheticWithingsHistory } from '../../src/features/imports/synthetic.ts'
import { mapWithings } from '../../src/features/imports/withings.ts'
import { startImportMock } from './import-mock.mjs'

const config = JSON.parse(
  execFileSync(
    process.execPath,
    ['node_modules/supabase/dist/supabase.js', 'status', '-o', 'json'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  ),
)
assert.equal(config.API_URL, 'http://127.0.0.1:54321')
const publicKey = config.PUBLISHABLE_KEY || config.ANON_KEY,
  serverKey = config.SECRET_KEY || config.SERVICE_ROLE_KEY
const make = (key) =>
  createClient(config.API_URL, key, { auth: { persistSession: false, autoRefreshToken: false } })
const worker = make(serverKey),
  a = make(publicKey),
  b = make(publicKey),
  anon = make(publicKey)
const sql = (query) =>
  execFileSync(
    'docker',
    [
      'exec',
      '-i',
      'supabase_db_v2-app',
      'psql',
      '-XAt',
      '-v',
      'ON_ERROR_STOP=1',
      '-U',
      'postgres',
      '-d',
      'postgres',
    ],
    { input: query, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] },
  ).trim()
const existing = JSON.parse(sql("select coalesce(json_agg(id),'[]') from auth.users;"))
assert.ok(existing.every((id) => /^[a-f0-9-]{36}$/.test(id)))
function existingFingerprint() {
  if (!existing.length) return ''
  const ids = existing.map((id) => `'${id}'::uuid`).join(',')
  const tables = [
    'body_measurement_versions',
    'body_measurement_values',
    'body_setting_versions',
    'user_settings',
    'routine_definitions',
    'routine_versions',
    'routine_instances',
    'routine_tasks',
    'routine_status_events',
    'routine_exceptions',
    'routine_exception_revisions',
  ]
  const union = tables
    .map((t) => `select '${t}' t,to_jsonb(x)::text v from public.${t} x where user_id in (${ids})`)
    .join(' union all ')
  return sql(`select md5(coalesce(string_agg(t||v,E'\n' order by t,v),'')) from (${union}) x;`)
}
const before = existingFingerprint(),
  demo = process.argv.includes('--demo')
const email = `synthetic-import-${randomUUID()}@example.test`,
  password = `Synthetic-${randomUUID()}-9a!`
assert.ifError((await a.auth.signUp({ email, password })).error)
assert.ifError(
  (
    await b.auth.signUp({
      email: `synthetic-import-${randomUUID()}@example.test`,
      password: `Synthetic-${randomUUID()}-9a!`,
    })
  ).error,
)
const owner = (await a.auth.getUser()).data.user.id
async function rpc(name, args) {
  const result = await worker.rpc(name, args)
  assert.ifError(result.error)
  return result.data
}
const connection = await rpc('health_os_v2_import_connect_mock', {
  p_user_id: owner,
  p_provider_user_id: String(Date.now()),
})
const job = () =>
  rpc('health_os_v2_import_start', { p_connection_id: connection, p_request_id: randomUUID() })
const store = createLocalImportStore(serverKey),
  today = dayInZone(new Date().toISOString(), 'Europe/Berlin')
const groups = syntheticWithingsHistory(90, addDays(today, -1))
groups.splice(12, 1) // gap, no fabricated measurement
groups.push({ ...structuredClone(groups[20]), grpid: '20000', date: groups[20].date + 36000 }) // second same-day reading
groups.push({
  ...structuredClone(groups[30]),
  grpid: '30000',
  measures: [{ type: 6, value: 20, unit: 0 }],
}) // missing weight
groups[10].measures.push({ type: 226, value: 1700, unit: 0 }) // unconfirmed unit stays out
const mock = await startImportMock(groups),
  adapter = createMockWithingsAdapter(mock.origin),
  body = createBodyService(a, owner)
try {
  const id = await job()
  const starts = await Promise.all([job(), job()])
  assert.deepEqual(starts, [id, id])
  const leases = [randomUUID(), randomUUID()]
  const claims = await Promise.all(
    leases.map((p_lease) => worker.rpc('health_os_v2_import_claim', { p_job_id: id, p_lease })),
  )
  assert.equal(claims.filter((x) => !x.error).length, 1)
  // Release the successful claim without waiting, then exercise the normal engine.
  const winningLease = leases[claims.findIndex((x) => !x.error)]
  await rpc('health_os_v2_import_retry', {
    p_job_id: id,
    p_lease: winningLease,
    p_error: 'yield',
    p_delay: 0,
  })
  assert.equal((await runImport(store, adapter, id, { maxPages: 1 })).state, 'continued')
  assert.equal(
    Number(sql(`select cursor from imports_private.connections where id='${connection}'`)),
    0,
  )
  const first = (await body.load()).current.length
  assert.equal(first, 17)
  const restoredStore = createLocalImportStore(serverKey)
  while ((await runImport(restoredStore, adapter, id, { maxPages: 2 })).state === 'continued') {
    /* durable checkpoints */
  }
  const snapshot = await body.load()
  assert.equal(snapshot.current.length, 90)
  const status = (await a.rpc('health_os_v2_import_status')).data[0]
  assert.equal(status.state, 'review')
  assert.ok(status.review_count >= 2)
  const analysis = analyzeBody(snapshot, 'Europe/Berlin', defaultWindow, {
    start: addDays(today, -89),
    end: today,
  })
  assert.ok(analysis.endSeven.value !== null)
  assert.ok(analysis.endThirty.value !== null)
  assert.ok(analysis.series.find((x) => x.id === 'seven').points.length > 0)
  assert.ok(analysis.stats.days > 70)
  assert.equal((await createBodyService(b).load()).current.length, 0)
  assert.deepEqual((await b.rpc('health_os_v2_import_status')).data, [])
  assert.ok((await anon.rpc('health_os_v2_import_status')).error)
  assert.ok(
    (
      await a.rpc('health_os_v2_import_start', {
        p_connection_id: connection,
        p_request_id: randomUUID(),
      })
    ).error,
  )
  assert.ok(
    (
      await a.rpc('health_os_v2_import_connect_mock', {
        p_user_id: owner,
        p_provider_user_id: '999',
      })
    ).error,
  )
  assert.ok(
    (
      await a
        .from('body_measurement_versions')
        .update({ user_id: (await b.auth.getUser()).data.user.id })
        .eq('id', snapshot.current[0].id)
    ).error,
  )
  assert.ok((await anon.from('body_measurement_versions').select('*')).error)
  assert.ok(
    (await worker.from('body_measurement_versions').insert({})).error,
    'server API cannot insert around RPC',
  )
  // A manual measurement with identical time/value remains a different source.
  await body.saveMeasurement({
    p_measurement_id: randomUUID(),
    p_expected_revision: 0,
    p_client_request_id: randomUUID(),
    p_measured_at: snapshot.current[0].measured_at,
    p_timezone: 'Europe/Berlin',
    p_notes: 'Synthetischer Quellenvergleich',
    p_values: [
      {
        metric_code: 'weight',
        value: snapshot.current[0].body_measurement_values.find((v) => v.metric_code === 'weight')
          .value,
        value_kind: 'measured',
      },
    ],
  })
  assert.equal((await body.load()).current.length, 91)
  const repeated = await job()
  sql(`update imports_private.jobs set since_cursor=0 where id='${repeated}'`)
  await runImport(store, adapter, repeated, { maxPages: 10 })
  assert.equal((await body.load()).versions.length, 91, 'identical reimport creates no versions')
  const altered = groups[50]
  altered.measures[0].value += 500
  altered.modified = mock.control.watermark + 1
  mock.control.watermark++
  const correction = await job()
  await runImport(store, adapter, correction, { maxPages: 10 })
  const corrected = await body.load()
  assert.equal(corrected.versions.length, 92)
  assert.equal(corrected.current.length, 91)
  const matching = corrected.versions.filter((m) => m.external_id?.endsWith(':' + altered.grpid))
  assert.equal(matching.length, 2)
  assert.equal(new Set(matching.map((m) => m.measurement_id)).size, 1)
  const mapped = mapWithings({
    status: 0,
    body: {
      timezone: 'Europe/Berlin',
      updatetime: mock.control.watermark,
      more: 0,
      measuregrps: [groups[0]],
    },
  }).records[0]
  const retryJob = await job(),
    retryLease = randomUUID()
  await rpc('health_os_v2_import_claim', { p_job_id: retryJob, p_lease: retryLease })
  const args = {
    p_job_id: retryJob,
    p_lease: retryLease,
    p_revision: 0,
    p_offset: 0,
    p_next_offset: null,
    p_watermark: mock.control.watermark,
    p_records: [
      mapped,
      {
        ...mapped,
        external_id: '40000',
        values: [{ metric_code: 'weight', value: 1001, value_kind: 'measured' }],
      },
    ],
  }
  assert.ok((await worker.rpc('health_os_v2_import_page', args)).error)
  assert.equal(
    Number(sql(`select page_revision from imports_private.jobs where id='${retryJob}'`)),
    0,
  )
  assert.equal((await body.load()).versions.length, 92)
  await rpc('health_os_v2_import_page', { ...args, p_records: [mapped] })
  await rpc('health_os_v2_import_page', { ...args, p_records: [mapped] }) // lost commit acknowledgement retry
  assert.equal((await body.load()).versions.length, 92)
  const failedJob = await job()
  mock.control.failures.push(429)
  assert.equal((await runImport(store, adapter, failedJob, { jitter: () => 0 })).state, 'retry')
  assert.equal(
    Number(sql(`select next_offset from imports_private.jobs where id='${failedJob}'`)),
    0,
  )
  // Test clock only: move this test job's due time, never sleep or reset the database.
  sql(`update imports_private.jobs set next_attempt_at=now() where id='${failedJob}'`)
  assert.equal((await runImport(store, adapter, failedJob, { maxPages: 10 })).state, 'succeeded')
  const expiredJob = await job(),
    expiredLease = randomUUID(),
    replacementLease = randomUUID()
  await rpc('health_os_v2_import_claim', { p_job_id: expiredJob, p_lease: expiredLease })
  sql(
    `update imports_private.jobs set lease_until=now()-interval '1 second' where id='${expiredJob}'`,
  )
  await rpc('health_os_v2_import_claim', { p_job_id: expiredJob, p_lease: replacementLease })
  assert.ok(
    (
      await worker.rpc('health_os_v2_import_page', {
        ...args,
        p_job_id: expiredJob,
        p_lease: expiredLease,
        p_records: [mapped],
      })
    ).error,
    'expired worker must not commit',
  )
  await rpc('health_os_v2_import_retry', {
    p_job_id: expiredJob,
    p_lease: replacementLease,
    p_error: 'yield',
    p_delay: 0,
  })
  await runImport(createLocalImportStore(serverKey), adapter, expiredJob, { maxPages: 10 })
  // Validate normal existing goal calculations against imported weights, not a second formula.
  await body.saveSettings({
    p_expected_revision: 0,
    p_client_request_id: randomUUID(),
    p_height_cm: 180,
    p_height_valid_from: '2020-01-01T00:00:00Z',
    p_target_weight_kg: 88,
    p_start_date: addDays(today, -89),
    p_target_date: addDays(today, 365),
    p_baseline_weight_kg: 80,
  })
  const goalAnalysis = analyzeBody(await body.load(), 'Europe/Berlin', defaultWindow, {
    start: addDays(today, -89),
    end: today,
  })
  assert.ok(Number.isFinite(goalAnalysis.progress?.percent))
  assert.ok(goalAnalysis.forecast)
  if (demo) {
    mkdirSync('.tmp', { recursive: true })
    const path = `.tmp/import-demo-${owner}.json`
    writeFileSync(
      path,
      JSON.stringify(
        { apiUrl: config.API_URL, email, userId: owner, measurements: 91, manifest: path },
        null,
        2,
      ),
    )
    console.log(
      `Separates synthetisches lokales Importkonto: ${email}. Kennwort sicher über React-Passwortwiederherstellung und lokales Mailpit setzen. Manifest: ${path}`,
    )
  } else {
    const waiting = await job(),
      oldLease = randomUUID()
    await rpc('health_os_v2_import_claim', { p_job_id: waiting, p_lease: oldLease })
    await rpc('health_os_v2_import_disconnect', { p_connection_id: connection })
    assert.ok(
      (
        await worker.rpc('health_os_v2_import_page', {
          ...args,
          p_job_id: waiting,
          p_lease: oldLease,
          p_records: [mapped],
        })
      ).error,
    )
    assert.equal(
      (await body.load()).current.length,
      91,
      'disconnect preserves imported and manual history',
    )
  }
  assert.equal(existingFingerprint(), before, 'existing demo/body/routine data changed')
  console.log(
    'Local import integration passed: HTTP mock, pagination/resume, parallel lease/start, RLS A/B/anonymous, manual-source preservation, idempotency, corrections, rollback/checkpoint, rate-limit retry, existing analyses/goals and pre-existing-data fingerprint. No provider/cloud request.',
  )
} catch {
  console.error('Local import integration failed; credential and raw response details suppressed.')
  process.exitCode = 1
} finally {
  await mock.close()
}

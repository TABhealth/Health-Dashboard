// Local test-data utility only. Never imported by the application.
// Credentials stay in memory; the ignored manifest contains identifiers/counts only.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { syntheticHistory } from '../../src/features/body/analytics/synthetic.ts'
import {
  addDays,
  dayInZone,
  dayNumber,
  defaultWindow,
} from '../../src/features/body/analytics/prepare.ts'
import { analyzeBody } from '../../src/features/body/analytics/analyze.ts'
import { createBodyService } from '../../src/features/body/service.ts'

const apiUrl = 'http://127.0.0.1:54321',
  zone = 'Europe/Berlin'
const manifestPath = '.tmp/local-body-demo.json'
const mode = process.argv[2] ?? 'info'
let phase = 'initialization'
assert.ok(['create', 'password', 'info'].includes(mode), 'Use create, password or info')
const isDemoEmail = (email) => /^synthetic-body-demo-[a-z0-9-]+@example\.test$/.test(email)
function localConfig() {
  assert.ok(
    existsSync('supabase/config.jsonc') || existsSync('supabase/config.toml'),
    'Run in v2-app',
  )
  const config = JSON.parse(
    execFileSync(
      process.execPath,
      ['node_modules/supabase/dist/supabase.js', 'status', '-o', 'json'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    ),
  )
  assert.equal(config.API_URL, apiUrl)
  return config
}
const client = (key) =>
  createClient(apiUrl, key, { auth: { persistSession: false, autoRefreshToken: false } })
function manifest() {
  const data = JSON.parse(readFileSync(manifestPath, 'utf8'))
  assert.equal(data.apiUrl, apiUrl)
  assert.ok(isDemoEmail(data.email))
  assert.ok(data.userId)
  return data
}
function saveManifest(data) {
  mkdirSync('.tmp', { recursive: true })
  writeFileSync(manifestPath, JSON.stringify(data, null, 2) + '\n')
}
function fingerprintExisting(email) {
  assert.ok(isDemoEmail(email))
  const tables = [
    'user_settings',
    'routine_definitions',
    'routine_versions',
    'routine_instances',
    'routine_tasks',
    'routine_status_events',
    'routine_exceptions',
    'routine_exception_revisions',
    'body_measurement_versions',
    'body_measurement_values',
    'body_setting_versions',
  ]
  const ownerPredicate = (column) =>
    `${column} not in (select id from auth.users where email='${email}')`
  const parts = [
    `select 'auth' as t,to_jsonb(a)::text as payload from (select id,email,created_at,updated_at from auth.users where email<>'${email}') a`,
    `select 'profiles',to_jsonb(p)::text from public.profiles p where ${ownerPredicate('id')}`,
    ...tables.map(
      (table) =>
        `select '${table}',to_jsonb(p)::text from public.${table} p where ${ownerPredicate('user_id')}`,
    ),
  ]
  const sql = `select md5(coalesce(string_agg(t||payload,E'\\n' order by t,payload),'')) from (${parts.join(' union all ')}) checked;`
  return execFileSync(
    'docker',
    [
      'exec',
      'supabase_db_v2-app',
      'psql',
      '-X',
      '-At',
      '-v',
      'ON_ERROR_STOP=1',
      '-U',
      'postgres',
      '-d',
      'postgres',
      '-c',
      sql,
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  ).trim()
}
const round = (n) => Math.round(n * 10000) / 10000
async function create() {
  phase = 'local-configuration'
  assert.ok(!existsSync(manifestPath), 'Existing demo manifest: use info/password; never overwrite')
  const config = localConfig(),
    api = client(config.PUBLISHABLE_KEY || config.ANON_KEY)
  const today = dayInZone(new Date().toISOString(), zone),
    end = addDays(today, -1),
    start = addDays(end, -89)
  const email = `synthetic-body-demo-${today.replaceAll('-', '')}-${randomUUID().slice(0, 12)}@example.test`
  phase = 'read-only-existing-data-check'
  const before = fingerprintExisting(email)
  phase = 'synthetic-signup'
  const password = `Synthetic-${randomUUID()}-9a!`
  const signup = await api.auth.signUp({
    email,
    password,
    options: { data: { synthetic_demo: 'body-module-1-2-local' } },
  })
  if (signup.error)
    console.error(
      `Lokale Kontoanlage: ${signup.error.code ?? 'unknown'}; HTTP ${signup.error.status ?? 'unknown'}`,
    )
  assert.ifError(signup.error)
  assert.ok(signup.data.session)
  assert.ok(signup.data.user?.id)
  const userId = signup.data.user.id,
    service = createBodyService(api, userId)
  const data = { apiUrl, email, userId, zone, start, end, asOf: today, ready: false }
  saveManifest(data)
  phase = 'new-account-verification'
  const empty = await service.load()
  assert.equal(empty.versions.length, 0)
  assert.equal(empty.settings.length, 0)
  assert.ifError(
    (
      await api.rpc('health_os_v2_save_settings', {
        p_locale: 'de',
        p_timezone: zone,
        p_weight_unit: 'kg',
        p_distance_unit: 'km',
        p_volume_unit: 'ml',
        p_energy_unit: 'kcal',
        p_week_starts_on: 1,
      })
    ).error,
  )
  phase = 'synthetic-measurements'
  const fixture = syntheticHistory(start, 90, 0.025)
  for (const m of fixture.current) {
    const i = dayNumber(m.local_date) - dayNumber(start)
    const weight = round(
      m.body_measurement_values.find((v) => v.metric_code === 'weight').value +
        0.22 * Math.sin(i * 1.7),
    )
    const fat = round(18 + 0.3 * Math.sin(i / 8) - 0.002 * i),
      water = round(57 + 0.6 * Math.sin(i / 7))
    const candidates = [
      ['body_fat_percent', fat],
      ['fat_mass', (weight * fat) / 100],
      ['fat_free_mass', weight * (1 - fat / 100)],
      ['muscle_mass', 61 + 0.013 * i + 0.08 * Math.sin(i / 5)],
      ['bone_mass', 3.2 + 0.02 * Math.sin(i / 15)],
      ['water_percent', water],
      ['water_mass', (weight * water) / 100],
      ['visceral_fat_index', 6 + 0.15 * Math.sin(i / 10)],
      ['scale_heart_rate', Math.round(67 + 4 * Math.sin(i * 0.7))],
      ['basal_metabolic_rate', 1850 + 0.6 * i + 15 * Math.sin(i / 8)],
    ]
    const values = [
      { metric_code: 'weight', value: weight, value_kind: 'measured' },
      ...candidates.flatMap(([metric_code, value], index) =>
        (i + index) % 9 === 0
          ? []
          : [
              {
                metric_code,
                value: round(value),
                value_kind: metric_code === 'scale_heart_rate' ? 'measured' : 'estimated',
              },
            ],
      ),
    ]
    assert.ifError(
      (
        await api.rpc('health_os_v2_save_body_measurement', {
          p_measurement_id: m.measurement_id,
          p_expected_revision: 0,
          p_client_request_id: randomUUID(),
          p_measured_at: m.measured_at,
          p_timezone: zone,
          p_notes: 'SYNTHETISCHES DEMO · Modul 1.2 · keine echten Gesundheitsdaten',
          p_values: values,
        })
      ).error,
    )
  }
  const targetDate = addDays(today, 240)
  phase = 'synthetic-goal'
  await service.saveSettings({
    p_expected_revision: 0,
    p_client_request_id: randomUUID(),
    p_height_cm: 180,
    p_height_valid_from: `${start}T00:00:00Z`,
    p_target_weight_kg: 88,
    p_start_date: start,
    p_target_date: targetDate,
    p_baseline_weight_kg: 80,
  })
  phase = 'analysis-verification'
  const snapshot = await service.load()
  assert.equal(snapshot.current.length, fixture.current.length)
  const analysis = analyzeBody(snapshot, zone, defaultWindow, {
    start: addDays(today, -89),
    end: today,
  })
  const full = analyzeBody(snapshot, zone, defaultWindow, { start, end })
  assert.ok(analysis.endSeven.value !== null)
  assert.ok(analysis.endThirty.value !== null)
  assert.ok(analysis.progress?.goal.target_weight_kg === 88)
  assert.ok(analysis.forecast.date)
  for (const metric of [
    'weight',
    ...[
      'body_fat_percent',
      'fat_mass',
      'fat_free_mass',
      'muscle_mass',
      'bone_mass',
      'water_percent',
      'water_mass',
      'visceral_fat_index',
      'scale_heart_rate',
      'basal_metabolic_rate',
    ],
    'bmi',
  ])
    assert.ok(
      analyzeBody(snapshot, zone, defaultWindow, { start, end }, metric).stats.measurements > 0,
    )
  const anonymous = client(config.PUBLISHABLE_KEY || config.ANON_KEY)
  assert.ok(
    (await anonymous.from('body_measurement_versions').select('id').eq('user_id', userId)).error,
  )
  // Verify genuine password login without retaining the bootstrap password/session.
  await api.auth.signOut({ scope: 'local' })
  assert.ifError((await api.auth.signInWithPassword({ email, password })).error)
  assert.equal((await api.auth.getUser()).data.user.id, userId)
  const existingUnchanged = fingerprintExisting(email) === before
  assert.ok(existingUnchanged, 'Existing data changed; do not assume completion')
  const report = {
    ...data,
    ready: true,
    targetDate,
    measurements: snapshot.current.length,
    days: full.stats.days,
    gaps: 90 - full.stats.days,
    extraMeasurements: snapshot.current.length - full.stats.days,
    latestWeight: analysis.latest.value,
    trend7: analysis.endSeven.value,
    trend7Days: analysis.endSeven.count,
    trend30: analysis.endThirty.value,
    trend30Days: analysis.endThirty.count,
    progressPercent: analysis.progress.percent,
    weeklyRate: analysis.rate.weekly,
    forecast: analysis.forecast.date,
    existingUnchanged,
    anonymousDenied: true,
    passwordLoginVerified: true,
  }
  saveManifest(report)
  await api.auth.signOut({ scope: 'local' })
  console.log(JSON.stringify(report, null, 2))
  console.log(
    'Demo bereit. Eigenes Passwort unsichtbar setzen: node supabase/tests/local-body-demo.mjs password',
  )
}
async function hiddenPassword(prompt) {
  assert.ok(process.stdin.isTTY && process.stdout.isTTY, 'Interactive terminal required')
  process.stdout.write(prompt)
  process.stdin.setRawMode(true)
  process.stdin.resume()
  return new Promise((resolve, reject) => {
    let value = ''
    const cleanup = () => {
      process.stdin.off('data', onData)
      process.stdin.setRawMode(false)
      process.stdin.pause()
      process.stdout.write('\n')
    }
    const onData = (chunk) => {
      for (const char of chunk.toString('utf8')) {
        if (char === '\u0003') {
          cleanup()
          reject(Error('Cancelled'))
          return
        }
        if (char === '\r' || char === '\n') {
          cleanup()
          resolve(value)
          return
        }
        if (char === '\u007f' || char === '\b') value = value.slice(0, -1)
        else if (char >= ' ' && char !== '\u001b') value += char
      }
    }
    process.stdin.on('data', onData)
  })
}
async function setPassword() {
  const demo = manifest()
  assert.equal(demo.ready, true)
  const config = localConfig(),
    key = config.SERVICE_ROLE_KEY || config.SECRET_KEY
  assert.ok(key, 'Local administrative key unavailable')
  const admin = client(key),
    result = await admin.auth.admin.getUserById(demo.userId)
  assert.ifError(result.error)
  assert.equal(result.data.user.email, demo.email)
  assert.equal(result.data.user.user_metadata.synthetic_demo, 'body-module-1-2-local')
  console.log(`Ausschliesslich lokales Demo-Konto: ${demo.email}`)
  const password = await hiddenPassword(
    'Eigenes Demo-Passwort, mindestens 16 Zeichen (unsichtbar): ',
  )
  assert.ok(password.length >= 16)
  assert.ok(Buffer.byteLength(password, 'utf8') <= 72, 'Use a password of at most 72 UTF-8 bytes')
  assert.equal(password, await hiddenPassword('Demo-Passwort wiederholen (unsichtbar): '))
  assert.ifError((await admin.auth.admin.updateUserById(demo.userId, { password })).error)
  const api = client(config.PUBLISHABLE_KEY || config.ANON_KEY)
  assert.ifError((await api.auth.signInWithPassword({ email: demo.email, password })).error)
  assert.equal((await api.auth.getUser()).data.user.id, demo.userId)
  await api.auth.signOut({ scope: 'local' })
  console.log(
    'Passwort gesetzt und lokale Anmeldung geprueft. Browser: http://127.0.0.1:5173/koerper',
  )
}
try {
  if (mode === 'create') await create()
  else if (mode === 'password') await setPassword()
  else console.log(JSON.stringify(manifest(), null, 2))
} catch (error) {
  console.error(`Abbruchphase: ${phase}; Fehlerklasse: ${error?.code ?? error?.name ?? 'unknown'}`)
  console.error(
    'Nicht abgeschlossen. Lokalen Stack, Arbeitsordner, Demo-Manifest und Eingaben pruefen. Keine Zugangsdaten protokolliert. Eventuell bereits angelegte Demo-Daten bleiben erhalten; bestehende Konten werden nicht geloescht oder zurueckgesetzt.',
  )
  process.exitCode = 1
}

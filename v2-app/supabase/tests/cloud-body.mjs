import '../../server/block-cloud-tests.mjs'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { chromium, expect } from '@playwright/test'
import { createBodyService } from '../../src/features/body/service.ts'

// Explicit synthetic V2-only deployment acceptance. Never rotate existing passwords.
const ref = 'xdldkdhzybggvtvkvedt'
const base = `https://${ref}.supabase.co`
const app = 'https://health-os-v2.vercel.app'
assert.equal(process.env.HEALTH_OS_CLOUD_BODY_APPROVED, ref, 'Explicit V2 test approval required')
assert.equal(readFileSync('supabase/.temp/project-ref', 'utf8').trim(), ref)
const keys = JSON.parse(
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
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  ),
)
let publicKey, adminKey
function find(value) {
  if (!value || typeof value !== 'object') return
  if (value.type === 'publishable') publicKey = value.api_key
  if (value.name === 'service_role' && value.type === 'legacy') adminKey = value.api_key
  Object.values(value)
    .filter((v) => v && typeof v === 'object')
    .forEach(find)
}
find(keys)
assert.ok(publicKey?.startsWith('sb_publishable_') && adminKey?.startsWith('eyJ'))
const make = () =>
  createClient(base, publicKey, { auth: { persistSession: false, autoRefreshToken: false } })
// Admin key is used only for creating/deleting these new synthetic Auth accounts.
const admin = createClient(base, adminKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})
const accounts = [],
  paths = [],
  clients = []
let browser
let phase = 'preflight'
try {
  const settings = await (
    await fetch(base + '/auth/v1/settings', { headers: { apikey: publicKey } })
  ).json()
  assert.equal(settings.disable_signup, true)
  assert.equal(settings.external.anonymous_users, false)
  const landing = await fetch(app + '/koerper')
  assert.equal(landing.status, 200)
  const csp = landing.headers.get('content-security-policy')
  assert.ok(csp?.includes('blob:') && csp.includes("form-action 'self'"))
  assert.ok(!csp.includes('withings.com') && !csp.includes('fbloupbbyyfecgxognrt'))
  for (const header of ['strict-transport-security', 'x-content-type-options', 'x-frame-options'])
    assert.ok(landing.headers.get(header))
  phase = 'synthetic account creation'
  for (let n = 0; n < 2; n++) {
    const email = `synthetic-cloud-body-${randomUUID()}@example.test`
    const password = `Synthetic-${randomUUID()}-9a!`
    const result = await admin.auth.admin.createUser({ email, password, email_confirm: true })
    assert.ok(!result.error && result.data.user, 'New synthetic account creation')
    accounts.push({ id: result.data.user.id, email, password })
    const client = make()
    clients.push(client)
    assert.ok(
      !(await client.auth.signInWithPassword({ email, password })).error,
      'Synthetic sign-in',
    )
  }
  const [a, b] = clients
  const anon = make()
  clients.push(anon)
  const owner = accounts[0].id
  phase = 'body and tape RLS / RPC'
  const body = createBodyService(a, owner)
  const measurement = {
    p_measurement_id: randomUUID(),
    p_expected_revision: 0,
    p_client_request_id: randomUUID(),
    p_measured_at: '2026-01-01T10:00:00Z',
    p_timezone: 'Europe/Berlin',
    p_notes: 'Synthetische Cloud-Abnahme',
    p_values: [{ metric_code: 'weight', value: 81, value_kind: 'measured' }],
  }
  const id = await body.saveMeasurement(measurement)
  assert.equal(await body.saveMeasurement(measurement), id)
  assert.equal((await body.load()).current.length, 1)
  assert.equal((await createBodyService(b).load()).current.length, 0)
  assert.ok((await anon.rpc('health_os_v2_save_body_measurement', measurement)).error)
  const tape = {
    p_id: randomUUID(),
    p_revision: 0,
    p_date: '2026-01-01',
    p_cm: 82,
    p_preset: 'waist',
    p_point: null,
    p_timezone: 'Europe/Berlin',
  }
  assert.ok(!(await a.rpc('health_os_v2_save_tape_entry', tape)).error)
  assert.ok(!(await a.rpc('health_os_v2_save_tape_entry', tape)).error)
  assert.ok(
    (await a.rpc('health_os_v2_save_tape_entry', { ...tape, p_revision: 1, p_cm: 501 })).error,
  )
  assert.equal(
    (await a.from('body_tape_entries').select('cm').eq('id', tape.p_id).single()).data.cm,
    82,
  )
  assert.ok(
    (await b.rpc('health_os_v2_save_tape_entry', { ...tape, p_revision: 1, p_cm: 40 })).error,
  )
  assert.equal((await b.from('body_tape_entries').select('*').eq('id', tape.p_id)).data.length, 0)
  assert.ok((await anon.from('body_tape_entries').select('*')).error)
  assert.ok((await a.from('body_tape_entries').update({ cm: 40 }).eq('id', tape.p_id)).error)
  assert.ok((await anon.rpc('health_os_v2_create_tape_routine', { p_month_day: 12 })).error)
  const routine = await a.rpc('health_os_v2_create_tape_routine', { p_month_day: 12 })
  assert.ok(!routine.error && routine.data)
  assert.equal(
    (await a.rpc('health_os_v2_create_tape_routine', { p_month_day: 12 })).data,
    routine.data,
  )
  for (const client of [a, b, anon]) {
    assert.ok(
      (
        await client.rpc('health_os_v2_oauth', {
          p_op: 'status',
          p_user: owner,
          p_session: randomUUID(),
          p_data: {},
        })
      ).error,
    )
    assert.ok(
      (
        await client.rpc('health_os_v2_demo_oauth', {
          p_op: 'status',
          p_user: owner,
          p_session: randomUUID(),
          p_data: {},
          p_registration: 'a'.repeat(64),
        })
      ).error,
    )
  }
  console.log(
    'PASS cloud body/tape atomic writes, retries, rollback, owner isolation, anonymous/direct-write denial, monthly routine, OAuth RPC boundary',
  )
  phase = 'browser and private Storage'
  browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  })
  const context = await browser.newContext()
  const page = await context.newPage()
  page.setDefaultTimeout(20000)
  const errors = [],
    forbidden = []
  page.on('pageerror', () => errors.push('runtime'))
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (![app, base].includes(url.origin) || url.pathname.startsWith('/functions/v1/')) {
      forbidden.push(url.origin + url.pathname)
      return route.abort()
    }
    return route.continue()
  })
  await page.goto(app + '/koerper')
  await expect(page.getByRole('button', { name: 'Anmelden', exact: true })).toBeVisible()
  await page.getByLabel('E-Mail', { exact: true }).fill(accounts[0].email)
  await page.getByLabel('Passwort', { exact: true }).fill(accounts[0].password)
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click()
  await page.waitForURL((url) => url.pathname !== '/login')
  await page.goto(app + '/koerper?ansicht=masse')
  await expect(page.getByRole('img', { name: /Taille im Zeitverlauf/ })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('img', { name: /Taille im Zeitverlauf/ })).toBeVisible()
  await page.goto(app + '/einstellungen')
  await expect(page.getByRole('heading', { name: /Einstellungen/ }).first()).toBeVisible()
  await expect(page.getByText('Withings', { exact: true })).toHaveCount(0)
  await page.goto(app + '/koerper?ansicht=fotos')
  await expect(page.getByText('Noch keine Fotos für diesen Monat.')).toBeVisible()
  const input = Buffer.from(
    await page.evaluate(() => {
      const canvas = document.createElement('canvas')
      canvas.width = 2200
      canvas.height = 1200
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#087f78'
      ctx.fillRect(0, 0, 2200, 1200)
      return canvas.toDataURL('image/jpeg', 0.95).split(',')[1]
    }),
    'base64',
  )
  for (const month of ['2025-11', '2025-10']) {
    paths.push(`${owner}/${month}/front.jpg`)
    await page.getByRole('button', { name: 'Foto hinzufügen' }).click()
    await page.getByLabel('Monat für Upload').fill(month)
    await page
      .getByLabel('Bilddatei')
      .setInputFiles({ name: 'synthetic.jpg', mimeType: 'image/jpeg', buffer: input })
    await page.getByRole('button', { name: 'Privat speichern' }).click()
    await expect(page.getByText('Foto gespeichert.', { exact: true })).toBeVisible()
  }
  const store = (client) => client.storage.from('body-progress-photos')
  const key = paths[0]
  const downloaded = await store(a).download(key)
  assert.ok(!downloaded.error && downloaded.data.size <= 300000)
  const bytes = Buffer.from(await downloaded.data.arrayBuffer())
  assert.ok(!bytes.includes(Buffer.from('Exif\0\0')))
  for (const client of [b, anon]) {
    assert.ok((await store(client).download(key)).error)
    assert.ok(
      (
        await store(client).upload(`${owner}/2025-09/front.jpg`, bytes, {
          contentType: 'image/jpeg',
        })
      ).error,
    )
    const deletion = await store(client).remove([key])
    assert.ok(deletion.error || !deletion.data.length)
  }
  assert.ok(!(await store(a).download(key)).error)
  assert.ok((await store(a).upload(key, bytes, { contentType: 'image/jpeg', upsert: true })).error)
  assert.ok(!(await fetch(`${base}/storage/v1/object/public/body-progress-photos/${key}`)).ok)
  await page.getByRole('button', { name: 'Monate vergleichen' }).click()
  await expect(page.locator('figcaption')).toHaveText(['Oktober 2025', 'November 2025'])
  for (const width of [390, 768, 1440])
    for (const theme of ['light', 'dark']) {
      await page.setViewportSize({ width, height: 960 })
      await page.getByLabel('Erscheinungsbild', { exact: true }).first().selectOption(theme)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      assert.ok(
        await page
          .getByRole('img', { name: /Vorne/ })
          .first()
          .evaluate((img) => img.naturalWidth > 0 && img.naturalWidth <= 1600),
      )
    }
  await page.getByRole('button', { name: 'Vergleich schließen' }).click()
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Foto Vorne löschen' }).click()
  await expect(page.getByText('Foto gelöscht.', { exact: true })).toBeVisible()
  assert.ok((await store(a).download(paths[1])).error)
  assert.deepEqual(errors, [])
  assert.deepEqual(forbidden, [])
  console.log(
    'PASS real cloud React login/session restore, body/tape, inactive Withings, private photo upload/compression/read/delete, chronological comparison, 390/768/1440 light/dark',
  )
} catch {
  console.error('Cloud body acceptance failed in phase:', phase, '(sensitive details withheld)')
  process.exitCode = 1
} finally {
  await browser?.close()
  if (clients[0] && paths.length) {
    const result = await clients[0].storage.from('body-progress-photos').remove(paths)
    if (result.error) {
      console.error('Cleanup of own synthetic photos failed')
      process.exitCode = 1
    }
  }
  for (const client of clients) await client.auth.signOut()
  for (const account of accounts) {
    const result = await admin.auth.admin.deleteUser(account.id)
    if (result.error) {
      console.error('Cleanup of a newly created synthetic account failed')
      process.exitCode = 1
    }
  }
}

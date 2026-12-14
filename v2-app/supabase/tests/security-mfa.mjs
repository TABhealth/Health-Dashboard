import { createHmac, randomUUID } from 'node:crypto'
import { chromium, expect } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import { base, localStatus } from '../../server/health-auto-export.mjs'
import assert from 'node:assert/strict'
const env = localStatus(),
  app = 'http://127.0.0.1:5173'
const make = (key) =>
  createClient(base, key, { auth: { persistSession: false, autoRefreshToken: false } })
const admin = make(env.SERVICE_ROLE_KEY),
  low = make(env.ANON_KEY)
const email = 'synthetic-mfa-' + randomUUID() + '@example.test',
  password = 'Qa!' + randomUUID()
function otp(secret) {
  const bits = Array.from(secret.replace(/=+$/, ''), (c) =>
    'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0'),
  ).join('')
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)))
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)))
  const h = createHmac('sha1', key).update(counter).digest()
  return String((h.readUInt32BE(h[19] & 15) & 0x7fffffff) % 1000000).padStart(6, '0')
}
let browser,
  id,
  step = 'signup'
try {
  const result = await low.auth.signUp({ email, password })
  id = result.data.user?.id
  assert.ok(id)
  browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  })
  const page = await browser.newPage()
  await page.route('**/*', (r) =>
    [base, app].includes(new URL(r.request().url()).origin) ? r.continue() : r.abort(),
  )
  const login = async () => {
    await page.goto(app + '/login')
    await page.getByLabel('E-Mail').fill(email)
    await page.getByLabel('Passwort', { exact: true }).fill(password)
    await page.getByRole('button', { name: 'Anmelden', exact: true }).click()
    await page.waitForURL(app + '/')
  }
  step = 'login'
  await login()
  await page.goto(app + '/einstellungen')
  step = 'enroll'
  await page.getByText('Zweiten Faktor einrichten').click()
  const key = await page.locator('details code').textContent({ timeout: 8000 })
  const enter = async (code) => {
    await page.getByLabel('Authenticator-Code').fill(code)
    await page.getByText('Code bestätigen').click()
  }
  step = 'verify'
  await enter(otp(key))
  await expect(page.getByText('Zweiter Faktor aktiv')).toBeVisible()
  step = 'aal1'
  const before = await low.from('profiles').select('id')
  assert.deepEqual(before.data, [])
  for (const table of ['strength_templates', 'strength_template_sets']) {
    const result = await low.from(table).select('user_id')
    assert.deepEqual(result.data, [])
  }
  const blocked = await low.rpc('strength_correct_completed', {
    p_session: randomUUID(),
    p_revision: 1,
    p_day: '2026-01-01',
    p_seconds: 30,
    p_delete: false,
  })
  assert.equal(blocked.error?.code, '42501')
  assert.ok(
    (await low.rpc('apple_health_report', { p_from: '2026-01-01', p_to: '2026-01-02' })).error,
  )
  assert.ok(
    (
      await low.rpc('hae_issue', {
        p_digest: 'a'.repeat(64),
        p_scopes: ['steps'],
        p_source: 'Test',
        p_zone: 'UTC',
        p_version: 2,
        p_kind: 'sample',
      })
    ).error,
  )
  assert.ok(
    (
      await low.rpc('save_apple_targets', {
        p_revision: 0,
        p_move: 500,
        p_exercise: 35,
        p_stand: 12,
        p_sleep: 410,
        p_steps: 9000,
        p_minutes: 180,
      })
    ).error,
  )
  step = 'signout'
  await page.getByLabel('Benutzerkonto').click()
  await page.getByRole('button', { name: 'Abmelden', exact: true }).click()
  await page.waitForURL('**/login')
  step = 'challenge'
  await login()
  await expect(page.getByLabel('Authenticator-Code')).toBeVisible()
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 870 })
    for (const colorScheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme })
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    }
  }
  step = 'wrong code'
  await enter(otp(key) === '000000' ? '111111' : '000000')
  await expect(page.getByText(/Prüfung fehlgeschlagen/)).toBeVisible()
  await new Promise((resolve) => setTimeout(resolve, 31500 - (Date.now() % 30000)))
  step = 'aal2 challenge'
  const verification = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname.endsWith('/verify'),
  )
  await enter(otp(key))
  const status = (await verification).status()
  step = 'aal2 verification HTTP ' + status
  assert.equal(status, 200)
  step = 'aal2 session'
  await expect(page.getByLabel('Benutzerkonto')).toBeVisible()
  step = 'aal2 settings'
  await page.goto(app + '/einstellungen')
  await expect(page.getByText('Zweiter Faktor aktiv')).toBeVisible()
  step = 'aal2 profile'
  await expect(page.getByLabel('Sprache')).toHaveValue('de')
  await expect(page.getByText(/Withings/)).toHaveCount(0)
  step = 'unenroll'
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByText('Zweiten Faktor entfernen').click()
  await expect(page.getByText('Zweiten Faktor einrichten')).toBeVisible()
  console.log('PASS TOTP, wrong code, AAL1 denial, AAL2, reload, removal, responsive')
} catch {
  console.error('Failed at', step)
  process.exitCode = 1
} finally {
  await browser?.close()
  if (id) assert.ok(!(await admin.auth.admin.deleteUser(id)).error)
}

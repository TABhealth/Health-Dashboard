import './browser-policy.mjs'
import { mkdir } from 'node:fs/promises'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
// Real React, local Storage and PostgreSQL. All files and users are synthetic.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { chromium, expect } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
const api = 'http://127.0.0.1:54321',
  app = process.argv.includes('--offline-build') ? 'http://localhost:5173' : 'http://127.0.0.1:5173'
const local = JSON.parse(
  execFileSync(
    process.execPath,
    ['node_modules/supabase/dist/supabase.js', 'status', '-o', 'json'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  ),
)
assert.equal(local.API_URL, api)
assert.ok((await fetch(app, { redirect: 'error' })).ok, 'Start the local Vite server first')
const create = () =>
  createClient(api, local.PUBLISHABLE_KEY || local.ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
const a = create(),
  b = create()
const email = `synthetic-strength-${randomUUID()}@example.test`,
  password = `Synthetic-${randomUUID()}-9a!`
const signup = await a.auth.signUp({ email, password })
assert.ok(!signup.error && signup.data.user, 'Synthetic sign-up failed')
assert.ok(
  !(await b.auth.signUp({ email: `synthetic-strength-b-${randomUUID()}@example.test`, password }))
    .error,
)
const profile = await mkdtemp(join(tmpdir(), 'health-strength-qa-'))
async function launch(offline = false) {
  const c = await chromium.launchPersistentContext(profile, {
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
    offline,
  })
  await c.route('**/*', (route) =>
    [app, api].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort(),
  )
  return c
}
let context = await launch()
const page = await context.newPage()
try {
  await page.goto(app + '/login')
  await page.getByLabel('E-Mail', { exact: true }).fill(email)
  await page.getByLabel('Passwort', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click()
  await page.waitForURL(app + '/')
  await page.setViewportSize({ width: 390, height: 844 })

  const workout = await a
    .from('strength_sessions')
    .insert({ title: 'Ganzkörpertraining', timezone: 'Europe/Berlin' })
    .select()
    .single()
  assert.ok(!workout.error)
  for (const [name, muscle, kg, reps] of [
    ['Split Squats', 'Beine', 18, 12],
    ['Beinbeugen liegend', 'Beinbeuger', 25, 12],
    ['Latzug', 'Rücken', 40, 10],
  ]) {
    assert.ok(
      !(
        await a
          .from('strength_exercises')
          .insert({ name, modality: 'external', primary_muscle: muscle })
      ).error,
    )
    for (let n = 0; n < 3; n++)
      assert.ok(
        !(
          await a.from('strength_sets').insert({
            session_id: workout.data.id,
            exercise: name,
            position: kg + n,
            kg,
            reps,
            done: name === 'Split Squats' && n < 2,
          })
        ).error,
      )
  }
  await page.goto(app + '/krafttraining?ansicht=active')
  await expect(page.getByRole('heading', { name: 'Split Squats' })).toBeVisible()
  await expect(page.getByLabel('Gewicht in kg')).toHaveCount(9)
  const weight = page.getByLabel('Gewicht in kg').first()
  await weight.fill('18,5')
  await weight.press('Tab')
  await expect
    .poll(async () => {
      const r = await a
        .from('strength_sets')
        .select('kg')
        .eq('session_id', workout.data.id)
        .order('position')
        .limit(1)
        .single()
      return r.data?.kg
    })
    .toBe(18.5)
  await page.getByRole('button', { name: '+ Satz hinzufügen', exact: true }).first().click()
  await expect(page.getByLabel('Gewicht in kg')).toHaveCount(10)
  await mkdir('.tmp/strength-qa', { recursive: true })
  for (const width of [430, 768, 1440])
    for (const theme of ['light', 'dark']) {
      await page.setViewportSize({ width, height: 932 })
      await page.getByLabel('Erscheinungsbild', { exact: true }).first().selectOption(theme)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await page.screenshot({
        path: '.tmp/strength-qa/active-' + width + '-' + theme + '.png',
        fullPage: true,
      })
    }

  await a
    .from('strength_sessions')
    .update({ state: 'completed', running_since: null })
    .neq('state', 'completed')
  for (let n = 0; n < 30; n++) {
    const stamp = new Date(Date.now() - n * 3 * 86400000).toISOString()
    const w = await a
      .from('strength_sessions')
      .insert({ title: 'Synthetic history', timezone: 'Europe/Berlin' })
      .select()
      .single()
    assert.ok(!w.error)
    for (const name of ['Split Squats', 'Beinbeugen liegend', 'Latzug'])
      for (let k = 0; k < 3; k++)
        await a.from('strength_sets').insert({
          session_id: w.data.id,
          exercise: name,
          position: k,
          kg: 20 + n,
          reps: 10,
          done: true,
        })
    await a
      .from('strength_sessions')
      .update({ state: 'completed', running_since: null, elapsed_seconds: 2400 })
      .eq('id', w.data.id)
    // Chronological progression is synthetic. Preserve server-owned start timestamps.
    assert.ok(stamp)
  }
  for (const view of ['library', 'stats']) {
    await page.goto(app + '/krafttraining?ansicht=' + view)
    if (view === 'library') {
      await expect(page.getByRole('button', { name: /Brustpresse/ })).toBeVisible()
      await page.getByLabel('Übung suchen').fill('zzzz')
      await expect(page.getByText('Keine passende Übung gefunden.')).toBeVisible()
      await page.getByLabel('Übung suchen').fill('')
    } else {
      await page.getByLabel('Analysezeitraum').selectOption('all')
      await expect(page.getByRole('img', { name: 'Trainingsvolumen' })).toBeVisible()
    }
    for (const width of [430, 1440])
      for (const theme of ['light', 'dark']) {
        await page.setViewportSize({ width, height: 932 })
        await page.getByLabel('Erscheinungsbild', { exact: true }).first().selectOption(theme)
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        await page.screenshot({
          path: '.tmp/strength-qa/' + view + '-' + width + '-' + theme + '.png',
          fullPage: true,
        })
      }
  }

  await page.goto(app + '/koerper')
  for (const width of [430, 1440])
    for (const theme of ['light', 'dark']) {
      await page.setViewportSize({ width, height: 932 })
      await page.getByLabel('Erscheinungsbild', { exact: true }).first().selectOption(theme)
      await page.screenshot({
        path: '.tmp/strength-qa/body-reference-' + width + '-' + theme + '.png',
        fullPage: true,
      })
    }
  console.log(
    'PASS grouped 3x3 training, comma decimal persisted, direct add row, six layouts and screenshots',
  )
} finally {
  await context.close()
  await rm(profile, { recursive: true, force: true })
  await Promise.all([a.auth.signOut(), b.auth.signOut()])
}

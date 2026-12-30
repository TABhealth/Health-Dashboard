import './browser-policy.mjs'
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
  for (const width of [430, 768, 1440])
    for (const theme of ['light', 'dark']) {
      await page.setViewportSize({ width, height: 932 })
      await page.getByLabel('Erscheinungsbild', { exact: true }).first().selectOption(theme)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    }

  await a
    .from('strength_sessions')
    .update({ state: 'completed', running_since: null })
    .neq('state', 'completed')
  for (let n = 0; n < 30; n++) {
    const stamp = new Date(Date.now() - n * 3 * 86400000).toISOString()
    const w = await a
      .from('strength_sessions')
      .insert({
        title: n === 29 ? 'Synthetic correction' : 'Synthetic history',
        timezone: 'Europe/Berlin',
      })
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
      .update({
        state: 'completed',
        running_since: null,
        elapsed_seconds: 2400,
        ...(n === 29 ? { template_name: 'Synthetic plan' } : {}),
      })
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
    for (const width of [390, 430, 768, 1440])
      for (const theme of ['light', 'dark']) {
        await page.setViewportSize({ width, height: 932 })
        await page.getByLabel('Erscheinungsbild', { exact: true }).first().selectOption(theme)
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        const current = page.locator('.lift-page .module-tabs [aria-current=page]')
        await current.focus()
        await page.keyboard.press('Tab')
        await page.keyboard.press('Shift+Tab')
        await expect(current).toBeFocused()
        assert.ok(
          await current.evaluate((el) => {
            const style = getComputedStyle(el),
              probe = document.createElement('span')
            probe.style.color = 'var(--primary)'
            el.append(probe)
            const result =
              getComputedStyle(probe).color === style.backgroundColor &&
              style.outlineWidth === '2px'
            probe.remove()
            return result
          }),
        )
        if (view === 'library' && width >= 768)
          assert.ok(
            await page
              .locator('.lift-filters')
              .evaluate(
                (el) =>
                  el.firstElementChild.offsetTop === el.lastElementChild.offsetTop &&
                  el.firstElementChild.offsetWidth > el.lastElementChild.offsetWidth,
              ),
          )
        if (view === 'stats') {
          for (const name of ['Trainingsvolumen', 'Kraftverlauf']) {
            const chart = page.getByRole('img', { name })
            await expect(chart).toBeVisible()
            const point = chart.locator('g[aria-label$=" kg"]').first()
            const height = await chart.evaluate((el) => el.closest('article').offsetHeight)
            await point.hover()
            await expect(page.getByRole('tooltip')).toContainText('kg')
            assert.equal(await chart.evaluate((el) => el.closest('article').offsetHeight), height)
            await page.keyboard.press('Escape')
            await expect(page.getByRole('tooltip')).toHaveCount(0)
            const labels = chart.locator('text').filter({ hasText: / kg$/ })
            await expect.poll(() => labels.count()).toBeGreaterThanOrEqual(30)
            assert.ok(
              await labels.evaluateAll((nodes) =>
                nodes.every(
                  (node, i) =>
                    !i ||
                    nodes[i - 1].getBoundingClientRect().right < node.getBoundingClientRect().left,
                ),
              ),
            )
          }
        }
      }
  }

  const strength = page.getByRole('img', { name: 'Kraftverlauf' })
  await expect(strength.locator('text').filter({ hasText: /^49 kg$/ })).toHaveCount(1)
  await page.getByLabel('Kraftkennzahl').selectOption('estimate')
  await expect(strength.locator('text').filter({ hasText: /^65,33 kg$/ })).toHaveCount(1)
  await page.goto(app + '/krafttraining?ansicht=history')
  const edit = page.getByRole('button', { name: 'Synthetic correction bearbeiten' })
  const saved = page.getByRole('button', { name: /Synthetic correction.*45 min 32 s.*300,5 kcal/ })
  for (const width of [390, 768, 1440])
    for (const mode of ['light', 'dark']) {
      await page.setViewportSize({ width, height: 844 })
      await page.getByLabel('Erscheinungsbild', { exact: true }).first().selectOption(mode)
      await edit.click()
      assert.ok(
        await page
          .getByRole('dialog')
          .evaluate(
            (el) => el.scrollWidth <= el.clientWidth && el.contains(document.activeElement),
          ),
      )
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toHaveCount(0)
    }
  await page.setViewportSize({ width: 390, height: 844 })
  await edit.click()
  await page.getByLabel('Trainingsdatum').fill('2025-03-10')
  await page.getByLabel('Minuten', { exact: true }).fill('45')
  await page.getByLabel('Sekunden', { exact: true }).fill('32')
  await page.getByLabel('Verbrauch (kcal, optional)').fill('300,5')
  await page.getByRole('dialog').getByText('Speichern', { exact: true }).click()
  await expect(saved).toContainText('10.3.2025')
  await page.reload()
  await expect(saved).toBeVisible()
  await page.goto(app + '/')
  await expect(page.getByText(/Diese Woche 30 .*Dieses Jahr 30/)).toBeVisible()
  await page.goto(app + '/krafttraining?ansicht=history')
  await edit.click()
  await page.getByLabel('Verbrauch (kcal, optional)').fill('')
  await page.getByRole('dialog').getByText('Speichern', { exact: true }).click()
  await expect(page.getByText('Training aktualisiert.')).toBeVisible()
  await expect(edit).toBeVisible()
  await expect(saved).toHaveCount(0)
  const check = await a
    .from('strength_sessions')
    .select('calories_kcal')
    .eq('title', 'Synthetic correction')
    .single()
  assert.equal(check.data?.calories_kcal, null)
  await edit.click()
  page.once('dialog', (d) => d.dismiss())
  await page.getByText('Training löschen').click()
  await expect(edit).toHaveCount(1)
  page.once('dialog', (d) => d.accept())
  await page.getByText('Training löschen').click()
  await expect(page.getByText('Training gelöscht.')).toBeVisible()
  await expect(page.getByText('Synthetic history', { exact: true })).toHaveCount(29)
  const list = page.locator('.lift-list').first()
  const top = await list.evaluate((el) => el.offsetTop)
  await expect(page.getByText('Training gelöscht.')).toHaveCount(0, { timeout: 6500 })
  assert.equal(await list.evaluate((el) => el.offsetTop), top)
  await page.reload()
  await expect(page.getByText('Synthetic history', { exact: true })).toHaveCount(29)
  await expect(edit).toHaveCount(0)
  await page.goto(app + '/krafttraining?ansicht=stats')
  await page.getByLabel('Analysezeitraum').selectOption('all')
  await expect(strength.locator('text').filter({ hasText: /^48 kg$/ })).toHaveCount(1)
  await expect(strength.locator('text').filter({ hasText: /^49 kg$/ })).toHaveCount(0)
  await page.goto(app + '/krafttraining?ansicht=templates')
  await page.getByRole('button', { name: 'Synthetic plan starten' }).click()
  await expect(page.getByRole('heading', { name: 'Synthetic plan' })).toBeVisible()
  await expect(page.getByLabel('Gewicht in kg')).toHaveCount(9)
  await expect(page.getByLabel('Gewicht in kg').first()).toHaveValue('49')
  await expect(page.getByRole('checkbox', { name: 'Satz abgeschlossen' }).first()).not.toBeChecked()
  await page.goto(app + '/')
  await expect(page.getByText(/Diese Woche 30 .*Dieses Jahr 30/)).toBeVisible()
  await page.goto(app + '/koerper')
  for (const width of [390, 430, 768, 1440])
    for (const theme of ['light', 'dark']) {
      await page.setViewportSize({ width, height: 932 })
      await page.getByLabel('Erscheinungsbild', { exact: true }).first().selectOption(theme)
    }
  console.log(
    'PASS grouped 3x3 training, comma decimal persisted, direct add row, responsive labels, edit, deletion and recalculation',
  )
} finally {
  await context.close()
  await rm(profile, { recursive: true, force: true })
  await Promise.all([a.auth.signOut(), b.auth.signOut()])
}

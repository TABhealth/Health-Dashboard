// Real React, local Storage and PostgreSQL. All files and users are synthetic.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { chromium, expect } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
const api = 'http://127.0.0.1:54321',
  app = 'http://127.0.0.1:5173'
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
const email = `synthetic-nutrition-${randomUUID()}@example.test`,
  password = `Synthetic-${randomUUID()}-9a!`
const signup = await a.auth.signUp({ email, password })
assert.ok(!signup.error && signup.data.user, 'Synthetic sign-up failed')
assert.ok(
  !(await b.auth.signUp({ email: `synthetic-nutrition-b-${randomUUID()}@example.test`, password }))
    .error,
)
const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
})
const context = await browser.newContext()
await context.route('**/*', (route) =>
  [app, api].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort(),
)
const page = await context.newPage()
try {
  await page.goto(app + '/login')
  await page.getByLabel('E-Mail', { exact: true }).fill(email)
  await page.getByLabel('Passwort', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click()
  await page.waitForURL(app + '/')
  await page.goto(app + '/ernaehrung')
  await page.getByRole('button', { name: '250 ml', exact: true }).click()
  await expect(page.locator('summary').filter({ hasText: 'Wasser' })).toBeVisible()
  await page.getByLabel('Eintragsart').selectOption('estimate')
  await page.getByLabel('Bezeichnung', { exact: true }).fill('Synthetische Mensa')
  for (const [key, value] of Object.entries({
    kcal: 520,
    protein: 24,
    carbs: 64,
    fat: 18,
    sugar: 6,
    fibre: 7,
  }))
    await page.locator('input[name="' + key + '"]:visible').fill(String(value))
  await page.getByRole('button', { name: 'In Vorschau übernehmen' }).click()
  await expect(page.getByRole('heading', { name: 'Vorschau' })).toBeVisible()
  await page.getByRole('button', { name: 'Bestätigen und speichern' }).click()
  await expect(page.locator('summary').filter({ hasText: 'Synthetische Mensa' })).toContainText(
    'Geschätzt',
  )
  await page.reload()
  await expect(page.locator('summary').filter({ hasText: 'Synthetische Mensa' })).toBeVisible()
  for (const width of [390, 768, 1440])
    for (const theme of ['light', 'dark']) {
      await page.setViewportSize({ width, height: 900 })
      await page.getByLabel('Erscheinungsbild', { exact: true }).first().selectOption(theme)
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'horizontal overflow',
      )
    }
  await page.goto(app + '/')
  await expect(page.getByRole('link', { name: 'Tagebuch öffnen' })).toBeVisible()
  const card = page.getByRole('heading', { name: 'Ernährungsübersicht' }).locator('..')
  await expect(card).toContainText('520 kcal')
  await expect(card).toContainText('250 ml')
  await expect(card.getByRole('progressbar')).toHaveCount(0)
  assert.equal(
    (await a.from('nutrition_goals').insert({ kcal: 2200, protein: 100, ml: 2000 })).error,
    null,
  )
  await page.reload()
  const bars = card.getByRole('progressbar')
  await expect(bars).toHaveCount(3)
  await expect(card.getByRole('progressbar', { name: 'Protein' })).toHaveAttribute('value', '24')
  await expect(card.getByRole('progressbar', { name: 'Flüssigkeit' })).toHaveAttribute(
    'max',
    '2000',
  )
  await expect(card.getByRole('progressbar', { name: 'Kalorien' })).toHaveAttribute('value', '520')
  await expect(card.getByRole('progressbar', { name: 'Zucker' })).toHaveCount(0)
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    assert.ok(await card.evaluate((node) => node.scrollWidth <= node.clientWidth))
  }
  console.log(
    'PASS local nutrition diary, water, estimated meal confirmation, reload, dashboard, six responsive layouts',
  )
} finally {
  await browser.close()
  await Promise.all([a.auth.signOut(), b.auth.signOut()])
}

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
const context = await browser.newContext({ hasTouch: true })
await context.route('**/*', (route) =>
  [app, api].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort(),
)
const page = await context.newPage()
page.setDefaultTimeout(6000)
try {
  await page.goto(app + '/login')
  await page.getByLabel('E-Mail', { exact: true }).fill(email)
  await page.getByLabel('Passwort', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click()
  await page.waitForURL(app + '/')
  await page.goto(app + '/ernaehrung')
  await page.getByRole('button', { name: '+ 250 ml', exact: true }).click()
  await expect(page.locator('summary').filter({ hasText: 'Wasser' })).toBeVisible()
  const button = (name) => page.getByRole('button', { name, exact: true })
  const modal = page.getByRole('dialog')
  const openEntry = () => button('Eintrag erfassen').click()
  const submit = () => button('Bestätigen und speichern').click()
  await expect(page.getByLabel('Bezeichnung', { exact: true })).toHaveCount(0)
  await openEntry()
  await button('Schätzung').click()
  await expect(modal.locator('[name=quantity]')).toHaveCount(0)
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
  await page.goto(app + '/ernaehrung')
  await expect(page.locator('.food-overview progress')).toHaveCount(3)
  await button('Tagesziele').click()
  await modal.locator('input[name=sugar]').fill('5')
  await modal.locator('input[name=protein]').fill('110')
  await button('Ziele speichern').click()
  await expect(modal).toHaveCount(0)
  await expect(page.locator('.food-overview [data-key=protein]')).toContainText('110 g')
  await expect(page.locator('.food-overview [data-key=sugar]')).toContainText('Überschritten')
  await button('Tagesziele').click()
  await expect(modal.getByText('Zielverlauf')).toBeVisible()
  await page.keyboard.press('Escape')
  await button('Bibliothek').click()
  await button('Neu').click()
  await modal.getByLabel('Eintragsart').selectOption('recipe')
  await modal.getByLabel('Bezeichnung', { exact: true }).fill('Testdrink')
  await modal.locator('[name=unit]').selectOption('ml')
  await modal.locator('[name=kcal]').fill('40')
  await button('In Vorschau übernehmen').click()
  await submit()
  const drink = page.locator('summary').filter({ hasText: 'Testdrink' })
  await drink.click()
  await button('Bearbeiten').click()
  await modal.getByLabel('Titel').fill('Testshake')
  await submit()
  await button('Favorit Testshake').click()
  await expect(button('Favorit Testshake')).toHaveAttribute('aria-pressed', 'true')
  await page.getByLabel('Bibliothek filtern').selectOption('favorite')
  await page.getByLabel('Bibliothek durchsuchen').fill('shake')
  await button('Testshake ins Tagebuch übernehmen').click()
  await modal.getByLabel('Menge für Testdrink').fill('150')
  await modal.getByLabel('Mahlzeit').selectOption('drink')
  await submit()
  await expect(page.locator('.food-overview [data-key=ml]')).toContainText('400 ml')
  await expect(page.locator('.food-overview [data-key=kcal]')).toContainText('580 kcal')
  await expect(page.locator('.food-overview [data-key=protein]')).toContainText('unvollständig')
  await button('Vorheriger Tag').click()
  await expect(page.locator('.food-overview [data-key=ml] dd')).toHaveText('—')
  await button('Heute').click()
  await openEntry()
  await button('Testshake Rezept · Hinzufügen').click()
  await expect(modal.getByText('Vorschau')).toBeVisible()
  await page.keyboard.press('Escape')
  await openEntry()
  await button('Schätzung').click()
  await page.getByText('KI-Text einfügen').click()
  await modal
    .getByLabel('KI-Text', { exact: true })
    .fill('Test\nKalorien: 20\nProtein: 1\nKohlenhydrate: 2\nFett: 1\nZucker: 0\nBallaststoffe: 1')
  await button('Werte prüfen').click()
  await expect(modal.getByText('Vorschau')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.route('https://world.openfoodfacts.org/**', (r) =>
    r.fulfill({
      json: {
        products: [
          { code: '000001', product_name: 'Testprodukt', nutriments: { 'energy-kcal_100g': 50 } },
        ],
      },
    }),
  )
  await openEntry()
  await button('Produktsuche').click()
  await modal.getByLabel('Produktname').fill('Testprodukt')
  await button('Bei Open Food Facts suchen').click()
  await button('Testprodukt').click()
  await expect(modal.locator('[data-key=kcal]')).toContainText('50 kcal')
  await page.keyboard.press('Escape')
  const water = page.locator('summary').filter({ hasText: 'Wasser' })
  await water.click()
  await button('Bearbeiten').click()
  await modal.getByLabel('Menge für Wasser').fill('350')
  await submit()
  await expect(page.locator('.food-overview [data-key=ml]')).toContainText('500 ml')
  await water.click()
  page.once('dialog', (d) => d.accept())
  await button('Löschen').click()
  await expect(page.locator('.food-overview [data-key=ml]')).toContainText('150 ml')
  await button('+ 250 ml').click()
  await expect(page.locator('.food-overview [data-key=ml]')).toContainText('400 ml')
  const chart = page.locator('.food-page svg[role=img]')
  for (const width of [390, 768, 1440])
    for (const theme of ['light', 'dark']) {
      await page.setViewportSize({ width, height: 900 })
      await page.getByLabel('Erscheinungsbild', { exact: true }).first().selectOption(theme)
      const widths = []
      for (const tab of ['Tagebuch', 'Bibliothek', 'Analyse']) {
        await button(tab).click()
        widths.push(await page.locator('.food-page').evaluate((el) => el.offsetWidth))
        if (tab !== 'Bibliothek')
          assert.ok(
            await page
              .locator('.food-date')
              .evaluate(
                (el) =>
                  Math.abs(
                    el.getBoundingClientRect().left +
                      el.offsetWidth / 2 -
                      el.parentElement.getBoundingClientRect().left -
                      el.parentElement.clientWidth / 2,
                  ) < 2,
              ),
          )
        else await expect(page.locator('.food-record summary')).toContainText('pro Portion')
        if (tab === 'Tagebuch') {
          await openEntry()
          await button('Manuell').click()
          assert.ok(await modal.evaluate((el) => el.scrollWidth <= el.clientWidth))
          await page.keyboard.press('Escape')
        }
        if (tab === 'Analyse') {
          await expect(chart).toBeVisible()
          await expect(page.locator('.food-stats')).toContainText('580 kcal')
          assert.ok(
            await chart
              .locator('[data-goal="2200"]')
              .first()
              .evaluate(
                (line) => line.getTotalLength() > 0 && getComputedStyle(line).stroke !== 'none',
              ),
          )
          await expect(chart.locator('[data-value]')).toHaveCount(1)
          await expect(page.locator('.food-details')).toHaveCount(1)
          await expect(page.locator('.food-details summary')).not.toContainText('Gewicht')
          await chart.scrollIntoViewIfNeeded()
          const geometry = () =>
            page
              .locator('.food-page article')
              .evaluateAll((nodes) => nodes.map((el) => [el.offsetTop, el.offsetHeight]))
          const before = await geometry()
          for (const show of [
            () => chart.locator('[data-value]').hover(),
            () => chart.locator('[data-value]').tap(),
            async () => {
              await chart.focus()
              await page.keyboard.press('End')
            },
          ]) {
            await show()
            await expect(page.getByRole('tooltip')).toContainText('580 kcal')
            assert.deepEqual(await geometry(), before)
            await page.keyboard.press('Escape')
            await expect(page.getByRole('tooltip')).toHaveCount(0)
          }
        }
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      }
      assert.equal(new Set(widths).size, 1)
    }
  await button('Vorheriger Monat').click()
  await expect(page.locator('.food-details')).toHaveCount(0)
  await button('Heute').click()
  await page.getByLabel('Zeitraum').selectOption('week')
  await page.getByLabel('Nährwert', { exact: true }).selectOption('protein')
  await expect(chart).toHaveCount(0)
  await expect(page.locator('.food-stats')).toContainText('—')
  await button('Bibliothek').click()
  const shake = page.locator('summary').filter({ hasText: 'Testshake' })
  await shake.click()
  page.once('dialog', (d) => d.accept())
  await button('Löschen').click()
  await expect(page.getByText('Noch keine gespeicherten Einträge.')).toBeVisible()
  await button('Tagebuch').click()
  await shake.click()
  await button('Kopieren').click()
  await submit()
  await expect(shake).toHaveCount(2)
  await shake.first().click()
  page.once('dialog', (d) => d.accept())
  await button('Löschen').click()
  await expect(shake).toHaveCount(1)
  await shake.click()
  await button('Bearbeiten').click()
  await modal.getByLabel('Menge für Testdrink').fill('200')
  await submit()
  await expect(page.locator('.food-overview [data-key=ml]')).toContainText('450 ml')
  const other = await b.from('nutrition_records').select('id').eq('user_id', signup.data.user.id)
  assert.ifError(other.error)
  assert.deepEqual(other.data, [])

  console.log(
    'PASS local nutrition diary, water, estimated meal confirmation, reload, dashboard, six responsive layouts',
  )
} finally {
  await browser.close()
  await Promise.all([a.auth.signOut(), b.auth.signOut()])
}

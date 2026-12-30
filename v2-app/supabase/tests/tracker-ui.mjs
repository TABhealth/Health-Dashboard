import { expect, chromium } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { createClient } from '@supabase/supabase-js'
import assert from 'node:assert/strict'
const env = JSON.parse(
  execFileSync(
    process.execPath,
    ['node_modules/supabase/dist/supabase.js', 'status', '-o', 'json'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  ),
)
assert.equal(env.API_URL, 'http://127.0.0.1:54321')
const local = 'http://127.0.0.1:5173'
const admin = createClient(env.API_URL, env.SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const email = 'tracker-' + randomUUID() + '@example.test',
  password = randomUUID() + '-Za1!'
const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
if (error || data.user?.email !== email) throw Error('Lokales Testkonto fehlt')
let browser
try {
  browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  })
  const page = await browser.newPage({ hasTouch: true })
  const errors = []
  page.on('pageerror', () => errors.push('Browserfehler'))
  await page.route('**/*', (route) =>
    ['127.0.0.1', 'localhost'].includes(new URL(route.request().url()).hostname)
      ? route.continue()
      : route.abort(),
  )
  await page.goto(local + '/login')
  await page.getByLabel('E-Mail').fill(email)
  await page.getByLabel('Passwort', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click()
  await page.waitForURL(local + '/')
  const tracker = page.locator('.tracker')
  const click = (name) => tracker.getByRole('button', { name, exact: true }).click()
  const today = tracker.locator('[aria-current=date]')
  const stats = tracker.locator('.stat-value p:nth-child(2)')
  const menu = () => tracker.locator('summary').click()
  const create = async (name, multi) => {
    await click('Neuer Tracker')
    await tracker.getByLabel('Name', { exact: true }).fill(name)
    if (multi) await tracker.getByLabel('Mehrfach täglich').check()
    await click('Speichern')
    await expect(tracker.locator('nav [aria-current=page]')).toHaveText(name)
  }
  const contrast = async (locator) => {
    const ratio = await locator.evaluate((el) => {
      const lum = (c) =>
        c
          .match(/\d+/g)
          .slice(0, 3)
          .reduce((sum, n, i) => {
            const v = Number(n) / 255
            return (
              sum +
              [0.2126, 0.7152, 0.0722][i] *
                (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
            )
          }, 0)
      const style = getComputedStyle(el)
      const a = lum(style.color),
        b = lum(style.backgroundColor)
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    })
    assert.ok(ratio >= 4.5, 'Kontrast ' + ratio)
  }
  await page.goto(local + '/aktivitaetstracker')
  await expect(tracker.getByText('Noch keine Tracker')).toBeVisible()
  await create('Test Lesen', true)
  await today.tap()
  await expect(today).toContainText('1×')
  await today.tap()
  await expect(stats).toHaveText(['1', '2'])
  await click('Durchführung entfernen')
  await expect(stats).toHaveText(['1', '1'])
  await click('Durchführung hinzufügen')
  await expect(stats).toHaveText(['1', '2'])
  for (const [width, cols] of [
    [390, 3],
    [768, 4],
    [1440, 6],
  ]) {
    await page.setViewportSize({ width, height: 900 })
    for (const theme of ['light', 'dark']) {
      await page.locator('#header-theme').selectOption(theme)
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      await expect(today).toHaveAttribute('aria-pressed', 'true')
      await contrast(today)
      await contrast(tracker.locator('nav [aria-current=page]'))
      await contrast(tracker.locator('.track-period [aria-pressed=true]'))
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await click('Jahr')
      const months = tracker.locator('.tracker-year button')
      await expect(months).toHaveCount(12)
      await expect(stats).toHaveText(['1', '2'])
      const marked = tracker.locator('.tracker-year [data-heat="2"]')
      await expect(marked).toHaveCount(1)
      await expect(tracker.locator('.heat-key i')).toHaveCount(5)
      assert.equal(
        await tracker
          .locator('.heat-key i')
          .evaluateAll(
            (nodes) => new Set(nodes.map((n) => getComputedStyle(n).backgroundColor)).size,
          ),
        5,
      )
      assert.ok(
        await tracker
          .locator('.heat-cell')
          .evaluateAll(
            (nodes) =>
              nodes.length >= 365 &&
              nodes.every((n) => !n.innerText.trim() || n.querySelector('.sr-only')),
          ),
      )
      const current = months.filter({ has: page.locator('[data-today]') })
      await expect(current.locator('.month-count')).toHaveText('2')
      await expect(current).toHaveAccessibleName(/2 Durchführungen$/)
      const layout = await months.evaluateAll((items) =>
        items.map((el) => [el.offsetTop, el.scrollWidth - el.clientWidth]),
      )
      assert.equal(layout.filter((el) => el[0] === layout[0][0]).length, cols)
      assert.ok(layout.every((el) => el[1] <= 1))
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await current.tap()
      await expect(today).toContainText('2×')
    }
  }
  await click('Jahr')
  await click('Vorheriges Jahr')
  await expect(stats).toHaveText(['0', '0'])
  await click('Heute')
  await expect(stats).toHaveText(['1', '2'])
  await click('Monat')
  await click('Vorheriger Monat')
  await expect(stats).toHaveText(['0', '0'])
  await click('Nächster Monat')
  await expect(today).toContainText('2×')
  const summary = tracker.locator('summary')
  await summary.press('Enter')
  await expect(tracker.getByRole('button', { name: 'Bearbeiten' })).toBeVisible()
  await summary.press('Escape')
  await expect(summary).toBeFocused()
  await expect(tracker.getByRole('button', { name: 'Bearbeiten' })).toBeHidden()
  await menu()
  await click('Bearbeiten')
  await tracker.getByLabel('Name', { exact: true }).fill('Test Buch')
  await click('Speichern')
  await expect(tracker.locator('nav')).toHaveText('Test Buch')
  await menu()
  await click('Archivieren')
  await expect(today).toBeDisabled()
  await expect(tracker.locator('nav')).toContainText('Archiv')
  await menu()
  await click('Reaktivieren')
  await expect(today).toBeEnabled()
  await page.goto(local + '/')
  await expect(today).toContainText('2×')
  await click('Durchführung entfernen')
  await expect(today).toContainText('1×')
  await page.goto(local + '/aktivitaetstracker')
  await expect(stats).toHaveText(['1', '1'])
  await create('Test Einzel', false)
  await expect(stats).toHaveText(['0', '0'])
  await today.click()
  await expect(stats).toHaveText(['1', '1'])
  await today.click()
  await expect(stats).toHaveText(['0', '0'])
  await click('Test Buch')
  await expect(stats).toHaveText(['1', '1'])
  await menu()
  page.once('dialog', (d) => d.dismiss())
  await click('Löschen')
  await expect(today).toContainText('1×')
  await menu()
  page.once('dialog', (d) => d.accept())
  await click('Löschen')
  await expect(tracker.locator('nav')).toHaveText('Test Einzel')
  assert.equal(errors.length, 0)
  console.log('Tracker OK')
} finally {
  await browser?.close()
  if ((await admin.auth.admin.deleteUser(data.user.id)).error)
    throw Error('Lokales Testkonto konnte nicht entfernt werden')
}

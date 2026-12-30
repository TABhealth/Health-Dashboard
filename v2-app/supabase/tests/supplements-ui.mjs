import './browser-policy.mjs'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { Temporal } from '@js-temporal/polyfill'
import { chromium, expect } from '@playwright/test'
const status = JSON.parse(
  execFileSync(
    process.execPath,
    ['node_modules/supabase/dist/supabase.js', 'status', '-o', 'json'],
    { encoding: 'utf8' },
  ),
)
const key = status.PUBLISHABLE_KEY || status.ANON_KEY,
  api = 'http://127.0.0.1:54321',
  email = `synthetic-ui-${randomUUID()}@example.test`,
  password = `Synthetic-${randomUUID()}-9a!`
assert.ok(
  (
    await fetch(api + '/auth/v1/signup', {
      method: 'POST',
      headers: { apikey: key, 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
  ).ok,
)
assert.equal(status.API_URL, api)
const app = 'http://127.0.0.1:5173'
let browser
try {
  browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  })
  const page = await browser.newPage()
  page.setDefaultTimeout(9000)
  await page.route('**/*', (r) =>
    [app, api].includes(new URL(r.request().url()).origin) ? r.continue() : r.abort(),
  )
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('http://127.0.0.1:5173/login')
  await page.getByLabel('E-Mail').fill(email)
  await page.getByLabel('Passwort', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click()
  await page.waitForURL('http://127.0.0.1:5173/')
  await page.goto('http://127.0.0.1:5173/einstellungen')
  await page.getByLabel(/^Zeitzone/).fill('Europe/Berlin')
  await page.getByLabel('Wochenbeginn').selectOption('1')
  await page.getByRole('button', { name: 'Speichern', exact: true }).click()
  await page.getByText('Einstellungen gespeichert.').waitFor()

  const today = Temporal.Now.plainDateISO('Europe/Berlin')
  const yesterday = today.subtract({ days: 1 }).toString()
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const label = (name) => page.getByLabel(name, { exact: true })
  const goto = (path) => page.goto(app + path)
  const check = async () => {
    for (const width of ['/mobilitaet', '/supplements'].includes(new URL(page.url()).pathname)
      ? [320, 390, 768, 1440]
      : [390, 768, 1440])
      for (const theme of ['light', 'dark']) {
        await page.setViewportSize({ width, height: 844 })
        await label('Erscheinungsbild').first().selectOption(theme)
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
        const date = page.locator('.practice-date')
        if (await date.count()) {
          const gap = await date.evaluate((el) => {
            const bounds = el.getBoundingClientRect(),
              picker = el.querySelector('.end-date').getBoundingClientRect()
            return [picker.left - bounds.left, bounds.right - picker.right]
          })
          if (width < 768) assert.ok(Math.abs(gap[0] - gap[1]) < 1)
          if (width === 1440) assert.ok(Math.abs(gap[1]) < 1)
        }
        await page.locator('main :is(button,input,select):visible').first().focus()
        await page.keyboard.press('Tab')
        assert.ok(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          'layout ' + width,
        )
        assert.ok(
          await page.evaluate(() => document.activeElement !== document.body),
          'focus ' + width,
        )
      }
  }
  await goto('/supplements')
  await expect(page.getByText('Keine Einnahme vorgesehen.')).toBeVisible()
  await check()
  await btn('Statistiken').click()
  await check()
  await btn('Verwaltung').click()
  for (const name of ['Alpha', 'Beta']) {
    await btn('Supplement hinzufügen').click()
    await label('Name').fill(name)
    await label('Tagesmenge').fill('2')
    await label('Darreichungsform').fill('Test')
    await label('Einnahmebeginn').fill(yesterday)
    await label('Wirkstoff').fill('Probe')
    await label('Tagesdosis').fill('1,5')
    await label('Einheit').fill('mg')
    if (name === 'Alpha') {
      await btn('Wirkstoff hinzufügen').click()
      await label('Wirkstoff').last().fill('Probe B')
      await label('Tagesdosis').last().fill('2')
      await label('Einheit').last().fill('µg')
    }
    await btn('Speichern').click()
    await expect(page.getByRole('heading', { name: new RegExp(name) })).toBeVisible()
  }
  await btn('Bearbeiten').first().click()
  await label('Tagesdosis').first().fill('3')
  await btn('Speichern').click()
  await expect(page.getByText(/Probe 3 mg/)).toBeVisible()
  await check()
  await btn('Übersicht').click()
  await expect(btn('Heute')).toHaveCount(0)
  await btn('Vorheriger Tag').click()
  await expect(label('Einnahmedatum')).toHaveValue(yesterday)
  await expect(page.getByText(/Probe 1,5 mg/)).toHaveCount(2)
  await label('Alpha eingenommen').press('Space')
  await expect(label('Alpha eingenommen')).toBeChecked()
  await expect(page.getByText('Alpha', { exact: true })).toHaveCSS(
    'text-decoration-line',
    'line-through',
  )
  await expect(label('Alpha eingenommen')).toHaveCSS('width', '20px')
  await btn('Auslassen').click()
  await expect(page.getByText('Ausgelassen', { exact: true })).toBeVisible()
  await btn('Heute').click()
  await check()
  await goto('/')
  await expect(page.locator('.dash-dose')).toHaveCount(2)
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    assert.ok(
      await label('Alpha eingenommen').evaluate((box) => {
        const dose = box.closest('label').querySelector('.dash-dose'),
          name = dose.previousElementSibling
        const a = box.getBoundingClientRect(),
          b = name.getBoundingClientRect(),
          c = dose.getBoundingClientRect()
        return (
          b.bottom <= c.top &&
          parseFloat(getComputedStyle(dose).fontSize) <
            parseFloat(getComputedStyle(name).fontSize) &&
          Math.abs(a.top + a.bottom - b.top - c.bottom) < 2
        )
      }),
    )
  }
  await label('Alpha eingenommen').click()
  await expect(page.getByText('1 von 2 eingenommen', { exact: true })).toBeVisible()
  await goto('/mein-tag')
  await label('Beta eingenommen').click()
  await expect(page.getByText('1 erledigt · 0 offen', { exact: true })).toBeVisible()
  await goto('/supplements')
  await expect(label('Beta eingenommen')).toBeChecked()
  await label('Beta eingenommen').click()
  await expect(page.getByText('1 von 2 eingenommen', { exact: true })).toBeVisible()
  await btn('Statistiken').click()
  await expect(page.getByText('50 %', { exact: true })).toBeVisible()
  await expect(page.getByText('2 von 4 · 1 ausgelassen · 1 ohne Eintrag')).toBeVisible()
  await check()
  await expect(page.locator('.dose-map [data-state="Teilweise"]')).toHaveCount(
    today.day === 1 ? 1 : 2,
  )
  await expect(
    page.locator('.dose-history').filter({ hasText: 'Alpha · Probe' }).first(),
  ).toContainText('1,5 mg')
  await label('Zeitraum').selectOption('custom')
  await expect(page.getByText('1 von 2 · 0 ausgelassen · 1 ohne Eintrag')).toBeVisible()
  await btn('Verwaltung').click()
  page.once('dialog', (d) => d.accept())
  await btn('Deaktivieren').first().click()
  await expect(page.getByText(/Deaktiviert ab/)).toBeVisible()
  await goto('/mein-tag')
  await expect(page.getByText('0 erledigt · 1 offen', { exact: true })).toBeVisible()
  await goto('/routinen')
  await btn('Neue Routine').click()
  await label('Name').fill('Einmaliger Test')
  await page.getByLabel(/^Gesundheitskategorie/).selectOption({ index: 1 })
  await page.getByLabel(/^Wiederholung/).selectOption('weekdays')
  for (const d of ['Montag', 'Mittwoch', 'Freitag']) await label(d).press('Space')
  await expect(page.getByText('Jeden Montag, Mittwoch und Freitag')).toBeVisible()
  await page.getByLabel(/^Wiederholung/).selectOption('once')
  await page.getByLabel(/Modul öffnen/).selectOption('/koerper')
  await page.getByLabel('Kalender bestätigen').check()
  await btn('Routine speichern').click()
  await expect(page.getByText('Gespeichert.')).toBeVisible()
  await goto('/')
  await label('Einmaliger Test').click()
  await expect(page.getByText('1 erledigt · 1 offen', { exact: true })).toBeVisible()
  await goto('/wochenplan')
  await expect(page.getByRole('heading', { name: 'Einmaliger Test' })).toHaveCount(1)
  await expect(page.locator('a[href="/koerper"]').last()).toBeVisible()
  await check()
  assert.equal(errors.length, 0)
  console.log('PASS supplements, history, dashboard, correction, rules and responsive modes')
} finally {
  await browser?.close()
}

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
  const page = await browser.newPage({ hasTouch: true })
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
        if (await page.locator('.motion-tiles').count()) {
          await expect(page.getByText('Wocheneinheiten', { exact: true })).toBeVisible()
          const top = await page
            .locator('.motion-tiles p')
            .evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().top))
          assert.equal(top[0], top[1])
          if (width >= 768) assert.equal(top[1], top[2])
        }
        if (await page.locator('.motion-plot').count()) {
          assert.deepEqual(await page.locator('.motion-axis .motion-unit').allTextContents(), [
            'min',
            'Einheiten',
            '%',
          ])
          await expect(page.getByText(/Wochenbeginn ·/)).toHaveCount(0)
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
  await page.setViewportSize({ width: 390, height: 844 })
  await goto('/mein-tag')
  await expect(
    page
      .getByRole('navigation', { name: 'Mobile Navigation' })
      .getByRole('link', { name: 'Heute' }),
  ).toHaveAttribute('aria-current', 'page')
  await page.reload()
  await expect(page.locator('.module-page h1')).toHaveText('Mein Tag')
  const browserSession = await page.context().newCDPSession(page)
  const manifest = await browserSession.send('Page.getAppManifest')
  assert.ok(!manifest.errors.some((error) => error.critical))
  const startUrl = new URL(JSON.parse(manifest.data).start_url, manifest.url).href
  assert.equal(startUrl, app + '/')
  await browserSession.detach()
  await page.goto(startUrl)
  await expect(page.locator('.dashboard h1')).toBeVisible()
  await page.reload()
  await expect(page.locator('.dashboard h1')).toBeVisible()
  await page.setViewportSize({ width: 1280, height: 844 })
  await goto('/')
  const dialog = page.getByRole('dialog', { name: 'Dashboard anpassen' })
  await btn('Anpassen').click()
  const steps = dialog.getByRole('checkbox', { name: 'Schritte', exact: true })
  await steps.check()
  await btn('Schritte nach oben').click()
  await dialog.getByRole('button', { name: 'Speichern', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await page.reload()
  await btn('Anpassen').click()
  await expect(steps).toBeChecked()
  await expect(
    dialog.getByRole('group', { name: 'Kennzahlen' }).getByRole('checkbox').nth(3),
  ).toHaveAccessibleName('Schritte')
  const other = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  await other.route('**/*', (r) =>
    [app, api].includes(new URL(r.request().url()).origin) ? r.continue() : r.abort(),
  )
  await other.goto(app + '/login')
  await other.getByLabel('E-Mail').fill(email)
  await other.getByLabel('Passwort', { exact: true }).fill(password)
  const action = (name) => other.getByRole('button', { name, exact: true })
  await action('Anmelden').click()
  await action('Anpassen').tap()
  const otherSteps = other.getByRole('checkbox', { name: 'Schritte', exact: true })
  await expect(otherSteps).toBeChecked()
  const editor = other.getByRole('dialog', { name: 'Dashboard anpassen' })
  for (const width of [390, 768, 1440]) {
    await other.setViewportSize({ width, height: 844 })
    assert.ok(await editor.evaluate((el) => el.scrollWidth <= el.clientWidth))
  }
  await btn('Standard').click()
  await btn('Speichern').click()
  await expect(dialog).toHaveCount(0)
  await action('Speichern').click()
  await expect(
    other.getByText('Auf einem anderen Gerät geändert. Stand neu geladen.'),
  ).toBeVisible()
  await other.reload()
  await action('Anpassen').click()
  await expect(otherSteps).not.toBeChecked()
  await other.close()
  await goto('/mobilitaet')
  await expect(page.getByText('Heute kein Programm geplant.')).toBeVisible()
  await check()
  await page.setViewportSize({ width: 390, height: 844 })
  await btn('Statistiken').tap()
  await check()
  await btn('Übungen').tap()
  await btn('Eigene Übung').click()
  await label('Name').fill('Testkreis')
  await label('Körperregion').fill('Arme')
  await label('Anleitung').fill('Locker kreisen.')
  await btn('Übung speichern').click()
  await btn('Bearbeiten').click()
  await label('Name').fill('Testkreis 2')
  await btn('Übung speichern').click()
  await page.locator('summary').filter({ hasText: 'Testkreis 2' }).waitFor()
  await check()
  await btn('Programme').click()
  await btn('Programm erstellen').click()
  await label('Programmname').fill('Testfolge')
  await page
    .getByText(['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'][today.dayOfWeek - 1], { exact: true })
    .click()
  await btn('Übung hinzufügen').click()
  await page.getByRole('combobox', { name: 'Übung 2' }).selectOption('chin')
  await btn('Nach oben').last().click()
  await label('Dauer (Sek.)').first().fill('2')
  await label('Wiederholungen').first().fill('3')
  await btn('Programm speichern').click()
  await btn('Starten').waitFor()
  await expect(page.locator('summary').filter({ hasText: 'Testfolge' })).toContainText('32 Sek.')
  await goto('/')
  const task = page.getByRole('checkbox', { name: /Testfolge/ })
  await expect(task).toBeDisabled()
  await expect(task).not.toBeChecked()
  await check()
  await page.locator('main a[href="/mobilitaet"]').filter({ hasText: 'Öffnen' }).click()
  await expect(btn('Starten')).toBeVisible()
  await check()
  await expect(page.getByText('0 von 1', { exact: true })).toBeVisible()
  await btn('Starten').tap()
  await btn('Pausieren').tap()
  await page.reload()
  await btn('Fortsetzen').waitFor()
  await expect(page.getByText('Kinn zurückziehen')).toBeVisible()
  await check()
  await btn('Fortsetzen').click()
  await btn('Übung starten').waitFor()
  await expect(page.getByText('Locker kreisen.')).toBeVisible()
  await btn('Überspringen').click()
  await page.reload()
  await btn('Training speichern').click()
  await btn('Erneut starten').waitFor()
  await expect(page.getByText('1 von 1', { exact: true })).toBeVisible()
  await goto('/')
  await expect(task).toBeChecked()
  await expect(task).toBeDisabled()
  await expect(task).toHaveAccessibleName(/Testfolge.*Automatisch erledigt/)
  await expect(page.getByText('Testfolge', { exact: true })).toHaveCSS(
    'text-decoration-line',
    'line-through',
  )
  await check()
  for (const path of ['/mein-tag', '/wochenplan']) {
    await goto(path)
    await page.getByText('Testfolge', { exact: true }).first().waitFor()
    await page.getByText('Erledigt', { exact: true }).first().waitFor()
  }
  await goto('/mobilitaet')
  await btn('Statistiken').click()
  const rates = page.getByRole('group', { name: 'Routinen erfüllt' })
  await expect(rates.locator('button').last()).toHaveAccessibleName(/1\/1 · 100 %/)
  await rates.locator('button').last().tap()
  await expect(page.getByRole('tooltip')).toContainText('1/1 · 100 %')
  await expect(rates.getByRole('button', { name: /Kein Plan/ })).toHaveCount(5)
  await page.keyboard.press('Escape')
  const bars = await page
    .locator('.motion-plot i')
    .evaluateAll((nodes) => nodes.filter((n) => n.getBoundingClientRect().height > 0).length)
  assert.equal(bars, 3)
  await check()
  await btn('Programme').click()
  await btn('Bearbeiten').click()
  await label('Programmname').fill('Testfolge neu')
  await btn('Programm speichern').click()
  await btn('Erneut starten').waitFor()
  await btn('Historie').click()
  await page.getByText('Testfolge', { exact: true }).waitFor()
  await check()
  await btn('Bearbeiten').click()
  await label('Datum').fill(yesterday)
  await btn('Einheit speichern').click()
  await page.getByText('Gespeichert.').waitFor()
  await btn('Statistiken').click()
  await expect(rates.locator('button').last()).toHaveAccessibleName(/0\/1 · 0 %/)
  await btn('Historie').click()
  await btn('Einheit nachtragen').click()
  await label('Minuten').fill('8')
  await btn('Einheit speichern').click()
  await expect(btn('Löschen')).toHaveCount(2)
  page.once('dialog', (d) => d.accept())
  await btn('Löschen').first().click()
  await expect(btn('Löschen')).toHaveCount(1)
  await btn('Übersicht').click()
  await btn('Starten').waitFor()
  await check()
  await btn('Starten').tap()
  await btn('Überspringen').click()
  await btn('Überspringen').click()
  await expect(btn('Training speichern')).toHaveCount(0)
  page.once('dialog', (d) => d.accept())
  await btn('Abbrechen').click()
  await page.route('**/rest/v1/rpc/mobility_snapshot', (r) =>
    r.fulfill({ status: 403, json: { code: '42501' } }),
  )
  await goto('/mobilitaet')
  await page.getByText('Daten konnten nicht geladen werden.').waitFor()
  await page.unroute('**/rest/v1/rpc/mobility_snapshot')
  await btn('Neu laden').click()
  await btn('Starten').waitFor()
  assert.equal(errors.length, 0)
  console.log('PASS mobility')
} finally {
  await browser?.close()
}

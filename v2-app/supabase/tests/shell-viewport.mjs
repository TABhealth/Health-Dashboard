import './browser-policy.mjs'
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const status = JSON.parse(
  execFileSync(
    process.execPath,
    ['node_modules/supabase/dist/supabase.js', 'status', '-o', 'json'],
    { encoding: 'utf8' },
  ),
)
const key = status.PUBLISHABLE_KEY || status.ANON_KEY
const api = 'http://127.0.0.1:54321'
const email = `synthetic-shell-${randomUUID()}@example.test`
const password = `Synthetic-${randomUUID()}-9a!`
const signup = await fetch(api + '/auth/v1/signup', {
  method: 'POST',
  headers: { apikey: key, 'content-type': 'application/json' },
  body: JSON.stringify({ email, password }),
})
assert.ok(signup.ok, 'Testkonto konnte nicht erstellt werden')
const server = process.argv.includes('--reuse-local-vite')
  ? undefined
  : spawn(
      process.execPath,
      [
        'node_modules/vite/bin/vite.js',
        '--host',
        '127.0.0.1',
        '--port',
        '5173',
        '--strictPort',
        '--bypass-lock',
      ],
      {
        env: { ...process.env, VITE_SUPABASE_URL: api, VITE_SUPABASE_PUBLISHABLE_KEY: key },
        stdio: 'ignore',
      },
    )
let browser
try {
  let ready = false
  for (let i = 0; i < 50; i++) {
    try {
      ready = (await fetch('http://127.0.0.1:5173/login')).ok
      if (ready) break
    } catch {
      /* start */
    }
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  assert.ok(ready && (server?.exitCode ?? null) === null, 'Lokaler Testserver nicht verfügbar')
  browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  })
  const page = await browser.newPage()
  const runtimeErrors = []
  const failedRequests = []
  page.on('pageerror', (error) =>
    runtimeErrors.push(error.message.split('\n')[0].replace(/https?:\/\/\S+/g, '[URL]')),
  )
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource:'))
      runtimeErrors.push(
        message
          .text()
          .split('\n')[0]
          .replace(/https?:\/\/\S+/g, '[URL]'),
      )
  })
  page.on('response', (response) => {
    if (response.url().startsWith(api) && response.status() >= 400)
      failedRequests.push(response.status())
  })
  await page.goto('http://127.0.0.1:5173/login')
  await page.getByLabel('E-Mail').fill(email)
  await page.getByLabel('Passwort', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click()
  await page.getByRole('heading', { name: /bei Health OS/ }).waitFor()
  mkdirSync('qa-screenshots', { recursive: true })
  await page.getByRole('button', { name: 'Anpassen' }).waitFor()
  assert.equal(
    await page
      .getByText(/Beispieldaten ansehen|Vorschau beenden|Synthetische Beispieldaten/)
      .count(),
    0,
  )
  await page
    .getByRole('link', { name: 'Gewichtsentwicklung in Körperentwicklung öffnen' })
    .waitFor()
  assert.equal(
    await page
      .getByRole('link', { name: 'Gewichtsentwicklung in Körperentwicklung öffnen' })
      .getAttribute('href'),
    '/koerper',
  )
  for (const width of [390, 430, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    for (const theme of ['light', 'dark']) {
      await page.locator('#header-theme').selectOption(theme)
      assert.equal(await page.locator('html').getAttribute('data-theme'), theme)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      )
      assert.equal(overflow, false, `Horizontaler Überlauf bei ${width}px (${theme})`)
      if (width === 390 || width === 1440)
        await page.screenshot({
          path: `qa-screenshots/dashboard-${width}-${theme}.png`,
          fullPage: true,
        })
    }
    console.log(`${width}px: Hell/Dunkel ohne horizontalen Überlauf`)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Mehr' }).click()
  await page.getByRole('heading', { name: 'Alle Bereiche' }).waitFor()
  await page.getByRole('dialog').getByRole('link', { name: 'Vitalwerte' }).click()
  await page.getByRole('heading', { name: 'Vitalwerte' }).waitFor()
  await page.getByRole('button', { name: 'Eintragen' }).click()
  await page.getByRole('heading', { name: 'Schnelleingabe', exact: true }).waitFor()
  await page.getByRole('link', { name: 'Körpergewicht erfassen' }).waitFor()
  await page.keyboard.press('Escape')
  assert.equal(
    await page.getByRole('dialog').count(),
    0,
    'Dialog ließ sich nicht mit Escape schließen',
  )
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.getByRole('button', { name: 'Sidebar einklappen' }).click()
  await page.getByRole('button', { name: 'Sidebar ausklappen' }).click()
  await page
    .getByRole('navigation', { name: 'Modulnavigation' })
    .getByRole('link', { name: 'Einstellungen' })
    .click()
  await page.getByRole('heading', { name: 'Einstellungen' }).waitFor()
  await page.locator('main section').getByLabel('Erscheinungsbild').selectOption('light')
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light')
  assert.equal(await page.getByLabel('Sprache').inputValue(), 'de')
  for (const width of [390, 430, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    for (const theme of ['light', 'dark']) {
      await page.locator('main section').getByLabel('Erscheinungsbild').selectOption(theme)
      assert.equal(await page.locator('html').getAttribute('data-theme'), theme)
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
        ),
        false,
        `Einstellungen: Überlauf ${width}px ${theme}`,
      )
      if (width === 390 || width === 1440)
        await page.screenshot({
          path: `qa-screenshots/einstellungen-${width}-${theme}.png`,
          fullPage: true,
        })
    }
  }
  await page.getByLabel('Zeitzone').fill('Europe/Berlin')
  await page.getByLabel('Gewichtseinheit').selectOption('lb')
  await page.getByLabel('Entfernungseinheit').selectOption('mi')
  await page.getByLabel('Volumeneinheit').selectOption('fl_oz')
  await page.getByLabel('Energieeinheit').selectOption('kJ')
  await page.getByLabel('Wochenbeginn').selectOption('0')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await page.getByText('Einstellungen gespeichert.').waitFor()
  await page.reload()
  await page.getByRole('heading', { name: 'Einstellungen' }).waitFor()
  assert.equal(await page.getByLabel('Zeitzone').inputValue(), 'Europe/Berlin')
  for (const [label, value] of [
    ['Gewichtseinheit', 'lb'],
    ['Entfernungseinheit', 'mi'],
    ['Volumeneinheit', 'fl_oz'],
    ['Energieeinheit', 'kJ'],
    ['Wochenbeginn', '0'],
  ])
    assert.equal(await page.getByLabel(label).inputValue(), value)
  await page.screenshot({ path: 'qa-screenshots/einstellungen-desktop.png', fullPage: true })
  await page.goto('http://127.0.0.1:5173/')
  await page.getByLabel('Benutzerkonto').click()
  await page.locator('header details').getByRole('link', { name: 'Einstellungen' }).click()
  await page.getByRole('heading', { name: 'Einstellungen' }).waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Mehr' }).click()
  await page.getByRole('dialog').getByRole('link', { name: 'Einstellungen' }).click()
  await page.getByRole('heading', { name: 'Einstellungen' }).waitFor()
  await page.screenshot({ path: 'qa-screenshots/einstellungen-mobil.png', fullPage: true })
  assert.equal(
    runtimeErrors.length,
    0,
    `React-/Browser-Laufzeitfehler: ${runtimeErrors.join('; ')}`,
  )
  assert.deepEqual(
    failedRequests,
    [],
    'Fehlgeschlagene API-Anfragen: ' + JSON.stringify(failedRequests),
  )
  console.log(
    'Einstellungen: Sidebar, Konto, Mobil, Direktaufruf, atomare Speicherung und erneutes Laden erfolgreich; keine Konsolen- oder API-Fehler',
  )
  console.log('Mobile Navigation und Schnelleingabe mit Körpergewichtsaktion geöffnet')
} catch (error) {
  await browser
    ?.contexts()[0]
    ?.pages()[0]
    ?.screenshot({ path: 'qa-screenshots/shell-failure.png', fullPage: true })
    .catch(() => {})
  console.error(
    error instanceof Error
      ? error.message
          .split('\n')
          .filter((line) => line.includes('waiting for') || line.includes('locator.'))
          .join('\n')
          .replace(/https?:\/\/\S+/g, '[URL entfernt]')
      : 'Unbekannter Fehler',
  )
  console.error(
    'Viewport-Test fehlgeschlagen:',
    error instanceof Error
      ? error.message.split('\n')[0].replace(/https?:\/\/\S+/g, '[URL entfernt]')
      : 'Unbekannter Fehler',
  )
  process.exitCode = 1
} finally {
  await browser?.close()
  server?.kill()
}

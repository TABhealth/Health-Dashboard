import './browser-policy.mjs'
// Real local browser/API test. Never loads cloud env files or records credentials.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdir } from 'node:fs/promises'
import { chromium, expect } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
const local = JSON.parse(
  execFileSync(
    process.execPath,
    ['node_modules/supabase/dist/supabase.js', 'status', '-o', 'json'],
    { encoding: 'utf8' },
  ),
)
assert.equal(local.API_URL, 'http://127.0.0.1:54321')
const key = local.PUBLISHABLE_KEY || local.ANON_KEY
const api = createClient(local.API_URL, key, { auth: { persistSession: false } })
const email = `synthetic-body-ui-${randomUUID()}@example.test`,
  password = `Synthetic-${randomUUID()}-9a!`
assert.ifError((await api.auth.signUp({ email, password })).error)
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
        env: {
          ...process.env,
          VITE_APP_ENV: 'local',
          VITE_SUPABASE_URL: local.API_URL,
          VITE_SUPABASE_PUBLISHABLE_KEY: key,
          VITE_APP_ORIGIN: 'http://127.0.0.1:5173',
        },
        stdio: 'ignore',
      },
    )
let browser
try {
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch('http://127.0.0.1:5173')).ok) break
    } catch {}
    await new Promise((r) => setTimeout(r, 200))
  }
  assert.equal(server?.exitCode ?? null, null)
  browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  })
  const page = await browser.newPage(),
    errors = [],
    hosts = new Set()
  page.on('pageerror', () => errors.push('runtime error'))
  page.on('response', (response) => {
    if (response.status() >= 400)
      errors.push(`HTTP ${response.status()} ${new URL(response.url()).pathname}`)
  })
  page.on('console', (message) => {
    if (message.type() === 'error')
      errors.push(
        message
          .text()
          .split('\n')[0]
          .replace(/https?:\/\/\S+/g, '[URL]'),
      )
  })
  page.on('request', (request) => hosts.add(new URL(request.url()).hostname))
  await page.goto('http://127.0.0.1:5173/login')
  await page.getByLabel('E-Mail').fill(email)
  await page.getByLabel('Passwort', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click()
  await page.waitForURL('http://127.0.0.1:5173/')
  await page.goto('http://127.0.0.1:5173/koerper')
  await expect(page.getByText('Noch keine Messungen vorhanden.', { exact: false })).toBeVisible()
  await mkdir('qa-screenshots/body', { recursive: true })
  async function screenshots(state) {
    for (const width of [390, 768, 1440])
      for (const theme of ['light', 'dark']) {
        await page.setViewportSize({ width, height: 960 })
        await page.emulateMedia({ colorScheme: theme })
        await page.evaluate(() => {
          localStorage.removeItem('health-os-theme')
        })
        await page.reload()
        await page.getByRole('button', { name: 'Messung erfassen', exact: true }).waitFor()
        await page.waitForLoadState('networkidle')
        await page.evaluate(() => document.fonts.ready)
        assert.ok(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          'horizontal overflow',
        )
        await page.screenshot({
          path: `qa-screenshots/body/${state}-${width}-${theme}.png`,
          fullPage: true,
        })
      }
  }
  await screenshots('empty')
  async function formScreenshots(state) {
    for (const width of [390, 768, 1440])
      for (const theme of ['light', 'dark']) {
        await page.setViewportSize({ width, height: 960 })
        await page.getByLabel('Erscheinungsbild', { exact: true }).selectOption(theme)
        assert.ok(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          'form overflow',
        )
        await page.screenshot({
          path: `qa-screenshots/body/${state}-${width}-${theme}.png`,
          fullPage: true,
        })
      }
    await page.getByLabel('Erscheinungsbild', { exact: true }).selectOption('system')
  }
  await page.getByRole('button', { name: 'Körpergröße & Ziel' }).click()
  await page.getByLabel('Körpergröße (cm)', { exact: true }).fill('180')
  await page.getByLabel('Körpergröße gültig ab').fill('2025-01-01')
  await page.getByLabel('Zielgewicht (kg)', { exact: true }).fill('90')
  await page.getByLabel('Ausgangsgewicht (kg)', { exact: true }).fill('81')
  await page.getByLabel('Startdatum', { exact: true }).fill('2026-01-01')
  await page.getByLabel('Zieltermin (optional)').fill('2027-01-01')
  await formScreenshots('settings-form')
  await page.getByRole('button', { name: 'Körperdaten speichern' }).click()
  await expect(page.getByText('Gespeichert.', { exact: true })).toBeVisible()
  // Use the existing central quick action, then the actual recording form.
  await page.getByRole('button', { name: 'Schnelleingabe', exact: true }).click()
  await page.getByRole('link', { name: 'Körpergewicht erfassen' }).click()
  await expect(page.getByRole('form', { name: 'Messung erfassen' })).toBeVisible()
  await page.getByLabel('Körpergewicht (kg)', { exact: true }).fill('81,25')
  await page.getByLabel('Messzeitpunkt', { exact: true }).fill('2026-01-02T10:00')
  await page.getByLabel('Notiz (optional)').fill('Synthetische Browsermessung')
  await page.getByText('Weitere Messwerte (optional)', { exact: true }).click()
  await page.getByLabel('Körperfettanteil (%)', { exact: true }).fill('18,5')
  await page.getByLabel('Körperwasseranteil (%)', { exact: true }).fill('101')
  await page.getByRole('button', { name: 'Messung speichern' }).click()
  await expect(page.getByRole('alert')).toContainText('Körperwasseranteil')
  await page.getByLabel('Körperwasseranteil (%)', { exact: true }).fill('')
  await formScreenshots('measurement-form')
  await page.getByRole('button', { name: 'Messung speichern' }).click()
  await expect(page.getByText('Gespeichert.', { exact: true })).toBeVisible()
  await page.reload()
  await page.getByText('Messwerthistorie', { exact: true }).click()
  await expect(page.getByText('Synthetische Browsermessung', { exact: true })).toBeVisible()
  await screenshots('filled')
  await page.getByText('Messwerthistorie', { exact: true }).click()
  await page.getByRole('button', { name: 'Korrigieren', exact: true }).click()
  await page.getByLabel('Körpergewicht (kg)', { exact: true }).fill('82')
  await page.getByRole('button', { name: 'Messung speichern' }).click()
  await expect(page.getByText('Gespeichert.', { exact: true })).toBeVisible()
  assert.equal(
    (
      await api
        .from('body_measurement_versions')
        .select('revision')
        .order('revision', { ascending: false })
    ).data[0].revision,
    2,
  )
  await page.goto('http://127.0.0.1:5173/')
  await expect(page.getByText('82 kg', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Beispieldaten ansehen' }).click()
  await expect(page.getByText('72,4 kg', { exact: true })).toBeVisible()
  await expect(page.getByText('82 kg', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Vorschau beenden' }).click()
  await expect(page.getByText('82 kg', { exact: true })).toBeVisible()
  await page.goto('http://127.0.0.1:5173/koerper')
  await page.getByText('Messwerthistorie', { exact: true }).click()
  page.once('dialog', (dialog) => dialog.dismiss())
  await page.getByRole('button', { name: 'Löschen', exact: true }).click()
  await expect(page.getByText('Synthetische Browsermessung', { exact: true })).toBeVisible()
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Löschen', exact: true }).click()
  await expect(page.getByText('Noch keine Messungen vorhanden.', { exact: false })).toBeVisible()
  await page.reload()
  await expect(page.getByText('Noch keine Messungen vorhanden.', { exact: false })).toBeVisible()
  await page.getByText('Änderungshistorie und Körperkonfiguration', { exact: true }).click()
  await expect(page.getByText(/Version 3 · Gelöscht/)).toBeVisible()
  await page.getByRole('button', { name: 'Messung erfassen', exact: true }).click()
  await page.setViewportSize({ width: 390, height: 900 })
  await page.getByLabel('Körpergewicht (kg)', { exact: true }).focus()
  await page.keyboard.type('83,2')
  await page.keyboard.press('Tab')
  assert.ok(
    await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle !== 'none'),
    'visible keyboard focus',
  )
  await page.screenshot({ path: 'qa-screenshots/body/form-390-dark.png', fullPage: true })
  assert.ok(
    [...hosts].every((x) => x === '127.0.0.1' || x === 'localhost'),
    'nonlocal browser request',
  )
  assert.deepEqual(errors, [])
  console.log(
    'Body browser: real local login, empty/filled views and both forms at 390/768/1440 light/dark, goals/height, quick action, decimal/optional validation, correction, dashboard/preview isolation, confirmed deletion, reload and keyboard focus passed. 25 screenshots; no runtime/console errors or cloud requests.',
  )
} finally {
  await browser?.close()
  server?.kill()
}

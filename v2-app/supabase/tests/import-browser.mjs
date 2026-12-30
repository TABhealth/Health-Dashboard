import './browser-policy.mjs'
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { chromium, expect } from '@playwright/test'
import { syntheticWithingsHistory } from '../../src/features/imports/synthetic.ts'
import { createMockWithingsAdapter } from '../../src/features/imports/mockAdapter.ts'
import { createLocalImportStore } from '../../src/features/imports/localStore.ts'
import { runImport } from '../../src/features/imports/engine.ts'
import { createBodyService } from '../../src/features/body/service.ts'
import { analyzeBody } from '../../src/features/body/analytics/analyze.ts'
import { dayInZone, addDays, defaultWindow } from '../../src/features/body/analytics/prepare.ts'
import { startImportMock } from './import-mock.mjs'
const config = JSON.parse(
  execFileSync(
    process.execPath,
    ['node_modules/supabase/dist/supabase.js', 'status', '-o', 'json'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  ),
)
assert.equal(config.API_URL, 'http://127.0.0.1:54321')
const key = config.PUBLISHABLE_KEY || config.ANON_KEY,
  serverKey = config.SECRET_KEY || config.SERVICE_ROLE_KEY
const make = (k) => createClient(config.API_URL, k, { auth: { persistSession: false } }),
  api = make(key),
  worker = make(serverKey)
const email = `synthetic-import-browser-${randomUUID()}@example.test`,
  password = `Synthetic-${randomUUID()}-9a!`
assert.ifError((await api.auth.signUp({ email, password })).error)
const owner = (await api.auth.getUser()).data.user.id
const connection = await worker.rpc('health_os_v2_import_connect_mock', {
  p_user_id: owner,
  p_provider_user_id: String(Date.now()),
})
assert.ifError(connection.error)
const job = await worker.rpc('health_os_v2_import_start', {
  p_connection_id: connection.data,
  p_request_id: randomUUID(),
})
assert.ifError(job.error)
// Use the synthetic account's calendar day, including the hour around local midnight.
const { data: profile, error: profileError } = await api
  .from('profiles')
  .select('timezone')
  .eq('id', owner)
  .single()
assert.ifError(profileError)
const today = dayInZone(new Date().toISOString(), profile.timezone)
const mock = await startImportMock(syntheticWithingsHistory(90, addDays(today, -1)))
let server, browser
try {
  const store = createLocalImportStore(serverKey),
    adapter = createMockWithingsAdapter(mock.origin)
  while ((await runImport(store, adapter, job.data)).state === 'continued') {
    /* bounded invocation */
  }
  const service = createBodyService(api, owner)
  await service.saveSettings({
    p_expected_revision: 0,
    p_client_request_id: randomUUID(),
    p_height_cm: 180,
    p_height_valid_from: '2020-01-01T00:00:00Z',
    p_target_weight_kg: 88,
    p_start_date: addDays(today, -89),
    p_target_date: addDays(today, 365),
    p_baseline_weight_kg: 80,
  })
  const state = await service.load()
  assert.equal(state.current.length, 90)
  const analysis = analyzeBody(state, profile.timezone, defaultWindow, {
    start: addDays(today, -89),
    end: today,
  })
  server = process.argv.includes('--reuse-local-vite')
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
            VITE_SUPABASE_URL: config.API_URL,
            VITE_SUPABASE_PUBLISHABLE_KEY: key,
            VITE_APP_ORIGIN: 'http://127.0.0.1:5173',
          },
          stdio: 'ignore',
        },
      )
  for (let i = 0; i < 80; i++) {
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
  const context = await browser.newContext(),
    errors = [],
    blocked = []
  await context.route('**/*', (route) => {
    if (!['127.0.0.1', 'localhost'].includes(new URL(route.request().url()).hostname)) {
      blocked.push('external')
      return route.abort()
    }
    return route.continue()
  })
  const page = await context.newPage()
  page.on('pageerror', () => errors.push('runtime'))
  await page.goto('http://127.0.0.1:5173/login')
  await page.getByLabel('E-Mail', { exact: true }).fill(email)
  await page.getByLabel('Passwort', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click()
  await page.waitForURL('http://127.0.0.1:5173/')
  for (const path of ['koerper', ''])
    for (const width of [390, 768, 1440])
      for (const theme of ['light', 'dark']) {
        await page.setViewportSize({ width, height: 960 })
        await page.goto('http://127.0.0.1:5173/' + path)
        await page.getByLabel('Erscheinungsbild', { exact: true }).selectOption(theme)
        if (path) {
          await expect(
            page.getByRole('img', { name: /Körpergewicht im Zeitverlauf/ }),
          ).toBeVisible()
          await expect(page.getByText('Withings', { exact: false }).first()).toBeVisible()
          const line = page.locator('path[data-series="seven"]')
          await expect(line).toBeVisible()
          assert.ok(
            await line.evaluate((path) => {
              const style = getComputedStyle(path)
              const box = path.getBBox()
              const frame = path.ownerSVGElement.viewBox.baseVal
              return (
                path.getTotalLength() > 0 &&
                style.stroke !== 'none' &&
                parseFloat(style.strokeWidth) > 0 &&
                path.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
                box.x < frame.width &&
                box.x + box.width > 0 &&
                box.y < frame.height &&
                box.y + box.height > 0
              )
            }),
            'imported trend is not visible inside the chart',
          )
        } else {
          const card = page.getByRole('article', { name: 'Gewicht im Hauptdashboard' })
          await expect(card.locator('.dash-number')).toHaveText('—')
          await expect(card.locator('.dash-detail,.dash-spark')).toHaveCount(0)
          await expect(card.locator('a')).toHaveAccessibleName('Gewicht —')
          const plot = page.locator('.dash-weight')
          await expect(plot.locator('[data-series-group=raw] circle')).toHaveCount(
            analysis.weights.filter(
              (p) => p.day >= addDays(today, -6) && p.day <= today && p.kind === 'measured',
            ).length,
          )
          await expect(plot.locator('[data-series]')).toHaveCount(1)
        }
        await page.waitForLoadState('networkidle')
        await page.keyboard.press('Tab')
        assert.ok(await page.evaluate(() => document.activeElement !== document.body))
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      }
  await page.goto('http://127.0.0.1:5173/koerper')
  await page.getByText('Weitere Messwerte', { exact: true }).click()
  assert.equal(
    await page.getByRole('button', { name: 'Korrigieren', exact: true }).count(),
    0,
    'imported measurements must not offer manual edits',
  )
  assert.equal(await page.getByRole('button', { name: 'Löschen', exact: true }).count(), 0)
  assert.deepEqual(errors, [])
  assert.deepEqual(blocked, [])
  console.log(
    'Import browser passed: real local mock import, normal login, existing body/dashboard analyses, visible 7-day SVG trend, protected imported history, keyboard and 12 light/dark layouts at 390/768/1440; no provider/cloud requests.',
  )
} catch (error) {
  const line = error.stack?.match(/import-browser\.mjs:(\d+)/)?.[1]
  console.error(
    'Local import browser failed at line ' +
      (line ?? 'unknown') +
      '; credential and URL details suppressed.',
  )
  process.exitCode = 1
} finally {
  await browser?.close()
  server?.kill()
  await mock.close()
}

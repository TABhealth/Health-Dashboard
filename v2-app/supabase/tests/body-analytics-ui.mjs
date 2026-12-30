import './browser-policy.mjs'
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { chromium, expect } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import { syntheticHistory } from '../../src/features/body/analytics/synthetic.ts'
import { addDays, dayInZone } from '../../src/features/body/analytics/prepare.ts'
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
const email = `synthetic-analytics-ui-${randomUUID()}@example.test`,
  password = `Synthetic-${randomUUID()}-9a!`
assert.ifError((await api.auth.signUp({ email, password })).error)
const other = createClient(local.API_URL, key, { auth: { persistSession: false } }),
  otherEmail = `synthetic-analytics-empty-${randomUUID()}@example.test`,
  otherPassword = `Synthetic-${randomUUID()}-9a!`
assert.ifError((await other.auth.signUp({ email: otherEmail, password: otherPassword })).error)
const today = dayInZone(new Date().toISOString(), 'UTC'),
  start = addDays(today, -119)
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
  const context = await browser.newContext({ hasTouch: true }),
    page = await context.newPage(),
    errors = [],
    hosts = new Set()
  page.on('pageerror', () => errors.push('runtime error'))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push('console error')
  })
  page.on('request', (request) => hosts.add(new URL(request.url()).hostname))
  page.on('response', (response) => {
    if (response.status() >= 400)
      errors.push(`HTTP ${response.status()} ${new URL(response.url()).pathname}`)
  })
  async function login(email, password) {
    await page.goto('http://127.0.0.1:5173/login')
    await page.getByLabel('E-Mail').fill(email)
    await page.getByLabel('Passwort', { exact: true }).fill(password)
    await page.getByRole('button', { name: 'Anmelden', exact: true }).click()
    await page.waitForURL('http://127.0.0.1:5173/')
  }
  await login(email, password)
  await page.goto('http://127.0.0.1:5173/koerper')
  await expect(
    page.getByText('Noch keine gültigen Messwerte in diesem Zeitraum vorhanden.', { exact: true }),
  ).toBeVisible()
  async function checkLayouts(interact = false) {
    for (const width of [390, 768, 1440])
      for (const theme of ['light', 'dark']) {
        await page.setViewportSize({ width, height: 960 })
        await page.getByLabel('Erscheinungsbild', { exact: true }).selectOption(theme)
        await page.waitForLoadState('networkidle')
        await page.evaluate(() => document.fonts.ready)
        assert.ok(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          'horizontal overflow',
        )

        if (interact) {
          const plot = page.locator('.body-plot svg')
          await plot.scrollIntoViewIfNeeded()
          const geometry = () =>
            page.evaluate(() =>
              ['.body-plot svg', '.body-chart-panel', '.body-analysis-grid'].map((selector) => {
                const rect = document.querySelector(selector).getBoundingClientRect()
                return [rect.top + scrollY, rect.height, rect.width]
              }),
            )
          const baseline = await geometry()
          const tooltip = page.getByRole('tooltip')
          for (const action of [
            () => plot.hover(),
            () => plot.tap(),
            async () => {
              await plot.focus()
              await page.keyboard.press('End')
            },
          ]) {
            await action()
            await expect(tooltip).toBeVisible()
            await expect(tooltip).toContainText('kg')
            assert.deepEqual(await geometry(), baseline)
            assert.ok(
              await tooltip.evaluate((el) => {
                const r = el.getBoundingClientRect()
                return (
                  r.left >= 0 &&
                  r.right <= innerWidth &&
                  getComputedStyle(el).position === 'absolute'
                )
              }),
            )
            await page.keyboard.press('Escape')
            await expect(tooltip).toHaveCount(0)
            assert.deepEqual(await geometry(), baseline)
          }
        }
        assert.ok(
          await page.locator('.body-chart-panel svg[role=img]').evaluateAll((svgs) =>
            svgs.every((svg) => {
              const boxes = [...svg.querySelectorAll('text[paint-order]')]
                .map((t) => t.getBoundingClientRect())
                .sort((a, b) => a.left - b.left)
              return (
                getComputedStyle(svg).backgroundColor === 'rgba(0, 0, 0, 0)' &&
                boxes.every((r, i) => !i || r.left >= boxes[i - 1].right)
              )
            }),
          ),
        )
      }
  }
  await checkLayouts()
  const fixture = syntheticHistory(start, 120)
  for (let i = 0; i < fixture.current.length; i += 10)
    await Promise.all(
      fixture.current.slice(i, i + 10).map(async (m) => {
        assert.ifError(
          (
            await api.rpc('health_os_v2_save_body_measurement', {
              p_measurement_id: m.measurement_id,
              p_expected_revision: 0,
              p_client_request_id: randomUUID(),
              p_measured_at: m.measured_at,
              p_timezone: 'UTC',
              p_notes: '',
              p_values: m.body_measurement_values.map((v) => ({
                metric_code: v.metric_code,
                value: v.value,
                value_kind: v.value_kind,
              })),
            })
          ).error,
        )
      }),
    )
  assert.ifError(
    (
      await api.rpc('health_os_v2_save_body_settings', {
        p_expected_revision: 0,
        p_client_request_id: randomUUID(),
        p_height_cm: 180,
        p_height_valid_from: '2020-01-01T00:00:00Z',
        p_target_weight_kg: 88,
        p_start_date: start,
        p_target_date: addDays(today, 365),
        p_baseline_weight_kg: 80,
      })
    ).error,
  )
  await page.reload()
  await expect(page.getByRole('img', { name: /Körpergewicht im Zeitverlauf/ })).toBeVisible()
  await checkLayouts(true)
  await page.locator('.body-options > summary').click()
  const chart = page.getByRole('img', { name: /Körpergewicht im Zeitverlauf/ })
  await chart.focus()
  await page.keyboard.press('Home')
  await expect(page.locator('.body-plot [aria-live]')).toContainText('kg')
  await page.getByRole('checkbox', { name: 'Einzelmessungen', exact: true }).check()
  await expect(page.locator('.body-plot [aria-live]')).toContainText('Messpunkt mit Maus')
  await chart.tap()
  await expect(page.locator('.body-plot [aria-live]')).not.toContainText('Messpunkt mit Maus')
  for (const name of ['Einzelmessungen', '30-Tage-Trend']) {
    await page.getByRole('checkbox', { name, exact: true }).check()
    await expect(page.getByRole('checkbox', { name, exact: true })).toBeChecked()
  }
  await page.getByRole('checkbox', { name: 'Tagesauswahl', exact: true }).uncheck()
  await expect(page.getByRole('checkbox', { name: 'Tagesauswahl', exact: true })).not.toBeChecked()
  for (const value of ['7', '30', '90', '180', '365', 'all']) {
    await page.getByLabel(/^Zeitraum/).selectOption(value)
    await expect(page.getByRole('img', { name: /Körpergewicht im Zeitverlauf/ })).toBeVisible()
  }
  await page.getByLabel(/^Zeitraum/).selectOption('custom')
  await page.getByLabel('Von', { exact: true }).fill(addDays(today, -29))
  await page.getByLabel('Bis', { exact: true }).fill(today)
  await expect(page.getByRole('img', { name: /Körpergewicht im Zeitverlauf/ })).toBeVisible()
  // A deliberately missing day still has a legitimate rolling trend from preceding days.
  await page.getByLabel('Von', { exact: true }).fill(addDays(start, 5))
  await page.getByLabel('Bis', { exact: true }).fill(addDays(start, 5))
  await expect(page.getByRole('img', { name: /Körpergewicht im Zeitverlauf/ })).toBeVisible()
  await page.getByLabel('Von', { exact: true }).fill(addDays(today, -29))
  await page.getByLabel('Bis', { exact: true }).fill(today)
  await page.locator('.body-options > summary').click()
  await page.getByLabel('Messfenster von', { exact: true }).fill('11:00')
  await expect(page.getByRole('alert')).toContainText('Startzeit')
  await page.getByLabel('Messfenster von', { exact: true }).fill('04:00')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.locator('.body-options > summary').click()
  for (const metric of [
    'body_fat_percent',
    'fat_mass',
    'fat_free_mass',
    'muscle_mass',
    'bone_mass',
    'water_percent',
    'water_mass',
    'visceral_fat_index',
    'scale_heart_rate',
    'basal_metabolic_rate',
    'bmi',
  ]) {
    await page.getByLabel(/^Messwert im Diagramm/).selectOption(metric)
    if (metric === 'body_fat_percent' || metric === 'bmi')
      await expect(page.getByRole('img')).toBeVisible()
    else
      await expect(
        page.getByText('Noch keine gültigen Messwerte in diesem Zeitraum vorhanden.', {
          exact: true,
        }),
      ).toBeVisible()
  }
  await page.getByLabel(/^Messwert im Diagramm/).selectOption('body_fat_percent')
  await checkLayouts()
  await page.getByLabel(/^Messwert im Diagramm/).selectOption('weight')
  await page.getByLabel(/^Zeitraum/).selectOption('90')
  for (const title of [
    'Zielentwicklung',
    'Veränderungsraten',
    'Prognose',
    'Statistik',
    'Monatsvergleich',
  ])
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
  for (const removed of [
    'Berechnungsregeln',
    'Datenqualität und Messwertverfügbarkeit',
    'Messwerthistorie',
    'Änderungshistorie und Körperkonfiguration',
    'Zur Einordnung',
    'Diagrammdaten als Text',
  ])
    await expect(page.getByText(removed, { exact: true })).toHaveCount(0)
  await expect(page.getByTestId('forecast')).toContainText('Bedingte Zielschätzung')
  await checkLayouts()
  await page.goto('http://127.0.0.1:5173/')
  const dashboardChart = page.locator('.dash-weight svg[role=img]')
  await expect(dashboardChart).toBeVisible()
  const dashboardWeight = page.getByRole('article', { name: 'Gewicht im Hauptdashboard' })
  const measured = fixture.current
    .find((m) => m.local_date === today)
    .body_measurement_values.find((v) => v.metric_code === 'weight')
  await expect(dashboardWeight.locator('.dash-number')).toHaveText(
    new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 }).format(measured.value) + ' kg',
  )
  await expect(dashboardWeight.locator('.dash-detail,.dash-spark')).toHaveCount(0)
  await expect(page.locator('.dash-weight details,.dash-weight .body-legend')).toHaveCount(0)
  await expect(page.getByText('Letzte 7 Tage', { exact: true })).toHaveCount(0)
  for (const width of [390, 768, 1440])
    for (const theme of ['light', 'dark']) {
      await page.setViewportSize({ width, height: 960 })
      await page.getByLabel('Erscheinungsbild', { exact: true }).selectOption(theme)
      await page.waitForLoadState('networkidle')
      await dashboardChart.scrollIntoViewIfNeeded()
      const geometry = () =>
        page.evaluate(() =>
          Array.from(
            document.querySelectorAll(
              '.dash-slot:not(.full) > :first-child,.dash-weight svg[role=img]',
            ),
            (el) => [
              el.getBoundingClientRect().top + scrollY,
              el.offsetHeight ?? el.getBoundingClientRect().height,
            ],
          ),
        )
      const before = await geometry()
      const rows = new Map()
      for (const [y, h] of before.slice(0, -1)) {
        if (rows.has(y)) assert.equal(rows.get(y), h, 'unequal panel height')
        rows.set(y, h)
      }
      assert.ok(new Set(rows.values()).size > 1, 'rows should fit their own contents')
      if (width === 390) assert.equal(rows.size, before.length - 1)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      for (const interact of [
        () => dashboardChart.hover(),
        () => dashboardChart.tap(),
        async () => {
          await dashboardChart.focus()
          await page.keyboard.press('End')
        },
      ]) {
        await interact()
        await expect(page.getByRole('tooltip')).toContainText('kg')
        assert.deepEqual(await geometry(), before)
        await page.keyboard.press('Escape')
        await expect(page.getByRole('tooltip')).toHaveCount(0)
        assert.deepEqual(await geometry(), before)
      }
    }
  await page.getByLabel('Benutzerkonto').click()
  await page.getByRole('button', { name: 'Abmelden', exact: true }).click()
  await page.waitForURL('**/login')
  await login(otherEmail, otherPassword)
  await page.goto('http://127.0.0.1:5173/koerper')
  await expect(
    page.getByText('Noch keine gültigen Messwerte in diesem Zeitraum vorhanden.', { exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('img')).toHaveCount(0)
  assert.ok(
    [...hosts].every((h) => h === '127.0.0.1' || h === 'localhost'),
    'nonlocal request',
  )
  assert.deepEqual(errors, [])
  console.log(
    'Body analytics browser: real local history, all filters/metrics, missing data, series toggles, keyboard/touch tooltips, goals/statistics/tooltip layout, dashboard weight and responsive rows and account isolation passed. no browser errors or cloud requests.',
  )
} finally {
  await browser?.close()
  server?.kill()
}

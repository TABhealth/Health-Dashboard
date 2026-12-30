import './browser-policy.mjs'
// Read-only review of the existing local synthetic demo. Never changes its password or body data.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { chromium } from '@playwright/test'
import { createBodyService } from '../../src/features/body/service.ts'
import { analyzeBody } from '../../src/features/body/analytics/analyze.ts'
import { dayInZone, addDays, defaultWindow } from '../../src/features/body/analytics/prepare.ts'
const stage = process.argv[2] || 'before'
assert.ok(['before', 'after', 'minimal'].includes(stage))
const corrected = stage !== 'before'
const demo = JSON.parse(readFileSync('.tmp/local-body-demo.json', 'utf8'))
assert.equal(demo.apiUrl, 'http://127.0.0.1:54321')
assert.ok(/^synthetic-body-demo-.*@example\.test$/.test(demo.email))
const config = JSON.parse(
  execFileSync(
    process.execPath,
    ['node_modules/supabase/dist/supabase.js', 'status', '-o', 'json'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  ),
)
assert.equal(config.API_URL, demo.apiUrl)
const options = { auth: { persistSession: false, autoRefreshToken: false } }
const admin = createClient(demo.apiUrl, config.SERVICE_ROLE_KEY || config.SECRET_KEY, options)
const publicKey = config.PUBLISHABLE_KEY || config.ANON_KEY
const api = createClient(demo.apiUrl, publicKey, options)
const link = await admin.auth.admin.generateLink({ type: 'magiclink', email: demo.email })
assert.ifError(link.error)
const verified = await api.auth.verifyOtp({
  token_hash: link.data.properties.hashed_token,
  type: 'magiclink',
})
assert.ifError(verified.error)
assert.equal(verified.data.user.id, demo.userId)
const session = verified.data.session
const profile = await api.from('profiles').select('timezone').eq('id', demo.userId).single()
assert.ifError(profile.error)
const zone = profile.data.timezone,
  today = dayInZone(new Date().toISOString(), zone)
const service = createBodyService(api, demo.userId),
  snapshot = await service.load()
const fingerprint = JSON.stringify(snapshot)
const analysis = analyzeBody(snapshot, zone, defaultWindow, {
  start: addDays(today, -89),
  end: today,
})
const report = {
  stage,
  zone,
  today,
  measurements: snapshot.current.length,
  trend7: analysis.endSeven,
  trend30: analysis.endThirty,
  goalCreated: snapshot.settings[0]?.created_at,
  series: analysis.series.map((s) => ({
    id: s.id,
    count: s.points.length,
    initiallyVisible: s.initiallyVisible !== false,
  })),
  rendered: [],
}
let server, browser
try {
  let running = false
  try {
    running = (await fetch('http://127.0.0.1:5173/src/main.tsx')).ok
  } catch {}
  if (!running) {
    server = spawn(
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
          VITE_SUPABASE_URL: demo.apiUrl,
          VITE_SUPABASE_PUBLISHABLE_KEY: publicKey,
          VITE_APP_ORIGIN: 'http://127.0.0.1:5173',
        },
        stdio: 'ignore',
      },
    )
    for (let i = 0; i < 50; i++) {
      try {
        if ((await fetch('http://127.0.0.1:5173')).ok) break
      } catch {}
      await new Promise((r) => setTimeout(r, 200))
    }
  }
  browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  })
  const context = await browser.newContext(),
    blocked = [],
    errors = []
  await context.route('**/*', (route) => {
    if (!['127.0.0.1', 'localhost'].includes(new URL(route.request().url()).hostname)) {
      blocked.push('nonlocal request')
      return route.abort()
    }
    return route.continue()
  })
  const page = await context.newPage()
  page.on('pageerror', () => errors.push('runtime error'))
  await page.goto('http://127.0.0.1:5173/login')
  await page.evaluate(
    async ({ session, key }) => {
      const { createLocalClient } = await import('/src/lib/supabase.ts')
      const client = createLocalClient('http://127.0.0.1:54321', key)
      const { error } = await client.auth.setSession({
        access_token: session.access_token,
        refresh_token: session.refresh_token,
      })
      if (error) throw Error('Local session initialization failed')
    },
    { session, key: publicKey },
  )
  mkdirSync('qa-screenshots/body-review', { recursive: true })
  for (const path of ['koerper', ''])
    for (const width of [390, 768, 1440])
      for (const theme of ['light', 'dark']) {
        await page.setViewportSize({ width, height: 960 })
        await page.goto('http://127.0.0.1:5173/' + path)
        await page.getByRole('heading', { level: 1 }).waitFor()
        await page.getByLabel('Erscheinungsbild', { exact: true }).selectOption(theme)
        await page.waitForLoadState('networkidle')
        await page.evaluate(() => document.fonts.ready)
        assert.ok(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          'horizontal overflow',
        )
        await page.screenshot({
          path: `qa-screenshots/body-review/${stage}-${path || 'dashboard'}-${width}-${theme}.png`,
          fullPage: true,
        })
      }
  await page.goto('http://127.0.0.1:5173/koerper')
  await page.getByRole('img').first().waitFor()
  if (corrected) await page.getByText('Datenreihen & Erläuterungen', { exact: true }).click()
  for (const s of analysis.series) {
    const checkbox = page.getByRole('checkbox', { name: s.label, exact: true })
    if (await checkbox.count()) await checkbox.check()
  }
  report.rendered = await page.locator('svg path[data-series]').evaluateAll((paths) =>
    paths.map((p) => {
      const style = getComputedStyle(p),
        b = p.getBBox()
      return {
        id: p.getAttribute('data-series'),
        stroke: style.stroke,
        fill: style.fill,
        strokeWidth: style.strokeWidth,
        length: p.getTotalLength(),
        bbox: { width: b.width, height: b.height },
        lineCommands: (p.getAttribute('d').match(/L/g) || []).length,
      }
    }),
  )
  if (corrected) {
    const trendInfo = page.getByLabel('Informationen: 7-Tage-Trend', { exact: true })
    const explanation = page.getByText(/Mittel der repräsentativen Tagesgewichte/)
    assert.equal(await explanation.isVisible(), false)
    await trendInfo.focus()
    await page.keyboard.press('Enter')
    assert.equal(await explanation.isVisible(), true)
    await page.keyboard.press('Escape')
    assert.equal(await explanation.isVisible(), false)
    assert.ok(await trendInfo.evaluate((node) => node === document.activeElement))
    const touch = await browser.newContext({
      viewport: { width: 390, height: 960 },
      hasTouch: true,
      storageState: await context.storageState(),
    })
    // Same local session; no additional account and no credential artifact.
    await touch.route('**/*', (route) =>
      ['127.0.0.1', 'localhost'].includes(new URL(route.request().url()).hostname)
        ? route.continue()
        : route.abort(),
    )
    const touchPage = await touch.newPage()
    await touchPage.goto('http://127.0.0.1:5173/koerper')
    await touchPage.getByLabel('Informationen: 7-Tage-Trend', { exact: true }).tap()
    assert.equal(
      await touchPage.getByText(/Mittel der repräsentativen Tagesgewichte/).isVisible(),
      true,
    )
    await touchPage.getByLabel('Informationen: 7-Tage-Trend', { exact: true }).tap()
    assert.equal(
      await touchPage.getByText(/Mittel der repräsentativen Tagesgewichte/).isVisible(),
      false,
    )
    await touch.close()
    report.informationDisclosure = {
      keyboard: true,
      escapeAndFocus: true,
      touch: true,
      hiddenInitially: true,
    }
    report.paintChecks = []
    const svg = page.getByRole('img').first()
    for (const width of [390, 768, 1440])
      for (const theme of ['light', 'dark']) {
        await page.setViewportSize({ width, height: 960 })
        await page.getByLabel('Erscheinungsbild', { exact: true }).selectOption(theme)
        await page.waitForLoadState('networkidle')
        for (const s of analysis.series.filter((s) => s.points.length > 0)) {
          const group = page.locator(`[data-series-group="${s.id}"]`)
          assert.equal(await group.count(), 1)
          const painted = await svg.screenshot({ animations: 'disabled' })
          await group.evaluate((g) => (g.style.visibility = 'hidden'))
          const hidden = await svg.screenshot({ animations: 'disabled' })
          await group.evaluate((g) => (g.style.visibility = ''))
          assert.ok(!painted.equals(hidden), `Series has no visible pixel contribution: ${s.id}`)
          report.paintChecks.push({ width, theme, id: s.id, visiblePixels: true })
          const checkbox = page.getByRole('checkbox', { name: s.label, exact: true })
          await checkbox.uncheck()
          assert.equal(await group.count(), 0)
          await checkbox.check()
          assert.equal(await group.count(), 1)
        }
      }
    await page.goto('http://127.0.0.1:5173/')
    const card = page.getByRole('article', { name: 'Gewicht im Hauptdashboard' })
    await page.locator('.dash-weight svg[role=img]').waitFor()
    const measurement = analysis.weights
      .filter((p) => p.day === today && p.kind === 'measured')
      .at(-1)
    assert.equal(
      await card.locator('.dash-number').textContent(),
      measurement
        ? new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 }).format(measurement.value) +
            ' kg'
        : '—',
    )
    await page
      .getByRole('article', { name: 'Gewichtsentwicklung im Hauptdashboard' })
      .getByRole('img')
      .waitFor()
    report.dashboardMatchesBody = true
    await page.evaluate(async () => {
      const harness = await import('/src/test/ChartHarness.tsx')
      harness.renderHistoricalChartFixture()
    })
    const fixture = page.locator('#chart-fixture'),
      fixtureSvg = fixture.getByRole('img')
    await fixture.locator('[data-series-group="path"]').waitFor()
    report.fixturePaintChecks = []
    for (const id of ['path', 'target', 'isolated']) {
      const group = fixture.locator(`[data-series-group="${id}"]`)
      const shown = await fixtureSvg.screenshot({ animations: 'disabled' })
      await group.evaluate((g) => (g.style.visibility = 'hidden'))
      const hidden = await fixtureSvg.screenshot({ animations: 'disabled' })
      await group.evaluate((g) => (g.style.visibility = ''))
      assert.ok(!shown.equals(hidden), `Historical fixture is not painted: ${id}`)
      report.fixturePaintChecks.push({ id, visiblePixels: true })
    }
    assert.equal(await fixture.locator('[data-series-group="isolated"] circle').count(), 2)
    await fixture.screenshot({ path: `qa-screenshots/body-review/${stage}-historical-fixture.png` })
  }
  assert.deepEqual(blocked, [])
  assert.deepEqual(errors, [])
  assert.equal(
    JSON.stringify(await service.load()),
    fingerprint,
    'Demo body data changed during read-only review',
  )
  mkdirSync('node_modules/.tmp', { recursive: true })
  writeFileSync(`node_modules/.tmp/body-review-${stage}.json`, JSON.stringify(report, null, 2))
  console.log(JSON.stringify(report, null, 2))
} catch (error) {
  console.error(
    `Local browser review failed (${error?.name || 'error'}); no credential or URL details logged.`,
  )
  process.exitCode = 1
} finally {
  await browser?.close()
  server?.kill()
  await api.auth.signOut({ scope: 'local' })
}

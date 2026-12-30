import { expect } from '@playwright/test'
import assert from 'node:assert/strict'
import { generateImportToken, tokenHash } from '../../src/features/health-export/handler.ts'
export async function verifyAppleModules({ a, b, page, send, source }) {
  const day = new Date().toISOString().slice(0, 10),
    yesterday = new Date(Date.parse(day) - 86400000).toISOString().slice(0, 10),
    token = generateImportToken()
  assert.ok(
    !(
      await a.client.rpc('hae_issue', {
        p_scopes: ['activity', 'vitals', 'fitness', 'workouts', 'sleep'],
        p_digest: await tokenHash(token),
        p_zone: 'Europe/Berlin',
        p_source: 'Synthetic health automation',
        p_version: 2,
        p_kind: 'sample',
      })
    ).error,
  )
  const date = day + ' 07:00:00 +0100'
  const metric = (name, units, qty) => ({ name, units, data: [{ date, qty, source }] })
  const body = {
    data: {
      metrics: [
        metric('resting_heart_rate', 'count/min', 58),
        metric('heart_rate_variability', 'ms', 51),
        metric('respiratory_rate', 'count/min', 14),
        metric('oxygen_saturation', '%', 98),
        {
          name: 'heart_rate',
          units: 'count/min',
          data: [{ date, source, Min: 55, Avg: 70, Max: 100 }],
        },
        metric('apple_exercise_time', 'min', 42),
        metric('active_energy', 'kcal', 250),
        metric('vo2_max', 'mL/min·kg', 44),
        {
          name: 'sleep_analysis',
          units: 'hr',
          data: [
            {
              date: yesterday + ' 22:30:00 +0100',
              end: day + ' 05:30:00 +0100',
              value: 'In Bed',
              qty: 7,
              source,
            },
            {
              date: yesterday + ' 23:00:00 +0100',
              end: day + ' 01:00:00 +0100',
              value: 'Core',
              qty: 2,
              source,
            },
            {
              date: day + ' 01:00:00 +0100',
              end: day + ' 05:00:00 +0100',
              value: 'Deep',
              qty: 4,
              source,
            },
            {
              date: day + ' 05:00:00 +0100',
              end: day + ' 05:30:00 +0100',
              value: 'Awake',
              qty: 0.5,
              source,
            },
          ],
        },
      ],
      workouts: [
        {
          id: '00000000-0000-4000-8000-000000000022',
          name: 'Running',
          source: { name: source },
          start: day + ' 08:00:00 +0100',
          end: day + ' 08:42:00 +0100',
          duration: 2520,
          distance: { qty: 5, units: 'km' },
          elevationUp: { qty: 42, units: 'm' },
          avgSpeed: { qty: 2, units: 'm/s' },
          heartRateData: [
            {
              date: day + ' 08:10:00 +0100',
              units: 'count/min',
              Min: 120,
              Avg: 140,
              Max: 160,
              source,
            },
          ],
        },
      ],
    },
  }
  assert.equal(await send(body, token), 204)
  for (let offset = 2; offset <= 9; offset++) {
    const when = new Date(Date.parse(day) - offset * 86400000).toISOString().slice(0, 10),
      historical = structuredClone(body)
    delete historical.data.workouts
    historical.data.metrics = historical.data.metrics.filter((m) => m.name !== 'sleep_analysis')
    for (const m of historical.data.metrics) {
      m.data[0].date = when + ' 07:00:00 +0100'
      if (!['heart_rate', 'oxygen_saturation'].includes(m.name)) m.data[0].qty += offset / 2
    }
    historical.data.metrics.push({
      name: 'sleep_analysis',
      units: 'hr',
      data: [
        {
          date: when + ' 01:00:00 +0100',
          end: when + ' 0' + (5 + (offset % 3)) + ':00:00 +0100',
          qty: 4 + (offset % 3),
          value: 'Core',
          source,
        },
      ],
    })
    assert.equal(await send(historical, token), 204)
  }
  const args = { p_from: yesterday, p_to: day },
    own = await a.client.rpc('apple_health_report', args)
  assert.ok(!own.error, own.error?.code)
  assert.equal(own.data.workouts.length, 1)
  assert.equal(own.data.segments.length, 4)
  assert.equal(own.data.workouts[0].performance.workout_distance.value, 5000)
  assert.equal(own.data.workouts[0].heart_rate, 140)
  const other = await b.client.rpc('apple_health_report', args)
  for (const key of ['daily', 'segments', 'workouts']) assert.deepEqual(other.data[key], [])
  const errors = []
  page.on('pageerror', () => errors.push('runtime error'))
  async function views(filled) {
    for (const width of [390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      for (const theme of ['light', 'dark']) {
        await page.goto('http://127.0.0.1:5173/einstellungen')
        await page.getByLabel('Erscheinungsbild', { exact: true }).selectOption(theme)
        for (const path of ['vitalwerte', 'schlaf', 'aktivitaet']) {
          await page.goto('http://127.0.0.1:5173/' + path)
          await expect(page.getByLabel(/Zeitraum/).first()).toBeVisible()
          await expect(
            page.getByRole('navigation', { name: 'Apple Health', exact: true }),
          ).toHaveCount(0)
          await expect(
            page.getByText(/Importwerte korrigieren|Quellen und Synchronisation/),
          ).toHaveCount(0)
          if (path !== 'aktivitaet') {
            const tiles = page.locator('.health-tiles')
            await expect(tiles.locator('article')).toHaveCount(path === 'schlaf' ? 6 : 5)
            if (width === 390 || path === 'schlaf' || width === 1440)
              assert.equal(
                await tiles.evaluate(
                  (el) => getComputedStyle(el).gridTemplateColumns.split(' ').length,
                ),
                width === 390 ? 2 : width === 768 ? 3 : path === 'schlaf' ? 6 : 5,
              )
            if (filled) {
              const plot = page.locator('.end-plot svg')
              await expect(plot).toBeVisible()
              await plot.focus()
              await page.keyboard.press('End')
              await expect(page.getByRole('tooltip')).toContainText(
                path === 'schlaf' ? '6 h 0 min' : 'Schläge/min',
              )
              await page.keyboard.press('ArrowLeft')
              await expect(page.getByRole('tooltip')).toContainText('—')
              await page.keyboard.press('Escape')
              if (path === 'vitalwerte') await expect(plot.locator('[data-band]')).toBeAttached()
              else await expect(page.locator('.end-time-axis')).toBeVisible()
            } else {
              await expect(tiles.locator('.dash-spark')).toHaveCount(0)
              await expect(tiles.locator('.health-number').filter({ hasText: '—' })).toHaveCount(
                path === 'schlaf' ? 6 : 5,
              )
            }
          }
          if (path === 'vitalwerte') {
            await expect(page.getByText('SpO₂', { exact: true }).first()).toBeVisible()
            if (filled)
              await expect(
                page
                  .getByLabel('Vitalwerte im Überblick')
                  .getByText('58 Schläge/min', { exact: true }),
              ).toBeVisible()
          }
          if (path === 'schlaf') {
            await expect(
              page.getByRole('heading', { name: 'Hypnogramm', exact: true }),
            ).toBeVisible()
            await expect(
              page.getByRole('heading', { name: 'Schlafphasenverteilung', exact: true }),
            ).toBeVisible()
            await expect(page.getByText('Schlafeffizienz', { exact: true })).toBeVisible()
            if (filled) {
              await expect(page.getByText('6 h 0 min', { exact: true }).first()).toBeVisible()
              await expect(page.getByText('85,7 %', { exact: true })).toBeVisible()
            } else
              await expect(
                page.getByText('Für diese Nacht liegen keine einzelnen Schlafintervalle vor.'),
              ).toBeVisible()
          }
          if (path === 'aktivitaet') {
            await expect(page.getByRole('img', { name: 'Aktivitätsringe' })).toBeVisible()
            await expect(
              page.getByRole('heading', { name: 'Trainingshistorie', exact: true }),
            ).toBeVisible()
            await expect(page.locator('.end-metrics article')).toHaveCount(3)
            await expect(page.locator('.end-grid article')).toHaveCount(4)
            const columns = await page
              .locator('.end-grid')
              .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length)
            assert.equal(columns, width < 768 ? 1 : 2)
            if (filled) {
              await expect(page.getByText('250 kcal', { exact: true })).toBeVisible()
              const chart = page.locator('.end-plot svg').last()
              await expect(chart).toBeVisible()
              await expect(page.locator('.end-metrics')).toContainText('44,0 ml/kg/min')
              await chart.scrollIntoViewIfNeeded()
              const height = await chart.evaluate((el) => el.closest('article').offsetHeight)
              await chart.locator('circle').last().tap()
              await expect(page.getByRole('tooltip')).toContainText('44,0 ml/kg/min')
              await page.keyboard.press('Escape')
              await chart.focus()
              await page.keyboard.press('End')
              await expect(page.getByRole('tooltip')).toContainText('44,0 ml/kg/min')
              await page.keyboard.press('ArrowLeft')
              await expect(page.getByRole('tooltip')).toContainText('—')
              await page.keyboard.press('Escape')
              await expect(page.getByRole('tooltip')).toHaveCount(0)
              assert.equal(await chart.evaluate((el) => el.closest('article').offsetHeight), height)
              assert.ok(
                await chart.evaluate(
                  (el) =>
                    el.querySelector('path').getAttribute('d').split('M').length === 3 &&
                    [...el.querySelectorAll('text')].every(
                      (t) =>
                        t.getBBox().x >= -1 &&
                        t.getBBox().x + t.getBBox().width <= el.viewBox.baseVal.width + 1,
                    ),
                ),
              )
              await page.getByRole('button', { name: 'Vorheriger Tag' }).click()
              await expect(page.getByLabel('Datum der Aktivitätsringe')).toHaveValue(yesterday)
              await page.getByRole('button', { name: 'Nächster Tag' }).click()
            } else await expect(page.getByText('Keine Einheiten in diesem Zeitraum.')).toBeVisible()
          }
          assert.ok(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
            'layout overflow',
          )
          await page.locator('.end-page button:enabled, .end-page select').first().focus()
          await page.keyboard.press('Tab')
          assert.ok(
            await page.evaluate(() => document.activeElement !== document.body),
            'keyboard focus',
          )
        }
      }
    }
  }
  await views(true)
  await page.goto('http://127.0.0.1:5173/vitalwerte')
  const overview = page.getByLabel('Vitalwerte im Überblick')
  await expect(overview.locator('article')).toHaveCount(5)
  await expect(overview.locator('.dash-spark circle')).toHaveCount(30)
  const initial = await overview.innerHTML()
  await page.getByLabel('Messwert', { exact: true }).selectOption('heart_rate_variability')
  await page.getByLabel('Zeitraum', { exact: true }).selectOption('90')
  await expect(overview.getByText('51 ms', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Zeitraum', { exact: true })).toHaveValue('90')
  assert.equal(await overview.innerHTML(), initial)
  await expect(
    page.locator('article').filter({ hasText: 'HRV im Verlauf' }).locator('svg circle').first(),
  ).toBeAttached()
  await page.goto('http://127.0.0.1:5173/aktivitaet')
  await page.getByRole('button', { name: 'Ziele bearbeiten', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByLabel('Bewegen (kcal/Tag)').fill('500')
  await page.getByLabel('Trainieren (min/Tag)').fill('35')
  await page.getByLabel('Stehen (h/Tag)').fill('12')
  await page.getByLabel('Schritte pro Tag').fill('8450')
  await page.locator('[name=sleepHours]').fill('7')
  await page.locator('[name=sleepMinutes]').fill('30')
  await page.getByLabel('Trainingsminuten pro Woche').fill('180')
  await page.getByRole('button', { name: 'Ziele speichern', exact: true }).click()
  await expect(page.getByText('Ziele gespeichert.')).toBeVisible()
  assert.equal(
    (await a.client.from('apple_health_goals').select('daily_steps').single()).data.daily_steps,
    8450,
  )
  assert.deepEqual((await b.client.from('apple_health_goals').select('*')).data, [])
  assert.equal(
    (
      await a.client.rpc('save_apple_goals', {
        p_revision: 0,
        p_steps: 1,
        p_minutes: null,
        p_sleep: null,
      })
    ).error?.code,
    'PT409',
  )
  await expect(page.getByText('250 / 500 kcal · 50 %')).toBeVisible()
  await expect(page.getByText('42 / 35 min · 120 %')).toBeVisible()
  await expect(page.locator('.end-rings dd').filter({ hasText: /^—$/ })).toBeVisible()
  assert.equal(
    (await a.client.from('apple_health_goals').select('stand_hours').single()).data.stand_hours,
    12,
  )
  await expect(page.locator('circle[pathLength]')).toHaveCount(2)
  await expect(page.getByText('Ziele gespeichert.')).toHaveCount(0, { timeout: 6000 })
  const argsRing = {
    p_revision: 1,
    p_move: 510,
    p_exercise: 35,
    p_stand: 25,
    p_sleep: 410,
    p_steps: 9000,
    p_minutes: 180,
  }
  assert.equal((await a.client.rpc('save_apple_targets', argsRing)).error?.code, '23514')
  assert.equal(
    (await a.client.from('apple_health_goals').select('daily_steps').single()).data.daily_steps,
    8450,
  )
  argsRing.p_stand = 12
  argsRing.p_sleep = 450
  const race = await Promise.all([
    a.client.rpc('save_apple_targets', argsRing),
    a.client.rpc('save_apple_targets', argsRing),
  ])
  assert.deepEqual(race.map((r) => r.error?.code ?? 'ok').sort(), ['PT409', 'ok'])
  assert.deepEqual(
    (await a.client.from('apple_ring_history').select('move_kcal').order('revision')).data,
    [{ move_kcal: 500 }, { move_kcal: 510 }],
  )
  assert.deepEqual((await b.client.from('apple_ring_history').select('*')).data, [])
  await page.locator('summary').filter({ hasText: 'Laufen' }).click()
  await expect(page.getByText('42 m', { exact: true })).toBeVisible()
  await expect(page.getByText('140 bpm', { exact: true })).toBeVisible()
  await page.getByLabel('Messwert', { exact: true }).selectOption('active_energy')
  await page.getByLabel('Zeitraum Aktivität', { exact: true }).selectOption('90')
  await expect(page.getByLabel('Messwert', { exact: true })).toHaveValue('active_energy')
  await page.getByLabel('Zeitraum VO₂max', { exact: true }).selectOption('30')
  await expect(page.getByRole('heading', { name: 'Aktivitätsenergie im Verlauf' })).toBeVisible()
  await expect(page.getByLabel('Zeitraum Aktivität', { exact: true })).toHaveValue('90')
  await expect(page.getByText('Importwerte korrigieren')).toHaveCount(0)
  await expect(page.getByText('Quellen und Synchronisation')).toHaveCount(0)
  await page.goto('http://127.0.0.1:5173/vitalwerte')
  const sample = own.data.daily.find((d) => d.metric === 'resting_heart_rate' && d.day === day)
  const change = {
    domain: 'apple',
    local_date: day,
    item: JSON.stringify([
      sample.metric,
      sample.kind,
      sample.unit,
      sample.source,
      sample.at,
      'latest',
    ]),
    original: String(sample.latest),
  }
  for (const [revision, replacement] of [
    [1, '57'],
    [2, null],
  ]) {
    assert.ok(
      !(await a.client.from('measurement_adjustments').insert({ ...change, replacement, revision }))
        .error,
    )
    await page.reload()
    await expect(
      overview.getByText((replacement ?? '58') + ' Schläge/min', { exact: true }),
    ).toBeVisible()
  }
  await page.goto('http://127.0.0.1:5173/schlaf')
  await expect(page.locator('[data-target]')).toBeAttached()
  await page.getByRole('button', { name: 'Vorheriger Tag' }).click()
  await expect(page.getByLabel('Nacht zum', { exact: true })).toHaveValue(yesterday)
  await expect(
    page.getByText('Für diese Nacht liegen keine einzelnen Schlafintervalle vor.'),
  ).toBeVisible()
  await expect(page.getByText('Keine Phasendauern vorhanden.')).toBeVisible()
  await page.getByRole('button', { name: 'Ziele bearbeiten', exact: true }).click()
  await expect(page.locator('[name=sleepHours]')).toHaveValue('7')
  await expect(page.locator('[name=sleepMinutes]')).toHaveValue('30')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  if (process.argv.includes('--activity')) {
    await switchAccount()
    await views(false)
    assert.deepEqual(errors, [])
    console.log(
      'PASS Apple Health filled and empty screens, goals, history, charts, account isolation',
    )
    return
  }
  await page.goto('http://127.0.0.1:5173/')
  await expect(page.getByText('6 h 0 min', { exact: true }).first()).toBeVisible()
  async function checkDashboard(filled) {
    const board = page.locator('.dash-grid')
    await expect(board.locator('.dash-rings')).toBeVisible()
    await expect(board.locator('.dash-panel')).toHaveCount(7)
    if (filled) {
      await expect(board.locator('.dash-rings')).toContainText('250 kcal')
      await expect(board.locator('.dash-rings')).toContainText('42 min')
      await expect(board.locator('.dash-spark path').first()).toBeVisible()
    } else {
      await expect(board.locator('.dash-rings circle[pathLength]')).toHaveCount(0)
      await expect(board.locator('.dash-spark')).toHaveCount(0)
      await expect(board.locator('.dash-number')).toHaveText(['—', '—', '—', '—'])
      await expect(board.locator('.dash-detail')).toHaveCount(0)
    }
    for (const width of [320, 390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 })
      for (const theme of ['light', 'dark']) {
        await page.locator('#header-theme').selectOption(theme)
        const layout = await board.evaluate(async (grid) => {
          await new Promise((resolve) =>
            requestAnimationFrame(() =>
              requestAnimationFrame(() => requestAnimationFrame(resolve)),
            ),
          )
          const boxes = [...grid.querySelectorAll('.dash-slot')].map((e) =>
            e.getBoundingClientRect(),
          )
          const sizes = (selector) =>
            [...grid.querySelectorAll(selector)].map((e) => e.getBoundingClientRect())
          const panels = sizes('.dash-panel'),
            metrics = sizes('.dash-metric')
          const equal = (items) =>
            items.every(
              (r) =>
                Math.abs(items[0].width - r.width) < 1 && Math.abs(items[0].height - r.height) < 1,
            )
          const phone = innerWidth < 768
          const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length
          // Dashboard panels stretch within their own row, independent of other rows.
          const aligned = panels.every((p, i) => {
            const first = panels[i - (i % columns)]
            return Math.abs(first.top - p.top) < 1 && equal([first, p])
          })
          return {
            uniform:
              equal(metrics) &&
              aligned &&
              (!phone || new Set(panels.map((r) => r.height)).size > 1),
            minimal:
              !phone ||
              sizes('.dash-minimal .dash-spark,.dash-minimal .dash-detail').every((r) => !r.height),
            columns: getComputedStyle(grid).gridTemplateColumns.split(' ').length,
            overflow:
              document.documentElement.scrollWidth > innerWidth ||
              [...grid.querySelectorAll('.dash-panel,.dash-metric')].some(
                (e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1,
              ),
            overlap: boxes.some((a, i) =>
              boxes
                .slice(i + 1)
                .some(
                  (b) =>
                    a.left < b.right - 1 &&
                    b.left < a.right - 1 &&
                    a.top < b.bottom - 1 &&
                    b.top < a.bottom - 1,
                ),
            ),
          }
        })
        assert.deepEqual(
          layout,
          {
            uniform: true,
            minimal: true,
            columns: width >= 1440 ? 3 : width >= 768 ? 2 : 1,
            overflow: false,
            overlap: false,
          },
          'dashboard layout ' + width + ' ' + theme + ' ' + JSON.stringify(layout),
        )
      }
    }
  }
  await page.goto('http://127.0.0.1:5173/')
  const tracker = page.locator('.tracker')
  const click = (name) => tracker.getByRole('button', { name, exact: true }).click()
  await click('Tracker erstellen')
  await tracker.locator('input[name=name]').fill('Testaktivität')
  await click('Speichern')
  const today = tracker.locator('[aria-current=date]')
  await today.click()
  await expect(today).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await expect(today).toHaveAttribute('aria-pressed', 'true')
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('http://127.0.0.1:5173/')
    const more = page.getByRole('button', { name: 'Mehr', exact: true })
    await expect(page.locator('.dash-grid')).toBeVisible()
    if (await more.isVisible()) await more.click()
    await page.getByRole('link', { name: 'Aktivitätstracker', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Aktivitätstracker', level: 1 })).toBeVisible()
    await expect(today).toHaveAttribute('aria-pressed', 'true')
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  await page.goto('http://127.0.0.1:5173/')
  await expect(today).toHaveAttribute('aria-pressed', 'true')
  await click('Tracker verwalten')
  await click('Archivieren')
  await expect(today).toBeDisabled()
  await click('Tracker verwalten')
  await click('Reaktivieren')
  await expect(today).toBeEnabled()
  await expect(today).toHaveAttribute('aria-pressed', 'true')
  await today.click()
  await expect(today).toHaveAttribute('aria-pressed', 'false')
  await click('Vorheriger Monat')
  await click('Heute')
  await checkDashboard(true)
  await click('Tracker verwalten')
  await tracker.locator('input[name=name]').fill('Neuer Name')
  await click('Speichern')
  await click('Tracker verwalten')
  await tracker.getByLabel('Mehrfach täglich').check()
  await click('Speichern')
  await today.click()
  await expect(today).toContainText('1×')
  await today.click()
  await expect(today).toContainText('2×')
  await click('Durchführung entfernen')
  await expect(today).toContainText('1×')
  await click('Jahr')
  await expect(tracker.locator('.tracker-year button')).toHaveCount(12)
  await click('Vorheriges Jahr')
  await click('Nächstes Jahr')
  await click('Monat')
  await expect(today).toContainText('1×')
  await expect(tracker.locator('option:checked')).toHaveText('Neuer Name')
  await click('Tracker verwalten')
  page.once('dialog', (d) => d.dismiss())
  await click('Löschen')
  await expect(today).toBeVisible()
  page.once('dialog', (d) => d.accept())
  await click('Löschen')
  await expect(tracker.getByText('Ersten Tracker erstellen')).toBeVisible()
  async function switchAccount() {
    await page.getByLabel('Benutzerkonto').click()
    await page.getByRole('button', { name: 'Abmelden', exact: true }).click()
    await page.waitForURL('**/login')
    await page.getByLabel('E-Mail').fill(b.email)
    await page.getByLabel('Passwort', { exact: true }).fill(b.password)
    await page.getByRole('button', { name: 'Anmelden', exact: true }).click()
    await page.waitForURL('http://127.0.0.1:5173/')
  }
  await switchAccount()
  await checkDashboard(false)
  await views(false)
  assert.deepEqual(errors, [])
  console.log(
    'Apple modules passed: 36 filled/empty responsive light/dark views, goal dialog, persistence, CAS, account switch, sleep efficiency, phases, workout details and chart filters. No QA screenshots.',
  )
}

import './browser-policy.mjs'
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { chromium } from '@playwright/test'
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
  const page = await browser.newPage()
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
  await page.goto('http://127.0.0.1:5173/routinen')
  await page.getByRole('button', { name: 'Neue Routine', exact: true }).click()
  await page.getByLabel('Name', { exact: true }).fill('Synthetische Browserroutine')
  await page.getByLabel('Gesundheitskategorie').selectOption({ index: 1 })
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Routine speichern', exact: true }).click()
  await page.getByText('Gespeichert.', { exact: true }).waitFor()
  await page.goto('http://127.0.0.1:5173/mein-tag')
  await page.getByRole('heading', { name: 'Synthetische Browserroutine' }).waitFor()
  await page.getByRole('checkbox', { name: /^Synthetische (Browserroutine|Aufgabe)$/ }).click()
  await page.getByText('Gespeichert.', { exact: true }).waitFor()
  await page.reload()
  await page.getByText('Erledigt', { exact: true }).waitFor()
  assert.equal(
    await page.getByRole('checkbox', { name: 'Synthetische Browserroutine' }).isChecked(),
    true,
  )
  assert.equal(
    await page.getByRole('progressbar', { name: 'Tagesfortschritt' }).getAttribute('aria-valuenow'),
    '100',
  )
  assert.equal(await page.getByRole('button', { name: 'Heute', exact: true }).count(), 0)
  const date = page.getByLabel('Datum', { exact: true })
  const today = await date.inputValue()
  await page.getByRole('button', { name: 'Vorheriger Tag' }).press('Enter')
  await page.getByRole('button', { name: 'Heute', exact: true }).waitFor()
  assert.notEqual(await date.inputValue(), today)
  await page.getByRole('button', { name: 'Heute', exact: true }).click()
  await page.getByText('Erledigt', { exact: true }).waitFor()
  assert.equal(await date.inputValue(), today)
  await page.goto('http://127.0.0.1:5173/')
  await page.getByText('1 erledigt · 0 offen', { exact: true }).first().waitFor()
  for (const width of [390, 768, 1440])
    for (const theme of ['light', 'dark']) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto('http://127.0.0.1:5173/mein-tag')
      await page.locator('#header-theme').selectOption(theme)
      assert.equal(await page.locator('html').getAttribute('data-theme'), theme)
      await page.getByRole('heading', { name: 'Synthetische Browserroutine' }).waitFor()
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        'horizontal overflow',
      )
      const panels = await page
        .locator('.day-cards > article')
        .evaluateAll((nodes) => nodes.map((el) => el.getBoundingClientRect().top))
      assert.equal(panels.length, 2)
      assert.equal(panels[0] === panels[1], width === 1440)
      if (width === 1440) {
        const sizes = await page
          .locator('.day-cards > article')
          .evaluateAll((nodes) => nodes.map((el) => el.getBoundingClientRect().toJSON()))
        assert.equal(sizes[0].height, sizes[1].height)
        assert.ok(Math.abs(sizes[0].width - sizes[1].width) < 0.02)
      }
      assert.equal(
        await page.locator('.day-ring').evaluate((el) => el.offsetWidth),
        width === 1440 ? 64 : 52,
      )
    }
  assert.deepEqual(errors, [])
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page
    .getByLabel(/^Weitere Aktionen für/)
    .first()
    .click()
  await page.getByRole('button', { name: 'Erledigung korrigieren' }).click()
  await page.getByText('Gespeichert.', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Aufgabe hinzufügen' }).click()
  await page.getByLabel('Aufgabenname').fill('Synthetische Aufgabe')
  await page.getByRole('button', { name: 'Aufgabe erstellen', exact: true }).click()
  await page.getByRole('heading', { name: 'Synthetische Aufgabe', exact: true }).waitFor()
  await page.goto('http://127.0.0.1:5173/wochenplan')
  await page.getByRole('heading', { name: 'Wochenplan', exact: true }).waitFor()
  const cards = page.locator('.week-day')
  const current = page.locator('.week-day[aria-current="date"]')
  await current.waitFor()
  assert.equal(await cards.count(), 7)
  await page.getByRole('progressbar', { name: 'Wochenfortschritt' }).waitFor()
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    for (const theme of ['light', 'dark']) {
      await page.locator('#header-theme').selectOption(theme)
      assert.equal(await page.locator('html').getAttribute('data-theme'), theme)
      const dims = await cards.evaluateAll((els) =>
        els.map((e) => [e.offsetTop, e.offsetHeight, e.scrollWidth <= e.clientWidth + 1]),
      )
      assert.ok(dims.every((d) => d[2]))
      assert.equal(
        dims.filter((d) => d[0] === dims[0][0]).length,
        width === 1440 ? 4 : width === 768 ? 2 : 1,
      )
      for (const [top, h] of dims)
        assert.ok(dims.filter((d) => d[0] === top).every((d) => d[1] === h))
      if (width === 390) {
        assert.equal(await page.locator('.week-entries:visible').count(), 1)
        const colors = await cards
          .locator('.week-expand')
          .evaluateAll((nodes) => nodes.map((el) => getComputedStyle(el).color))
        const accent = await current
          .locator('.week-expand')
          .evaluate((el) => getComputedStyle(el).color)
        assert.equal(colors.filter((c) => c === accent).length, 1)
        const expand = current.locator('.week-expand')
        assert.equal(await expand.getAttribute('aria-expanded'), 'true')
        await expand.press('Enter')
        assert.equal(await page.locator('.week-entries:visible').count(), 0)
        await expand.click()
      }
    }
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Nächste Woche' }).click()
  await page.locator('.week-day').first().waitFor()
  assert.equal(await current.count(), 0)
  const target = cards.nth(2)
  const targetId = await target.locator('.week-entries').getAttribute('id')
  await target.getByRole('button', { name: /Aufgabe hinzufügen/ }).click()
  await target.getByLabel('Aufgabenname').fill('Test Mittwoch')
  await target.getByRole('button', { name: 'Aufgabe erstellen' }).click()
  await target.getByText('Test Mittwoch', { exact: true }).waitFor()
  await page.reload()
  await page.getByLabel('Datum', { exact: true }).fill(targetId.slice(8))
  await page.locator('#' + targetId).waitFor({ state: 'attached' })
  await target.locator('.week-expand').click()
  await target.getByText('Test Mittwoch', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Heute', exact: true }).click()
  await current.waitFor()
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('http://127.0.0.1:5173/routinen')
  await page.getByRole('button', { name: 'Neue Routine', exact: true }).click()
  await page.getByLabel('Name', { exact: true }).fill('Synthetisches Wochenziel')
  await page.getByLabel('Gesundheitskategorie').selectOption({ index: 1 })
  await page.getByLabel(/^Wiederholung/).selectOption('weekly_target')
  await page.getByRole('button', { name: 'Routine speichern', exact: true }).click()
  await page.getByText('Gespeichert.', { exact: true }).waitFor()
  await page.goto('http://127.0.0.1:5173/mein-tag')
  await page.getByRole('button', { name: /Erfüllung für/ }).click()
  await page.getByText(/: 1 von 1/).waitFor()
  await page.getByRole('button', { name: /Erfüllung für .* zurücknehmen/ }).click()
  await page.getByText(/: 0 von 1/).waitFor()
  await page.getByRole('button', { name: /Erfüllung für .* erfassen/ }).click()
  await page.getByText(/: 1 von 1/).waitFor()
  await page.goto('http://127.0.0.1:5173/routinen')
  await page.locator('summary').filter({ hasText: 'Aktionen f\u00fcr' }).first().click()
  await page.getByRole('button', { name: 'Bearbeiten', exact: true }).first().click()
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 })
    assert.ok(
      await page
        .getByRole('dialog', { name: 'Routine' })
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1 && el.offsetWidth <= innerWidth),
    )
  }
  await page.getByLabel('Name', { exact: true }).fill('Synthetische neue Version')
  await page.getByLabel('Gültig ab (zukünftig)').fill('2099-01-05')
  await page.getByRole('button', { name: 'Routine speichern', exact: true }).click()
  await page.getByText('Gespeichert.', { exact: true }).waitFor()
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Archivieren', exact: true }).first().click()
  await page.getByText('Gespeichert.', { exact: true }).waitFor()
  await page.getByRole('heading', { name: 'Routinen', exact: true }).waitFor()
  assert.equal(await page.locator('.management-stats .stat-value').count(), 3)
  await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('archived')
  await page.locator('.management-row').getByText('Archiviert', { exact: true }).first().waitFor()
  assert.equal(await page.locator('.management-actions').count(), 1)
  await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('all')
  await page.getByText('Pausen verwalten', { exact: true }).click()
  await page.getByRole('button', { name: 'Alle aktiven auswählen' }).click()
  const pauseForm = page.getByRole('button', { name: 'Pause anlegen' }).locator('..')
  await pauseForm.locator('[name="from"]').fill('2099-02-01')
  await pauseForm.locator('[name="to"]').fill('2099-02-02')
  await page.getByRole('button', { name: 'Pause anlegen' }).click()
  await page.getByText('Gespeichert.', { exact: true }).waitFor()
  await page.goto('http://127.0.0.1:5173/mein-tag')
  const context2 = await browser.newContext({ storageState: await page.context().storageState() })
  const other = await context2.newPage()
  await other.goto('http://127.0.0.1:5173/mein-tag')
  const task = (p) =>
    p
      .getByRole('article')
      .filter({ has: p.getByRole('heading', { name: 'Synthetische Aufgabe', exact: true }) })
  await task(other)
    .getByLabel(/^Weitere Aktionen für/)
    .click()
  await task(other).getByRole('button', { name: 'Überspringen', exact: true }).waitFor()
  await task(page)
    .getByRole('checkbox', { name: /^Synthetische (Browserroutine|Aufgabe)$/ })
    .click()
  await page.getByText('Gespeichert.', { exact: true }).waitFor()
  await task(other).getByRole('button', { name: 'Überspringen', exact: true }).click()
  await other.getByRole('alert').filter({ hasText: 'zwischenzeitlich' }).waitFor()
  await task(other).getByText('Erledigt', { exact: true }).waitFor()
  await context2.close()
  await page.reload()
  await task(page)
    .getByLabel(/^Weitere Aktionen für/)
    .click()
  await task(page).getByLabel('Verschieben auf').fill('2099-03-01')
  await task(page).getByRole('button', { name: 'Verschieben', exact: true }).click()
  await page.getByText('Gespeichert.', { exact: true }).waitFor()
  await page.getByLabel('Datum', { exact: true }).fill('2099-03-01')
  await task(page)
    .getByRole('checkbox', { name: /^Synthetische (Browserroutine|Aufgabe)$/ })
    .waitFor()
  for (const path of ['routinen', 'mein-tag', 'wochenplan', ''])
    for (const width of [390, 768, 1440])
      for (const theme of ['light', 'dark']) {
        await page.setViewportSize({ width, height: 900 })
        await page.emulateMedia({ colorScheme: theme })
        await page.goto(`http://127.0.0.1:5173/${path}`)
        await page.getByRole('heading', { level: 1 }).waitFor()
        if (path === 'routinen') {
          await page.locator('#header-theme').selectOption(theme)
          await page.locator('.management-filters').waitFor()
          assert.equal(await page.locator('html').getAttribute('data-theme'), theme)
          const tops = await page
            .locator('.management-filters select')
            .evaluateAll((nodes) => nodes.map((el) => el.getBoundingClientRect().top))
          assert.equal(tops[0], tops[1])
        }
        await page.waitForTimeout(300)
        assert.ok(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          'horizontal overflow',
        )
      }
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('http://127.0.0.1:5173/routinen')
  await page.getByRole('button', { name: 'Neue Routine', exact: true }).click()
  await page.getByLabel('Name', { exact: true }).fill('Test doppelter Eintrag')
  await page.getByLabel('Gesundheitskategorie').selectOption('Sonstiges')
  await page.getByLabel('Durchführungen pro Tag').fill('2')
  await page.getByRole('button', { name: 'Routine speichern', exact: true }).click()
  await page.getByText('Gespeichert.', { exact: true }).waitFor()
  const plus = page.getByRole('button', {
    name: 'Eine Durchführung bestätigen: Test doppelter Eintrag',
  })
  const undo = page.getByRole('button', {
    name: 'Eine Durchführung zurücknehmen: Test doppelter Eintrag',
  })
  await page.goto('http://127.0.0.1:5173/mein-tag')
  await plus.waitFor()
  const titles = await page
    .locator('.day-title')
    .evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().left))
  assert.ok(titles.length >= 2 && titles.every((x) => x === titles[0]))
  await plus.click()
  await page.getByText('1/2', { exact: true }).first().waitFor()
  await page.goto('http://127.0.0.1:5173/')
  await plus.click()
  await page.getByText('2/2', { exact: true }).first().waitFor()
  await page.goto('http://127.0.0.1:5173/wochenplan')
  await undo.first().click()
  await page.getByText('1/2', { exact: true }).first().waitFor()
  const actions = page.locator('summary').filter({ hasText: 'Aktionen für Test doppelter Eintrag' })
  for (const category of ['Kognition & Lernen', 'Sonstiges']) {
    await page.goto('http://127.0.0.1:5173/routinen')
    await actions.click()
    await page.getByRole('button', { name: 'Bearbeiten', exact: true }).click()
    await page.getByLabel('Gesundheitskategorie').selectOption(category)
    await page.getByText(/Nur die Kategorie/).waitFor()
    await page.getByRole('button', { name: 'Routine speichern', exact: true }).click()
    await page.getByText('Gespeichert.', { exact: true }).waitFor()
    await page.reload()
    await page
      .locator('.routine-group')
      .filter({ has: actions })
      .getByRole('heading', { name: category, exact: true })
      .waitFor()
    await page.goto('http://127.0.0.1:5173/mein-tag')
    await page
      .getByRole('article')
      .filter({ has: plus })
      .getByText(category, { exact: true })
      .waitFor()
    await page.getByText('1/2', { exact: true }).first().waitFor()
  }
  await page.goto('http://127.0.0.1:5173/routinen')
  await actions.click()
  const remove = page.getByRole('button', { name: 'Endgültig löschen', exact: true })
  page.once('dialog', (d) => d.dismiss())
  await remove.click()
  await actions.waitFor()
  page.once('dialog', (d) => d.accept())
  await remove.click()
  await page.getByText('Gespeichert.', { exact: true }).waitFor()
  await actions.waitFor({ state: 'detached' })
  for (const path of ['mein-tag', 'wochenplan', '']) {
    await page.goto('http://127.0.0.1:5173/' + path)
    await page
      .getByText(/erledigt · .* offen/)
      .first()
      .waitFor()
    assert.equal(await page.getByText('Test doppelter Eintrag', { exact: true }).count(), 0)
  }
  await page.getByLabel('Benutzerkonto').click()
  await page.getByRole('button', { name: 'Abmelden', exact: true }).click()
  await page.waitForURL('**/login')
  const secondEmail = `synthetic-ui-second-${randomUUID()}@example.test`
  assert.ok(
    (
      await fetch(api + '/auth/v1/signup', {
        method: 'POST',
        headers: { apikey: key, 'content-type': 'application/json' },
        body: JSON.stringify({ email: secondEmail, password }),
      })
    ).ok,
  )
  await page.getByLabel('E-Mail').fill(secondEmail)
  await page.getByLabel('Passwort', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click()
  await page.waitForURL('http://127.0.0.1:5173/')
  await page.goto('http://127.0.0.1:5173/routinen')
  await page.getByRole('button', { name: 'Neue Routine', exact: true }).waitFor()
  assert.equal(await page.getByText('Synthetische neue Version', { exact: true }).count(), 0)
  for (const path of ['routinen', 'mein-tag', 'wochenplan', ''])
    for (const width of [390, 768, 1440])
      for (const theme of ['light', 'dark']) {
        await page.setViewportSize({ width, height: 900 })
        await page.emulateMedia({ colorScheme: theme })
        await page.goto(`http://127.0.0.1:5173/${path}`)
        await page.getByRole('heading', { level: 1 }).waitFor()
        if (path === 'routinen') {
          await page.locator('#header-theme').selectOption(theme)
          await page.locator('.management-filters').waitFor()
          assert.equal(await page.locator('html').getAttribute('data-theme'), theme)
          const tops = await page
            .locator('.management-filters select')
            .evaluateAll((nodes) => nodes.map((el) => el.getBoundingClientRect().top))
          assert.equal(tops[0], tops[1])
        }
        await page.waitForTimeout(300)
        await page.keyboard.press('Tab')
        assert.ok(
          await page.evaluate(() => document.activeElement !== document.body),
          'keyboard focus',
        )
        assert.ok(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          'empty horizontal overflow',
        )
      }
  console.log(
    'Echter Browsertest: Anmeldung, Einstellungen, Anlage, Erledigung, Persistenz, Dashboard und sechs responsive Ansichten bestanden.',
  )
} finally {
  await browser?.close()
  server?.kill()
}

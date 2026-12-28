import './browser-policy.mjs'
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdir } from 'node:fs/promises'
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
  await page.getByRole('button', { name: 'Erledigen', exact: true }).click()
  await page.getByText('Gespeichert.', { exact: true }).waitFor()
  await page.reload()
  await page.getByText('Erledigt', { exact: true }).waitFor()
  await page.goto('http://127.0.0.1:5173/')
  await page.getByText('1 erledigt · 0 offen', { exact: true }).first().waitFor()
  await mkdir('qa-screenshots/routines', { recursive: true })
  for (const width of [390, 768, 1440])
    for (const theme of ['light', 'dark']) {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ colorScheme: theme })
      await page.goto('http://127.0.0.1:5173/mein-tag')
      await page.getByRole('heading', { name: 'Synthetische Browserroutine' }).waitFor()
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        'horizontal overflow',
      )
      await page.screenshot({
        path: `qa-screenshots/routines/day-${width}-${theme}.png`,
        fullPage: true,
      })
    }
  assert.deepEqual(errors, [])
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.getByText('Weitere Aktionen', { exact: true }).first().click()
  await page.getByRole('button', { name: 'Erledigung korrigieren' }).click()
  await page.getByText('Gespeichert.', { exact: true }).waitFor()
  await page.getByText('Aufgabe hinzuf\u00fcgen', { exact: true }).click()
  await page.getByLabel('Aufgabenname').fill('Synthetische Aufgabe')
  await page.getByRole('button', { name: 'Aufgabe erstellen', exact: true }).click()
  await page.getByRole('heading', { name: 'Synthetische Aufgabe', exact: true }).waitFor()
  await page.goto('http://127.0.0.1:5173/wochenplan')
  await page.getByRole('heading', { name: 'Wochenplan', exact: true }).waitFor()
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
  await page.getByLabel('Name', { exact: true }).fill('Synthetische neue Version')
  await page.getByLabel('Gültig ab (zukünftig)').fill('2099-01-05')
  await page.getByRole('button', { name: 'Routine speichern', exact: true }).click()
  await page.getByText('Gespeichert.', { exact: true }).waitFor()
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Archivieren', exact: true }).first().click()
  await page.getByText('Gespeichert.', { exact: true }).waitFor()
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
  await task(other).getByText('Weitere Aktionen', { exact: true }).click()
  await task(other).getByRole('button', { name: 'Überspringen', exact: true }).waitFor()
  await task(page).getByRole('button', { name: 'Erledigen', exact: true }).click()
  await page.getByText('Gespeichert.', { exact: true }).waitFor()
  await task(other).getByRole('button', { name: 'Überspringen', exact: true }).click()
  await other.getByRole('alert').filter({ hasText: 'zwischenzeitlich' }).waitFor()
  await task(other).getByText('Erledigt', { exact: true }).waitFor()
  await context2.close()
  await page.reload()
  await task(page).getByText('Weitere Aktionen', { exact: true }).click()
  await task(page).getByLabel('Verschieben auf').fill('2099-03-01')
  await task(page).getByRole('button', { name: 'Verschieben', exact: true }).click()
  await page.getByText('Gespeichert.', { exact: true }).waitFor()
  await page.getByLabel('Datum', { exact: true }).fill('2099-03-01')
  await task(page).getByRole('button', { name: 'Erledigen', exact: true }).waitFor()
  for (const path of ['routinen', 'mein-tag', 'wochenplan', ''])
    for (const width of [390, 768, 1440])
      for (const theme of ['light', 'dark']) {
        await page.setViewportSize({ width, height: 900 })
        await page.emulateMedia({ colorScheme: theme })
        await page.goto(`http://127.0.0.1:5173/${path}`)
        await page.getByRole('heading', { level: 1 }).waitFor()
        await page.waitForTimeout(300)
        assert.ok(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          'horizontal overflow',
        )
        await page.screenshot({
          path: `qa-screenshots/routines/${path || 'dashboard'}-${width}-${theme}.png`,
          fullPage: true,
        })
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
  await plus.click()
  await page.getByText('1/2', { exact: true }).first().waitFor()
  await page.goto('http://127.0.0.1:5173/')
  await plus.click()
  await page.getByText('2/2', { exact: true }).first().waitFor()
  await page.goto('http://127.0.0.1:5173/wochenplan')
  await undo.first().click()
  await page.getByText('1/2', { exact: true }).first().waitFor()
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
        await page.screenshot({
          path: `qa-screenshots/routines/empty-${path || 'dashboard'}-${width}-${theme}.png`,
          fullPage: true,
        })
      }
  console.log(
    'Echter Browsertest: Anmeldung, Einstellungen, Anlage, Erledigung, Persistenz, Dashboard und sechs responsive Ansichten bestanden.',
  )
} finally {
  await browser?.close()
  server?.kill()
}

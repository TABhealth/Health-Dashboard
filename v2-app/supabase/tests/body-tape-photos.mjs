import './browser-policy.mjs'
// Real React, local Storage and PostgreSQL. All files and users are synthetic.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { chromium, expect } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
const api = 'http://127.0.0.1:54321',
  app = 'http://127.0.0.1:5173'
const local = JSON.parse(
  execFileSync(
    process.execPath,
    ['node_modules/supabase/dist/supabase.js', 'status', '-o', 'json'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  ),
)
assert.equal(local.API_URL, api)
assert.ok((await fetch(app, { redirect: 'error' })).ok, 'Start the local Vite server first')
const create = () =>
  createClient(api, local.PUBLISHABLE_KEY || local.ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
const a = create(),
  b = create(),
  anon = create()
const email = `synthetic-body-tape-${randomUUID()}@example.test`,
  password = `Synthetic-${randomUUID()}-9a!`
const signup = await a.auth.signUp({ email, password })
assert.ok(!signup.error && signup.data.user, 'Synthetic sign-up failed')
const owner = signup.data.user.id
assert.ok(
  !(await b.auth.signUp({ email: `synthetic-body-photo-${randomUUID()}@example.test`, password }))
    .error,
)
const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
})
const context = await browser.newContext()
const requests = []
await context.route('**/*', (route) => {
  const { origin } = new URL(route.request().url())
  if ([app, api].includes(origin)) return route.continue()
  requests.push(origin)
  return route.abort()
})
const page = await context.newPage()
page.setDefaultTimeout(10000)
const errors = []
page.on('pageerror', () => errors.push('runtime'))
const store = (client) => client.storage.from('body-progress-photos')
const key = (month, side) => `${owner}/${month}/${side}.jpg`
try {
  await page.goto(app + '/login')
  await page.getByLabel('E-Mail', { exact: true }).fill(email)
  await page.getByLabel('Passwort', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click()
  await page.waitForURL(app + '/')
  await page.goto(app + '/koerper')
  await page.getByRole('link', { name: 'Körpermaße', exact: true }).click()
  await expect(page.getByText('Noch kein Maß für Taille erfasst.')).toBeVisible()
  const point = page.getByRole('combobox', { name: /^Messpunkt/ })
  const save = () => page.getByRole('button', { name: 'Speichern', exact: true }).click()
  mkdirSync('qa-screenshots/body-tape-photos', { recursive: true })
  async function layouts(name) {
    for (const width of [390, 768, 1440])
      for (const theme of ['light', 'dark']) {
        await page.setViewportSize({ width, height: 960 })
        await page.getByLabel('Erscheinungsbild', { exact: true }).first().selectOption(theme)
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        await page.screenshot({
          path: `qa-screenshots/body-tape-photos/${name}-${width}-${theme}.png`,
          fullPage: true,
        })
      }
  }
  const measure = async (date, value) => {
    await page.getByRole('button', { name: 'Maß erfassen' }).click()
    await page.getByLabel('Messdatum').fill(date)
    await page.getByLabel('Umfang (cm)').fill(value)
    await save()
    await expect(page.getByText('Gespeichert.', { exact: true })).toBeVisible()
  }
  await point.selectOption('upper-arm-left')
  await measure('2025-10-10', '32,4')
  await measure('2025-11-10', '33,1')
  await expect(page.getByText(/\+0,7 cm seit/)).toBeVisible()
  await expect(page.getByRole('img', { name: /Oberarm links im Zeitverlauf/ })).toBeVisible()
  await expect(page.getByText('Tageswerte · 7-Tage-Trend', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Bearbeiten', exact: true }).first().click()
  await page.getByLabel('Umfang (cm)').fill('33,5')
  await save()
  await expect(page.getByText(/\+1,1 cm seit/)).toBeVisible()
  await layouts('masse')
  await point.selectOption('upper-arm-right')
  await expect(page.getByText('Noch kein Maß für Oberarm rechts erfasst.')).toBeVisible()
  await page.getByRole('button', { name: 'Eigener Messpunkt' }).click()
  await page.getByLabel('Name des Messpunkts').fill('Synthetischer Messpunkt')
  await save()
  await expect(point.locator('option:checked')).toHaveText('Synthetischer Messpunkt')
  await measure('2025-11-10', '20,1')
  await expect(
    page.getByText('20,1 cm', { exact: true }).and(page.locator(':not(svg *)')),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Monatliche Messroutine anlegen' }).click()
  await page.getByLabel(/Tag im Monat/).fill('12')
  await save()
  await expect(page.getByRole('link', { name: 'Messroutine verwalten' })).toBeVisible()
  await page.getByRole('link', { name: 'Messroutine verwalten' }).click()
  await expect(
    page.getByRole('heading', { name: 'Körpermaße erfassen', exact: true }),
  ).toBeVisible()
  console.log('PASS tape sides, custom point, edits, baseline, chart and monthly routine')
  await page.goto(app + '/koerper?ansicht=fotos')
  await expect(page.getByText('Noch keine Fotos für diesen Monat.')).toBeVisible()
  // Draw only a geometric test pattern. Add a synthetic EXIF APP1 marker to the JPEG.
  const image = Buffer.from(
    await page.evaluate(() => {
      const canvas = document.createElement('canvas')
      canvas.width = 2200
      canvas.height = 1200
      const ctx = canvas.getContext('2d')
      for (let i = 0; i < 100; i++) {
        ctx.fillStyle = `hsl(${i * 13} 70% 50%)`
        ctx.fillRect(i * 22, i * 9, 260, 1100)
      }
      return canvas.toDataURL('image/jpeg', 0.95).split(',')[1]
    }),
    'base64',
  )
  const marker = Buffer.from('Exif\0\0SYNTHETIC-PRIVATE-METADATA')
  const prefix = Buffer.from([0xff, 0xe1, 0, marker.length + 2])
  const input = Buffer.concat([image.subarray(0, 2), prefix, marker, image.subarray(2)])
  async function upload(month, side) {
    await page.getByRole('button', { name: 'Foto hinzufügen' }).click()
    await page.getByLabel('Monat für Upload').fill(month)
    await page.getByRole('combobox', { name: /^Perspektive/ }).selectOption(side)
    await page
      .getByLabel('Bilddatei')
      .setInputFiles({ name: 'synthetic-pattern.jpg', mimeType: 'image/jpeg', buffer: input })
    await page.getByRole('button', { name: 'Privat speichern' }).click()
    await expect(page.getByText('Foto gespeichert.', { exact: true })).toBeVisible()
  }
  for (const side of ['front', 'side', 'back']) await upload('2025-11', side)
  await upload('2025-10', 'front')
  const stored = await store(a).download(key('2025-11', 'front'))
  assert.ok(!stored.error && stored.data.size <= 300000)
  const bytes = Buffer.from(await stored.data.arrayBuffer())
  assert.ok(!bytes.includes(marker) && !bytes.includes(Buffer.from('Exif\0\0')))
  await expect(page.getByRole('img', { name: /Vorne · Oktober/ })).toBeVisible()
  const dimension = await page
    .getByRole('img', { name: /Vorne · Oktober/ })
    .evaluate((img) => img.naturalWidth)
  assert.ok(dimension > 0 && dimension <= 1600)
  for (const client of [b, anon]) {
    assert.ok((await store(client).download(key('2025-11', 'front'))).error)
    assert.ok(
      (await store(client).upload(key('2025-12', 'front'), bytes, { contentType: 'image/jpeg' }))
        .error,
    )
    const removed = await store(client).remove([key('2025-11', 'front')])
    assert.ok(removed.error || removed.data.length === 0)
  }
  assert.ok(!(await store(a).download(key('2025-11', 'front'))).error)
  assert.ok(
    (
      await store(a).upload(key('2025-11', 'front'), bytes, {
        contentType: 'image/jpeg',
        upsert: true,
      })
    ).error,
  )
  assert.ok(
    !(
      await fetch(`${api}/storage/v1/object/public/body-progress-photos/${key('2025-11', 'front')}`)
    ).ok,
  )
  await page.getByRole('button', { name: 'Monate vergleichen' }).click()
  await expect(page.getByRole('img', { name: /Vorne · November/ })).toBeVisible()
  await layouts('vergleich')
  await page.getByRole('button', { name: 'Vergleich schließen' }).click()
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Foto Vorne löschen' }).click()
  await expect(page.getByText('Foto gelöscht.', { exact: true })).toBeVisible()
  assert.ok((await store(a).download(key('2025-10', 'front'))).error)
  assert.equal((await store(a).list(`${owner}/2025-10`)).data.length, 0)
  assert.deepEqual(errors, [])
  assert.deepEqual(requests, [])
  console.log(
    'PASS three perspectives, month comparison, JPEG compression, metadata removal, private download, cross-owner denial and actual Storage deletion',
  )
} finally {
  await browser.close()
  await store(a).remove([
    key('2025-10', 'front'),
    ...['front', 'side', 'back'].map((side) => key('2025-11', side)),
  ])
  await Promise.all([a.auth.signOut(), b.auth.signOut()])
}

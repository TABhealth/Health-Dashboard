import './browser-policy.mjs'
import { Temporal } from '@js-temporal/polyfill'
import { verifyAppleModules } from './apple-modules.mjs'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { request } from 'node:https'
import { createClient } from '@supabase/supabase-js'
import { chromium, expect } from '@playwright/test'
import {
  localStatus,
  base,
  localCertificate,
  importServer,
} from '../../server/health-auto-export.mjs'
import { generateImportToken, tokenHash } from '../../src/features/health-export/handler.ts'
const state = localStatus(),
  tls = localCertificate(),
  server = importServer(state, tls)
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const clients = [],
  admin = createClient(base, state.SERVICE_ROLE_KEY, { auth: { persistSession: false } })
let browser
try {
  for (let i = 0; i < 2; i++) {
    const email = 'hae-synthetic-' + randomUUID() + '@example.test',
      password = 'Test-' + randomUUID()
    const client = createClient(base, state.ANON_KEY, { auth: { persistSession: false } })
    const { data, error } = await client.auth.signUp({ email, password })
    assert.ok(!error && data.session, 'synthetic signup')
    clients.push({ client, email, password, id: data.user.id })
  }
  const [a, b] = clients,
    token = generateImportToken(),
    source = 'Synthetic Watch'
  const grant = await a.client.rpc('hae_issue', {
    p_scopes: ['body', 'steps'],
    p_digest: await tokenHash(token),
    p_zone: 'Europe/Berlin',
    p_source: 'HOS-06',
    p_version: 2,
    p_kind: 'sample',
  })
  assert.ok(
    !grant.error,
    'issue ' +
      grant.error?.code +
      ' ' +
      grant.error?.message?.replace(/[0-9a-f]{32,}/gi, '[redacted]'),
  )
  const payload = (qty) => ({
    data: {
      metrics: [
        {
          name: 'weight',
          units: 'kg',
          data: [{ date: new Date().toISOString().slice(0, 10) + ' 08:00:00 +0100', qty, source }],
        },
      ],
    },
  })
  async function send(body, credential = token) {
    const status = await sendOnce(body, credential)
    if (status !== 429) return status
    // This suite spans more than one account-minute. No limiter reset or new credentials.
    console.log('HTTP 429: waiting for the next local rate window')
    await new Promise((resolve) => setTimeout(resolve, 61000 - (Date.now() % 60000)))
    return sendOnce(body, credential)
  }
  function sendOnce(body, credential) {
    if (process.argv.includes('--edge'))
      return fetch(base + '/functions/v1/health-export', {
        method: 'POST',
        redirect: 'error',
        headers: { authorization: 'Bearer ' + credential, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }).then((r) => r.status)
    return new Promise((resolve, reject) => {
      const req = request(
        {
          hostname: '127.0.0.1',
          port: server.address().port,
          path: '/import',
          method: 'POST',
          ca: tls.cert,
          headers: { authorization: 'Bearer ' + credential, 'content-type': 'application/json' },
        },
        (res) => {
          res.resume()
          resolve(res.statusCode)
        },
      )
      req.on('error', reject)
      req.end(JSON.stringify(body))
    })
  }
  assert.equal(await send(payload(78.25), generateImportToken()), 401)
  assert.deepEqual(await Promise.all([send(payload(78.25)), send(payload(78.25))]), [204, 204])
  const pending = async (client) => (await client.rpc('hae_status')).data.reviews[0]
  const decide = async (client, item, accept) =>
    client.rpc('hae_review', { p_id: item.id, p_accept: accept })
  assert.equal(await send(payload(78.5)), 202)
  const edit = await pending(a.client)
  assert.ok(edit)
  assert.ok((await decide(b.client, edit, true)).error)
  assert.ok(!(await decide(a.client, edit, true)).error)
  assert.ok((await decide(a.client, edit, true)).error)
  assert.equal(await send(payload(-2)), 422)
  const stale = payload(78.25)
  stale.data.metrics.unshift({
    name: 'body_mass_index',
    units: 'count',
    data: [{ ...stale.data.metrics[0].data[0], qty: 10 }],
  })
  assert.equal(await send(stale), 204)
  assert.equal(await send(payload(78.25)), 204)
  const own = await a.client
    .from('body_measurement_versions')
    .select('measurement_id,revision,device')
    .eq('source', 'apple_health')
  assert.equal(own.data.length, 2)
  assert.ok(own.data.every((r) => r.device === source))
  assert.equal(new Set(own.data.map((x) => x.measurement_id)).size, 1)
  assert.equal(
    (await b.client.from('body_measurement_versions').select('id').eq('user_id', a.id)).data.length,
    0,
  )
  const history = await a.client.rpc('hae_status')
  assert.deepEqual(
    history.data.runs.map((r) => [r.added, r.corrected, r.repeated]),
    [
      [0, 0, 1],
      [1, 0, 1],
      [0, 1, 0],
      [0, 0, 1],
      [1, 0, 0],
    ],
  )
  assert.equal(history.data.tokens[0].failed_status, 422)
  assert.deepEqual((await b.client.rpc('hae_status')).data, {
    tokens: [],
    runs: [],
    streams: [],
    reviews: [],
    failures: [],
  })
  assert.deepEqual(
    history.data.streams.map((s) => s.family),
    ['body_mass_index', 'weight'],
  )
  assert.ok((await b.client.rpc('hae_revoke', { p_id: grant.data })).error)
  assert.ok(
    (await a.client.rpc('hae_commit', { p_digest: await tokenHash(token), p_rows: [] })).error,
  )
  assert.ok(!(await a.client.rpc('hae_revoke', { p_id: grant.data })).error)
  assert.equal(await send(payload(78.5)), 401)
  console.log(
    'Import, concurrent repeat, correction, authorization, body revisions and revocation passed.',
  )
  browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  })
  const page = await browser.newPage({ hasTouch: true })
  await page.route('**/*', (route) =>
    ['127.0.0.1', 'localhost'].includes(new URL(route.request().url()).hostname)
      ? route.continue()
      : route.abort(),
  )
  await page.goto('http://127.0.0.1:5173/login')
  await page.getByLabel('E-Mail').fill(a.email)
  await page.getByLabel('Passwort', { exact: true }).fill(a.password)
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click()
  await page.waitForURL('http://127.0.0.1:5173/')
  await page.goto('http://127.0.0.1:5173/einstellungen')
  await page.getByText('Health Auto Export', { exact: true }).click()
  await expect(
    page.locator('tbody tr').filter({ hasText: 'Erfolgreich' }).nth(2).locator('td').nth(3),
  ).toHaveText('1')
  const create = page.getByRole('button', { name: 'Neuer Importzugang' })
  const close = page.getByRole('button', { name: 'Schließen', exact: true })
  await create.click()
  await expect(page.getByLabel('Datenart')).toHaveValue('aggregate')
  await page.getByLabel('Datenart').selectOption('sample')
  await page.getByLabel('Zugangsname').fill('Synthetic Tablet')
  await page.getByRole('button', { name: 'Import-Token erstellen' }).click()
  const tokenField = page.getByLabel('Einmalig sichtbarer Import-Token')
  await expect(tokenField).toBeVisible()
  const disposable = await tokenField.inputValue()
  await close.click()
  const raw = {
    data: {
      metrics: [
        {
          name: 'step_count',
          units: 'count',
          data: Array.from({ length: 9000 }, (_, i) => ({
            source: 'Synthetic Tablet',
            date: '2024-01-05 ' + new Date(i * 1000).toISOString().slice(11, 19) + ' +0100',
            qty: 1,
            device: 'Synthetic device for request size regression only',
          })),
        },
      ],
    },
  }
  assert.ok(Buffer.byteLength(JSON.stringify(raw)) > 1048576)
  assert.equal(await send(raw, disposable), 413)
  await page.getByRole('button', { name: 'Aktualisieren', exact: true }).click()
  await expect(page.getByRole('alert').getByText(/413 · Paket/)).toBeVisible()
  await page.getByRole('button', { name: 'Tageszugang für Schritte vorbereiten' }).click()
  await expect(page.getByLabel('Datenart')).toHaveValue('aggregate')
  await expect(page.getByLabel('Zugangsname')).toHaveValue('Synthetic Tablet')
  await expect(page.getByLabel('Schritte', { exact: true })).toBeChecked()
  assert.equal((await a.client.rpc('hae_status')).data.runs.length, 5)
  await close.click()
  page.once('dialog', (d) => d.accept())
  await page.getByRole('button', { name: 'Widerrufen' }).click()
  await expect(page.getByRole('button', { name: 'Widerrufen' })).toHaveCount(0)
  await expect(tokenField).toHaveCount(0)
  assert.equal(await send(payload(78.5), disposable), 401)
  mkdirSync('.tmp/hae-qa', { recursive: true })
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    for (const mode of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: mode })
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'horizontal overflow',
      )
      await create.tap()
      await expect(page.getByLabel('Datenart')).toBeVisible()
      const dialog = page.getByRole('dialog')
      assert.ok(await dialog.evaluate((el) => el.clientWidth >= el.scrollWidth))
      await dialog.getByRole('button', { name: 'Einzelmessungen', exact: true }).tap()
      await expect(page.getByLabel('Datenart')).toHaveValue('sample')
      await expect(dialog.getByLabel('Schlaf', { exact: true })).toBeChecked()
      await expect(dialog.getByLabel('Schritte', { exact: true })).not.toBeChecked()
      await dialog.getByRole('button', { name: 'Trainings', exact: true }).tap()
      await expect(dialog.getByLabel('Trainings', { exact: true })).toBeChecked()
      await expect(dialog.getByLabel('Schlaf', { exact: true })).not.toBeChecked()
      await dialog.getByRole('button', { name: 'Tageswerte', exact: true }).tap()
      await expect(dialog.getByLabel('Vitalwerte', { exact: true })).toBeChecked()
      await expect(page.getByLabel('Datenart')).toHaveValue('aggregate')
      await page.keyboard.press('Escape')
      await expect(create).toBeFocused()
    }
  }
  await page.goto('http://127.0.0.1:5173/koerper')
  await expect(page.getByText(/78[,.]50?/).first()).toBeVisible()
  const extra = generateImportToken()
  assert.ok(
    !(
      await a.client.rpc('hae_issue', {
        p_scopes: ['body', 'steps'],
        p_digest: await tokenHash(extra),
        p_zone: 'Europe/Berlin',
        p_source: source,
        p_version: 2,
        p_kind: 'aggregate:hour',
      })
    ).error,
  )
  const aggregate = {
    data: {
      metrics: [
        {
          name: 'step_count',
          units: 'count',
          data: [{ date: '2026-03-29 03:00:00 +0200', source, qty: 400 }],
        },
      ],
    },
  }
  assert.equal(await send(aggregate, extra), 204)
  assert.equal(await send(aggregate, extra), 204)
  assert.equal((await a.client.rpc('hae_status')).data.runs[1].added, 1)
  const conflict = structuredClone(aggregate)
  conflict.data.metrics[0].name = 'weight'
  conflict.data.metrics[0].units = 'kg'
  assert.equal(await send(conflict, extra), 409)
  assert.equal((await a.client.rpc('hae_status')).data.failures[0].reason, 'STREAM_CONFLICT')
  if (process.argv.includes('--modules') || process.argv.includes('--activity'))
    await verifyAppleModules({ a, b, page, send, source })
  const daily = structuredClone(aggregate)
  const label = 'HOS-01'
  daily.data.metrics[0].data[0].source = 'Apple Watch'
  daily.data.metrics[0].data[0].date = '2024-01-05 00:00:00 +0100'
  const issueDay = async (client, value, replace, scopes = ['steps']) =>
    client.rpc('hae_issue', {
      p_digest: await tokenHash(value),
      p_source: label,
      p_zone: 'Europe/Berlin',
      p_version: 2,
      p_kind: 'aggregate',
      p_scopes: scopes,
      p_replace: replace,
    })
  let first = generateImportToken()
  let original
  if (process.argv.includes('--modules')) {
    await page.goto('http://127.0.0.1:5173/einstellungen')
    await page.getByLabel('Zeitzone').fill('Europe/Berlin')
    await page.getByRole('button', { name: 'Speichern', exact: true }).click()
    await expect(page.getByText('Einstellungen gespeichert.', { exact: true })).toBeVisible()
    await page.reload()
    await page.getByText('Health Auto Export', { exact: true }).click()
    await create.click()
    await page.getByLabel('Zugangsname').fill(label)
    await page.getByLabel('Datenart').selectOption('sample')
    await page.getByLabel('Datenart').selectOption('aggregate')
    await page.getByRole('button', { name: 'Import-Token erstellen' }).click()
    await expect(tokenField).toBeVisible()
    first = await tokenField.inputValue()
    await close.click()
    const saved = (await b.client.rpc('hae_status')).data.tokens.find((t) => t.active)
    assert.equal(saved.kind, 'aggregate')
    assert.equal(saved.zone, 'Europe/Berlin')
    assert.deepEqual(saved.scopes, ['steps'])
    original = { data: saved.id }
  } else original = await issueDay(b.client, first)
  assert.ok(original.data)
  assert.ok((await issueDay(a.client, generateImportToken(), original.data)).error)
  assert.ok((await issueDay(b.client, generateImportToken(), original.data, ['body'])).error)
  const denied = structuredClone(daily)
  denied.data.metrics[0].name = 'weight'
  denied.data.metrics[0].units = 'kg'
  denied.data.metrics[0].data[0].qty = 71
  assert.equal(await send(denied, first), 403)
  const reason = async () =>
    (await b.client.rpc('hae_status')).data.tokens.find((t) => t.id === original.data).failed_reason
  for (const [change, code] of [
    [
      (m) => {
        delete m.data[0].source
      },
      'SOURCE_MISSING',
    ],
    [
      (m) => {
        m.data.push({
          ...m.data[0],
          source: 'Synthetic Watch 2',
          date: '2024-01-05 00:00:00 +0100',
        })
      },
      'MULTIPLE_SOURCES',
    ],
    [
      (m) => {
        m.data[0].source = ' | | '
      },
      'MULTIPLE_SOURCES',
    ],
    [
      (m) => {
        m.units = 'steps'
      },
      'INVALID_UNIT',
    ],
    [
      (m) => {
        m.data[0].qty = '400'
      },
      'INVALID_VALUE',
    ],
    [
      (m) => {
        m.data[0].date = '2026-12-12 00:00:00'
      },
      'INVALID_TIMESTAMP',
    ],
    [
      (m) => {
        m.data = []
      },
      'EMPTY_EXPORT',
    ],
    [
      (m) => {
        m.data.push({ ...m.data[0] })
      },
      'AMBIGUOUS_IDENTITY',
    ],
  ]) {
    const invalid = structuredClone(daily)
    change(invalid.data.metrics[0])
    assert.equal(await send(invalid, first), 422)
    assert.equal(await reason(), code)
  }
  assert.ok(
    (
      await admin.rpc('hae_rejection', {
        p_digest: await tokenHash(first),
        p_status: 422,
        p_reason: 'arbitrary synthetic text',
      })
    ).error,
  )
  assert.equal(await reason(), 'AMBIGUOUS_IDENTITY')
  assert.equal(await send(aggregate, first), 422)
  assert.equal(await reason(), 'INVALID_AGGREGATE_BOUNDARY')
  assert.ok(!(await a.client.rpc('hae_status')).data.tokens.some((t) => t.id === original.data))
  if (process.argv.includes('--modules')) {
    await page.getByRole('button', { name: 'Aktualisieren', exact: true }).click()
    await page.getByText('Fehlerdetails', { exact: true }).first().click()
    await expect(
      page.getByRole('alert').filter({ hasText: 'INVALID_AGGREGATE_BOUNDARY' }),
    ).toBeVisible()
    for (const theme of ['light', 'dark']) {
      await page.getByLabel('Erscheinungsbild', { exact: true }).selectOption(theme)
      for (const width of [390, 768, 1440]) {
        await page.setViewportSize({ width, height: 844 })
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      }
    }
  }
  assert.deepEqual((await b.client.rpc('hae_status')).data.streams, [])
  assert.equal(await send(daily, first), 204)
  const foreign = structuredClone(daily)
  foreign.data.metrics[0].data[0].source = 'Synthetic Watch 2'
  assert.equal(await send(foreign, first), 202)
  assert.ok(!(await decide(b.client, await pending(b.client), false)).error)
  foreign.data.metrics[0].data[0].date = '2024-01-06 00:00:00 +0100'
  assert.equal(await send(foreign, first), 202)
  assert.ok(!(await decide(b.client, await pending(b.client), false)).error)
  assert.deepEqual((await b.client.rpc('hae_status')).data.streams, [
    {
      family: 'step_count',
      source: 'Apple Watch',
      zone: 'Europe/Berlin',
      kind: 'aggregate',
      since: null,
    },
  ])
  const second = generateImportToken()
  const parallelAccess = await b.client.rpc('hae_issue', {
    p_digest: await tokenHash(second),
    p_source: 'Another automation',
    p_zone: 'Europe/Berlin',
    p_kind: 'aggregate',
    p_version: 2,
    p_scopes: ['steps'],
  })
  assert.ok(parallelAccess.data)
  assert.equal(await send(foreign, second), 202)
  assert.ok(!(await decide(b.client, await pending(b.client), false)).error)
  assert.equal(await send(daily, second), 204)
  const latest = (await b.client.rpc('hae_status')).data.runs[0]
  assert.deepEqual([latest.added, latest.corrected, latest.repeated], [0, 0, 1])
  assert.ok(!(await b.client.rpc('hae_revoke', { p_id: parallelAccess.data })).error)
  if (process.argv.includes('--modules')) {
    await page.getByRole('button', { name: 'Aktualisieren', exact: true }).click()
    await page.getByText('Erkannte Messwertquellen', { exact: true }).click()
    await expect(page.locator('bdi').filter({ hasText: 'Apple Watch' })).toBeVisible()
    for (const theme of ['light', 'dark']) {
      await page.getByLabel('Erscheinungsbild', { exact: true }).selectOption(theme)
      for (const width of [390, 768, 1440]) {
        await page.setViewportSize({ width, height: 844 })
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      }
    }
  }
  const choices = [generateImportToken(), generateImportToken()]
  const attempts = await Promise.all(choices.map((k) => issueDay(b.client, k, original.data)))
  assert.equal(attempts.filter((r) => r.data).length, 1)
  const fresh = choices[attempts.findIndex((r) => r.data)]
  assert.equal(await send(daily, first), 401)
  assert.equal(await send(daily, fresh), 204)
  const revised = structuredClone(daily)
  revised.data.metrics[0].data[0].qty = 620
  assert.equal(await send(revised, fresh), 202)
  const proposal = await pending(b.client)
  assert.equal(await send(revised, fresh), 202)
  assert.equal((await pending(b.client)).id, proposal.id)
  if (process.argv.includes('--modules')) {
    await page.getByRole('button', { name: 'Aktualisieren', exact: true }).click()
    await page.getByRole('button', { name: 'Paket übernehmen' }).click()
    await expect(page.getByRole('button', { name: 'Paket übernehmen' })).toHaveCount(0)
  } else assert.ok(!(await decide(b.client, proposal, true)).error)
  assert.equal(await send(revised, fresh), 204)
  assert.equal(await send(daily, fresh), 204)
  assert.equal(
    (await b.client.rpc('hae_status')).data.tokens.find(
      (t) => t.active && t.kind === 'aggregate' && t.source === label,
    ).failed_reason,
    null,
  )
  console.log('PASS scoped rotation, concurrent replacement, daily replay and stale correction')
  const competing = generateImportToken()
  assert.ok((await issueDay(b.client, competing, undefined, ['activity'])).data)
  const packets = ['Watch', 'Phone'].map((source) => ({
    data: {
      metrics: [
        {
          name: 'active_energy',
          units: 'kcal',
          data: [{ source, qty: 400, date: '2024-01-05 00:00:00 +0100' }],
        },
      ],
    },
  }))
  assert.deepEqual((await Promise.all(packets.map((p) => send(p, competing)))).sort(), [202, 204])
  const status = (await b.client.rpc('hae_status')).data
  assert.equal(status.streams.filter((s) => s.family === 'active_energy').length, 1)
  assert.ok(!status.streams.some((s) => s.family === 'weight'))
  const combined = structuredClone(daily)
  combined.data.metrics[0].data[0].source = 'Watch||Phone'
  combined.data.metrics[0].data[0].qty = 810
  assert.equal(await send(combined, fresh), 202)
  const switchRequest = (await b.client.rpc('hae_status')).data.reviews.find(
    (q) => q.changes[0].metric === 'step_count',
  )
  assert.ok(!(await decide(b.client, switchRequest, true)).error)
  combined.data.metrics[0].data[0].source = 'Phone|Watch'
  assert.equal(await send(combined, fresh), 204)
  assert.equal(await send(revised, fresh), 204)
  const report = await b.client.rpc('apple_health_report', {
    p_from: '2024-01-05',
    p_to: '2024-01-05',
  })
  const steps = report.data.daily.filter((r) => r.metric === 'step_count')
  assert.equal(steps.length, 1)
  assert.equal(steps[0].total, 810)
  // Two devices propose different changes to the same revision. Only one can win.
  const peer = generateImportToken()
  assert.ok((await issueDay(b.client, peer)).data)
  for (const [access, qty] of [
    [fresh, 880],
    [peer, 830],
  ]) {
    const change = structuredClone(combined)
    change.data.metrics[0].data[0].qty = qty
    assert.equal(await send(change, access), 202)
  }
  const proposals = (await b.client.rpc('hae_status')).data.reviews.filter(
    (q) => q.changes[0].metric === 'step_count',
  )
  assert.equal(proposals.length, 2)
  assert.ok(
    !(
      await decide(
        b.client,
        proposals.find((q) => q.changes[0].after === 880),
        true,
      )
    ).error,
  )
  const late = proposals.find((q) => q.changes[0].after === 830)
  assert.equal((await decide(b.client, late, true)).error?.code, 'PT409')
  assert.ok(!(await decide(b.client, late, false)).error)
  const rawDevice = generateImportToken()
  const deviceGrant = await a.client.rpc('hae_issue', {
    p_digest: await tokenHash(rawDevice),
    p_source: 'Body',
    p_zone: 'Europe/Berlin',
    p_kind: 'sample',
    p_version: 2,
    p_scopes: ['body'],
  })
  assert.ok(deviceGrant.data)
  const moved = payload(80)
  moved.data.metrics[0].data[0].source = 'New Scale'
  assert.equal(await send(moved, rawDevice), 409)
  moved.data.metrics[0].data[0].date = '2030-01-03 08:00:00 +0100'
  assert.equal(await send(moved, rawDevice), 202)
  assert.ok(!(await decide(a.client, await pending(a.client), true)).error)
  assert.equal(await send(moved, rawDevice), 204)
  assert.equal(await send(payload(78.5), rawDevice), 204)
  moved.data.metrics[0].data[0].date = '2029-01-04 08:00:00 +0100'
  assert.equal(await send(moved, rawDevice), 409)
  console.log('PASS source isolation, conflicting first imports and owner diagnosis')
  const hos = generateImportToken()
  const issued = await issueDay(b.client, hos, undefined, ['steps', 'activity', 'vitals'])
  assert.ok(issued.data)
  const info = async () => (await b.client.rpc('hae_status')).data
  const streams = (await info()).streams
  const zone = 'Europe/Berlin'
  const yesterday = Temporal.Now.plainDateISO(zone).subtract({ days: 1 })
  const date =
    yesterday.toString() + ' 00:00:00 ' + yesterday.toZonedDateTime(zone).offset.replace(':', '')
  function metric(name, units, qty) {
    const source = streams.find((s) => s.family === name)?.source ?? 'Synthetic Watch'
    return { name, units, data: [{ date, source, ...(typeof qty === 'number' ? { qty } : qty) }] }
  }
  const packet = (...metrics) => ({ data: { metrics } })
  async function counts(expected) {
    const { added, corrected, repeated } = (await info()).runs[0]
    assert.deepEqual([added, corrected, repeated], expected)
  }
  assert.equal(await send(packet(metric('step_count', 'count', 400)), hos), 204)
  const batch = packet(
    metric('step_count', 'count', 500),
    metric('active_energy', 'kcal', 250),
    metric('apple_exercise_time', 'min', 42),
    metric('walking_running_distance', 'km', 2),
    metric('heart_rate', 'count/min', { Min: 50, Avg: 72, Max: 112 }),
    metric('resting_heart_rate', 'count/min', 58),
    metric('heart_rate_variability', 'ms', 45),
    metric('respiratory_rate', 'count/min', 14),
    metric('oxygen_saturation', '%', 97),
    metric('apple_stand_time', 'min', 95),
  )
  assert.equal(await send(batch, hos), 204)
  await counts([11, 1, 0])
  const hours = async () => {
    const d = yesterday.toString()
    const { data } = await b.client.rpc('apple_health_report', { p_from: d, p_to: d })
    return data.daily.filter((r) => r.metric === 'apple_stand_hour').map((r) => r.total)
  }
  assert.deepEqual(await hours(), [])
  batch.data.metrics.pop()
  batch.data.metrics.push(metric('apple_stand_hour', 'count', 9))
  const stand = batch.data.metrics.at(-1).data[0]
  const origin = stand.source
  stand.source = '| ' + origin + ' || ' + origin + ' |'
  assert.equal(await send(batch, hos), 204)
  await counts([1, 0, 11])
  stand.source = origin
  assert.equal(await send(batch, hos), 204)
  await counts([0, 0, 12])
  stand.source = origin + '|' + origin
  batch.data.metrics.at(-1).data[0].qty = 11
  assert.equal(await send(batch, hos), 204)
  await counts([0, 1, 11])
  assert.deepEqual(await hours(), [11])
  if (process.argv.includes('--modules')) {
    await page.goto('http://127.0.0.1:5173/aktivitaet')
    const picker = page.getByLabel('Datum der Aktivitätsringe')
    const today = yesterday.add({ days: 1 }).toString()
    await expect(picker).toHaveValue(today)
    await expect(page.locator('.end-rings dd').filter({ hasText: /^—$/ })).toHaveCount(3)
    await picker.fill(yesterday.toString())
    await expect(page.getByText('11 h', { exact: true })).toBeVisible()
    await picker.fill(today)
    await expect(page.getByText('11 h', { exact: true })).toHaveCount(0)
    const current = metric('apple_stand_hour', 'count', 0)
    current.data[0].date =
      today +
      ' 00:00:00 ' +
      Temporal.PlainDate.from(today).toZonedDateTime(zone).offset.replace(':', '')
    for (const qty of [0, 2]) {
      current.data[0].qty = qty
      assert.equal(await send(packet(current), hos), 204)
      await page.evaluate(() => window.dispatchEvent(new Event('focus')))
      await expect(page.getByText(qty + ' h', { exact: true })).toBeVisible()
      await expect(page.locator('.end-rings dd').filter({ hasText: /^—$/ })).toHaveCount(2)
    }
    await picker.fill(yesterday.toString())
  }
  batch.data.metrics.at(-1).data[0].qty = 8
  assert.equal(await send(batch, hos), 202)
  const open = (await info()).reviews.find((q) => q.access === issued.data)
  batch.data.metrics.reverse()
  assert.equal(await send(batch, hos), 202)
  batch.data.metrics[0].data[0].qty = 7
  assert.equal(await send(batch, hos), 409)
  assert.equal((await info()).failures[0].reason, 'REVIEW_PENDING')
  assert.deepEqual(await hours(), [11])
  assert.ok(!(await decide(b.client, open, true)).error)
  assert.deepEqual(await hours(), [8])
  if (process.argv.includes('--modules')) {
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await expect(page.getByLabel('Datum der Aktivitätsringe')).toHaveValue(yesterday.toString())
    await expect(page.getByText('8 h', { exact: true })).toBeVisible()
  }
  console.log('PASS HOS-01 stand minutes, stand hours, daily summary, retry and pending conflicts')
  async function sampleAccess(label, scopes) {
    const secret = generateImportToken()
    const result = await b.client.rpc('hae_issue', {
      p_digest: await tokenHash(secret),
      p_source: label,
      p_zone: zone,
      p_kind: 'sample',
      p_version: 2,
      p_scopes: scopes,
    })
    assert.ok(result.data, 'issue sample access')
    return secret
  }
  const secondPlan = await sampleAccess('HOS-02', ['body', 'sleep', 'fitness'])
  const thirdPlan = await sampleAccess('HOS-03', ['workouts'])
  const watch = 'Synthetic Watch'
  const nights = Array.from({ length: 7 }, (_, i) => {
    const start = '2026-12-0' + (i + 1) + ' 23:30:00 +0100'
    const end = '2026-12-0' + (i + 2) + ' 00:30:00 +0100'
    return {
      start,
      date: start,
      startDate: start,
      end,
      endDate: end,
      qty: 1,
      value: 'Core',
      source: watch,
    }
  })
  const point = (name, units, qty, source = 'Synthetic Scale') => ({
    name,
    units,
    data: [{ date: '2026-12-02 07:00:00 +0100', qty, source }],
  })
  const samples = packet(
    point('weight_body_mass', 'kg', 75),
    point('body_fat_percentage', '%', 20),
    point('lean_body_mass', 'kg', 54.4310844),
    point('vo2_max', 'mL/kg/min', 42),
    { name: 'sleep_analysis', units: 'hr', data: nights },
  )
  const broken = structuredClone(samples)
  broken.data.metrics.at(-1).data[6].qty = 2
  assert.equal(await send(broken, secondPlan), 422)
  assert.equal((await info()).failures[0].reason, 'SLEEP_DURATION')
  const bodyRows = async () =>
    (
      await b.client
        .from('body_measurement_values')
        .select('metric_code,value')
        .order('metric_code')
    ).data
  assert.deepEqual(await bodyRows(), [])
  const mixed = structuredClone(samples)
  mixed.data.metrics[4].data[0].value = 'Synthetic unknown'
  mixed.data.metrics[3].units = 'L/min'
  mixed.data.metrics[2].units = 'lbs'
  mixed.data.metrics[2].data[0].qty = 120
  const unusable = structuredClone(mixed)
  unusable.data.metrics[1].units = 'fraction'
  unusable.data.metrics[2].units = 'unknown'
  unusable.data.metrics[0].units = 'unknown'
  assert.equal(await send(unusable, secondPlan), 422)
  assert.deepEqual(
    new Set((await info()).failures[0].issues),
    new Set(['INVALID_UNIT', 'LEAN_MASS_UNIT', 'VO2_UNIT', 'SLEEP_STAGE']),
  )
  const unsafe = structuredClone(mixed)
  unsafe.data.metrics[4].data[2].source = 'Another Watch'
  assert.equal(await send(unsafe, secondPlan), 422)
  assert.ok((await info()).failures[0].issues.includes('MULTIPLE_SOURCES'))
  assert.equal(await send(mixed, thirdPlan), 403)
  assert.deepEqual(await bodyRows(), [])
  assert.equal(await send(mixed, secondPlan), 207)
  await counts([3, 0, 0])
  const partial = (await info()).runs[0]
  assert.deepEqual(new Set(partial.omitted), new Set(['sleep_analysis', 'vo2_max']))
  assert.deepEqual(new Set(partial.issues), new Set(['SLEEP_STAGE', 'VO2_UNIT']))
  const period = { p_from: '2026-12-01', p_to: '2026-12-08' }
  assert.equal((await b.client.rpc('apple_health_report', period)).data.segments.length, 0)
  assert.equal(await send(mixed, secondPlan), 207)
  await counts([0, 0, 3])
  if (process.argv.includes('--modules')) {
    await page.goto('http://127.0.0.1:5173/einstellungen')
    await page.getByText('Health Auto Export', { exact: true }).click()
    const alert = page.getByRole('alert').filter({ hasText: 'Teilimport' })
    await expect(alert).toContainText('SLEEP_STAGE')
    await expect(alert).toContainText('VO2_UNIT')
    await expect(page.getByText('Teilimport · 207', { exact: true }).first()).toBeVisible()
    for (const theme of ['light', 'dark']) {
      await page.getByLabel('Erscheinungsbild', { exact: true }).selectOption(theme)
      for (const width of [390, 768, 1440]) {
        await page.setViewportSize({ width, height: 844 })
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      }
    }
  }
  samples.data.metrics[4].data[0].value = 'Kernschlaf'
  samples.data.metrics[3].units = 'ml/(kg · Min.)'
  assert.equal(await send(samples, secondPlan), 204)
  await counts([8, 0, 3])
  samples.data.metrics[3].data = []
  assert.equal(await send(samples, secondPlan), 204)
  await counts([0, 0, 10])
  assert.deepEqual(
    (await bodyRows()).map((r) => [r.metric_code, r.value]),
    [
      ['body_fat_percent', 20],
      ['fat_free_mass', 54.4311],
      ['weight', 75],
    ],
  )
  const workout = {
    id: randomUUID(),
    name: 'Running',
    source: { name: watch, identifier: 'test.synthetic' },
    start: '2026-12-02 11:00:00 +0100',
    end: '2026-12-02 11:30:00 +0100',
    duration: 1700,
    activeEnergyBurned: { qty: 200, units: 'kcal' },
    distance: { qty: 5, units: 'km' },
    speed: { qty: 10, units: 'km/hr' },
  }
  const workouts = { data: { workouts: [workout] } }
  assert.equal(await send(workouts, secondPlan), 403)
  assert.equal(await send(samples, thirdPlan), 403)
  assert.equal(await send(workouts, thirdPlan), 204)
  await counts([4, 0, 0])
  assert.equal(await send(workouts, thirdPlan), 204)
  await counts([0, 0, 4])
  const result = await b.client.rpc('apple_health_report', {
    p_from: '2026-12-01',
    p_to: '2026-12-08',
  })
  assert.equal(result.data.segments.length, 7)
  assert.equal(result.data.daily.find((r) => r.metric === 'vo2_max').mean, 42)
  assert.equal(result.data.workouts.length, 1)
  assert.equal(result.data.workouts[0].performance.workout_distance.value, 5000)
  const independent = {
    ...workout,
    id: randomUUID(),
    source: { name: 'Synthetic Fitness' },
    start: '2026-12-02 07:00:00 +0100',
    end: '2026-12-02 07:50:00 +0100',
    duration: 2700,
    activeEnergyBurned: { qty: 230, units: 'kcal' },
  }
  const sessions = (...items) => ({ data: { workouts: items } })
  assert.equal(await send(sessions(independent, workout), thirdPlan), 204)
  await counts([4, 0, 4])
  assert.equal(await send(sessions(workout, independent), thirdPlan), 204)
  await counts([0, 0, 8])
  assert.equal(await send(sessions({ ...independent, source: workout.source }), thirdPlan), 409)
  assert.equal(await send(sessions({ ...independent, id: randomUUID() }), thirdPlan), 409)
  const corrected = {
    ...independent,
    duration: 2760,
    activeEnergyBurned: { qty: 240, units: 'kcal' },
  }
  assert.equal(await send(sessions(corrected), thirdPlan), 202)
  const beforeApproval = await info()
  const access = beforeApproval.tokens.find((t) => t.source === 'HOS-03')
  const approval = beforeApproval.reviews.find((review) => review.access === access.id)
  assert.equal(approval.changes.length, 2)
  assert.equal((await decide(a.client, approval, true)).error?.code, 'PT409')
  const saved = async () => (await b.client.rpc('apple_health_report', period)).data.workouts
  assert.equal((await saved())[1].value, 2700)
  if (process.argv.includes('--modules')) {
    await page.getByRole('button', { name: 'Aktualisieren', exact: true }).click()
    const accept = page
      .getByRole('heading', { name: 'Änderungen prüfen · HOS-03', exact: true })
      .locator('..')
      .getByRole('button', { name: 'Paket übernehmen', exact: true })
    await expect(page.getByText(/· Trainingsdauer$/)).toBeVisible()
    await expect(page.getByText(/· Aktivitätsenergie beim Training$/)).toBeVisible()
    await expect(page.getByText('45 → 46 Min.', { exact: true })).toBeVisible()
    await accept.click()
    await expect(accept).toHaveCount(0)
  } else assert.ok(!(await decide(b.client, approval, true)).error)
  assert.deepEqual(
    (await info()).reviews,
    beforeApproval.reviews.filter((r) => r.id !== approval.id),
  )
  assert.equal((await decide(b.client, approval, true)).error?.code, 'PT409')
  const updated = await saved()
  assert.equal(updated.length, 2)
  assert.deepEqual(
    updated.map((w) => [w.value, w.performance.workout_active_energy.value]),
    [
      [1700, 200],
      [2760, 240],
    ],
  )
  assert.equal(await send(sessions(independent), thirdPlan), 204)
  await counts([0, 0, 4])
  assert.equal(
    await send(
      sessions({ ...independent, activeEnergyBurned: { qty: 250, units: 'kcal' } }),
      thirdPlan,
    ),
    409,
  )
  assert.deepEqual(await saved(), updated)
  // Independent historical day outside previous fixtures. Never add device totals.
  const dayMetric = (name, unit, qty, source) => {
    const m = metric(name, unit, qty)
    m.data[0].date = '2026-01-21 00:00:00 +0100'
    if (source) m.data[0].source = source
    return m
  }
  const splitSteps = [
    dayMetric('step_count', 'count', 3300, 'One'),
    dayMetric('step_count', 'count', 2400, 'Two'),
  ]
  const brokenHeart = dayMetric('heart_rate', 'count/min', { Min: 50, Avg: 70, Max: 118 }, '||')
  const goodDistance = dayMetric('walking_running_distance', 'km', 2.3, 'Synthetic Watch')
  const problemPacket = packet(...splitSteps, brokenHeart, goodDistance)
  assert.equal(await send(packet(...splitSteps), hos), 422)
  assert.ok((await info()).failures[0].issues.includes('SPLIT:step_count'))
  assert.equal(await send(problemPacket, peer), 403)
  assert.deepEqual(
    await Promise.all([send(problemPacket, hos), send(problemPacket, hos)]),
    [207, 207],
  )
  await counts([0, 0, 1])
  const lastRun = (await info()).runs[0]
  assert.deepEqual(new Set(lastRun.omitted), new Set(['step_count', 'heart_rate']))
  assert.ok(lastRun.issues.includes('LABEL:heart_rate'))
  const dayReport = async () =>
    (await b.client.rpc('apple_health_report', { p_from: '2026-01-21', p_to: '2026-01-21' })).data
      .daily
  assert.deepEqual(
    (await dayReport()).map((r) => r.metric),
    ['walking_running_distance'],
  )
  if (process.argv.includes('--modules')) {
    await page.getByRole('button', { name: 'Aktualisieren', exact: true }).click()
    const warning = page.getByRole('alert').filter({ hasText: 'Teilimport · HOS-01' })
    await expect(warning).toContainText('Schritte · Mehrere getrennte Tageswerte')
    await expect(warning).toContainText('Herzfrequenz · Quellenliste')
    await warning.getByText('Quellenkonflikt lösen').click()
    await expect(warning).toContainText('erneut senden')
    for (const theme of ['light', 'dark']) {
      await page.getByLabel('Erscheinungsbild', { exact: true }).selectOption(theme)
      for (const width of [390, 768, 1440]) {
        await page.setViewportSize({ width, height: 844 })
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      }
    }
  }
  const fixedSteps = dayMetric('step_count', 'count', 3650, 'Watch | Phone')
  const fixedHeart = dayMetric(
    'heart_rate',
    'count/min',
    { Min: 50, Avg: 70, Max: 118 },
    'Synthetic Watch',
  )
  assert.equal(await send(packet(fixedSteps, fixedHeart, goodDistance), hos), 204)
  await counts([4, 0, 1])
  fixedSteps.data[0].source = 'Phone|Watch'
  assert.equal(await send(packet(goodDistance, fixedSteps, fixedHeart), hos), 204)
  await counts([0, 0, 5])
  assert.equal((await dayReport()).find((r) => r.metric === 'step_count').total, 3650)
  const proposalDay = '2026-01-22 00:00:00 +0100'
  const unknown = dayMetric('step_count', 'count', 2500, 'New synthetic source')
  const acceptedDistance = structuredClone(goodDistance)
  unknown.data[0].date = proposalDay
  acceptedDistance.data[0].date = proposalDay
  assert.equal(await send(packet(unknown, acceptedDistance), hos), 202)
  const sourceReview = (await info()).reviews.find((q) => q.access === issued.data)
  assert.equal(sourceReview.size, 1)
  assert.equal(sourceReview.changes[0].metric, 'step_count')
  if (process.argv.includes('--modules')) {
    await page.getByRole('button', { name: 'Aktualisieren', exact: true }).click()
    const alert = page.getByRole('alert').filter({ hasText: 'Teilimport · HOS-01' })
    await expect(alert).toContainText('Noch nicht übernommen: Schritte')
    await page
      .getByText('New synthetic source', { exact: false })
      .filter({ visible: true })
      .first()
      .waitFor()
    const section = page
      .getByRole('heading', { name: 'Änderungen prüfen · HOS-01', exact: true })
      .locator('..')
      .filter({ hasText: 'New synthetic source' })
    await section.getByRole('button', { name: 'Verwerfen', exact: true }).click()
    await expect(alert).toHaveCount(0)
  } else assert.ok(!(await decide(b.client, sourceReview, false)).error)
  const remained = await b.client.rpc('apple_health_report', {
    p_from: '2026-01-22',
    p_to: '2026-01-22',
  })
  assert.deepEqual(
    remained.data.daily.map((r) => r.metric),
    ['walking_running_distance'],
  )
  console.log(
    'PASS HOS-01 simultaneous partials, scoped diagnostics, controlled retry, no device sum',
  )
  console.log('PASS HOS-03 independent sources, duplicate prevention, owner approval, stale replay')
  console.log(
    'PASS HOS-02 and HOS-03 seven nights, rollback, diagnostics, body projection, workouts, scopes, replay',
  )
} finally {
  await browser?.close()
  server.close()
  for (const account of clients) {
    const result = await admin.auth.admin.deleteUser(account.id)
    assert.ok(!result.error, 'cleanup')
  }
}

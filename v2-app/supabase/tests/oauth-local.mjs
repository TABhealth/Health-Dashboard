import './browser-policy.mjs'
// Real local Edge + Auth + PostgreSQL + React browser. No remote destination accepted.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { randomBytes, randomUUID } from 'node:crypto'
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs'
import { request as httpRequest } from 'node:http'
import { createClient } from '@supabase/supabase-js'
import { chromium, expect } from '@playwright/test'
import { startOAuthMock } from './oauth-mock.mjs'
const cli = 'node_modules/supabase/dist/supabase.js'
const reuseServers = process.argv.includes('--reuse-local-servers')
const config = JSON.parse(
  execFileSync(process.execPath, [cli, 'status', '-o', 'json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }),
)
assert.equal(config.API_URL, 'http://127.0.0.1:54321')
const key = config.PUBLISHABLE_KEY || config.ANON_KEY
const make = () =>
  createClient(config.API_URL, key, { auth: { persistSession: false, autoRefreshToken: false } })
const a = make(),
  b = make(),
  password = `Synthetic-${randomUUID()}-9a!`,
  email = `synthetic-oauth-${randomUUID()}@example.test`
assert.ifError((await a.auth.signUp({ email, password })).error)
assert.ifError(
  (await b.auth.signUp({ email: `synthetic-oauth-${randomUUID()}@example.test`, password })).error,
)
const owner = (await a.auth.getUser()).data.user.id
const sql = (q) =>
  execFileSync(
    'docker',
    [
      'exec',
      '-i',
      'supabase_db_v2-app',
      'psql',
      '-XAt',
      '-v',
      'ON_ERROR_STOP=1',
      '-U',
      'postgres',
      '-d',
      'postgres',
    ],
    { input: q, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] },
  ).trim()
mkdirSync('.tmp', { recursive: true })
const secretsPath = '.tmp/oauth-secrets.json'
if (reuseServers) assert.ok(existsSync(secretsPath), 'Start the local OAuth runtime first')
// Persist outside the database so restarting cannot silently discard the encryption key.
const secrets = existsSync(secretsPath)
  ? JSON.parse(readFileSync(secretsPath, 'utf8'))
  : {
      mockSecret: randomBytes(32).toString('hex'),
      keys: { local1: randomBytes(32).toString('hex') },
      activeKey: 'local1',
    }
if (!reuseServers) {
  writeFileSync(secretsPath, JSON.stringify(secrets), { mode: 0o600 })
  writeFileSync(
    '.tmp/oauth.env',
    `OAUTH_APP_ORIGIN=http://127.0.0.1:5173\nOAUTH_MOCK_SECRET=${secrets.mockSecret}\nOAUTH_ACTIVE_KEY=${secrets.activeKey}\nOAUTH_KEYS=${JSON.stringify(secrets.keys)}\n`,
    { mode: 0o600 },
  )
}
const mock = await startOAuthMock(secrets.mockSecret)
const base = 'http://127.0.0.1:54321/functions/v1/withings-oauth'
// Node fetch adds Sec-Fetch-Mode: cors. These probes simulate a form navigation.
function postHandoff(url, { method, headers, body }) {
  assert.equal(url, base + '/authorize')
  return new Promise((resolve, reject) => {
    const request = httpRequest(
      url,
      { method, headers: { ...headers, 'Sec-Fetch-Mode': 'navigate' }, timeout: 8000 },
      (response) => {
        response.resume()
        resolve({ status: response.statusCode, headers: new Headers(response.headers) })
      },
    )
    request.on('timeout', () => request.destroy(new Error('Local handoff timed out')))
    request.on('error', reject)
    request.end(body)
  })
}
const call = async (client, action, body = {}) =>
  fetch(`${base}/${action}`, {
    method: 'POST',
    headers: {
      Origin: 'http://127.0.0.1:5173',
      Authorization: `Bearer ${(await client.auth.getSession()).data.session?.access_token ?? 'invalid'}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    redirect: 'manual',
  })
let edge, vite, browser, page
const results = []
const ok = (name) => {
  results.push(name)
  console.log(`PASS ${name}`)
}
try {
  if (!reuseServers) {
    edge = spawn(
      process.execPath,
      [
        cli,
        'functions',
        'serve',
        'withings-oauth',
        '--env-file',
        '.tmp/oauth.env',
        '--network-id',
        'health-os-v2-local',
        '--log-level',
        'error',
      ],
      { stdio: 'ignore' },
    )
    // CLI replaces the previous local edge container asynchronously. Do not probe a stale one.
    await new Promise((r) => setTimeout(r, 3000))
  }
  let ready = false
  for (let i = 0; i < (reuseServers ? 5 : 100); i++) {
    try {
      const r = await call(a, 'status')
      if (r.ok) {
        ready = true
        break
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 300))
  }
  assert.ok(ready, 'Local Edge Runtime did not become ready; verify local function configuration')
  const start = await (await call(a, 'start')).json()
  assert.equal(
    (
      await postHandoff(start.authorize, {
        method: 'POST',
        headers: {
          Origin: 'http://evil.test',
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: `handoff=${start.handoff}`,
        redirect: 'manual',
      })
    ).status,
    403,
  )
  ok('Foreign origin rejected')
  const authorize = () =>
    postHandoff(start.authorize, {
      method: 'POST',
      headers: {
        Origin: 'http://127.0.0.1:5173',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: `handoff=${start.handoff}`,
      redirect: 'manual',
    })
  const nav = await authorize()
  assert.equal(nav.status, 303)
  assert.equal((await authorize()).status, 400)
  ok('Handoff single use')
  const cookie = nav.headers.get('set-cookie').split(';')[0]
  const consent = await fetch(nav.headers.get('location'), { redirect: 'manual' })
  const callback = consent.headers.get('location')
  assert.equal((await fetch(callback, { redirect: 'manual' })).status, 400)
  assert.equal(
    (
      await fetch(callback, {
        headers: { Cookie: 'health_os_mock_oauth=' + 'a'.repeat(64) },
        redirect: 'manual',
      })
    ).status,
    400,
  )
  const bad = new URL(callback)
  bad.searchParams.set('state', 'f'.repeat(64))
  assert.equal((await fetch(bad, { headers: { Cookie: cookie }, redirect: 'manual' })).status, 400)
  ok('Missing/foreign browser cookie and manipulated state rejected before exchange')
  assert.equal(
    (await fetch(callback, { headers: { Cookie: cookie }, redirect: 'manual' })).status,
    303,
  )
  assert.equal(
    (await fetch(callback, { headers: { Cookie: cookie }, redirect: 'manual' })).status,
    400,
  )
  ok('Callback replay rejected')
  assert.equal((await call(b, 'complete', { confirm: true })).status, 400)
  ok('Foreign account cannot activate pending tokens')
  assert.equal(
    sql(`select count(*) from imports_private.connections where user_id='${owner}'`),
    '0',
  )
  assert.ok((await (await call(a, 'status')).json()).pending)
  ok('Pending tokens do not activate connection')
  assert.equal((await call(a, 'complete', { confirm: true })).status, 200)
  const state = await (await call(a, 'status')).json()
  assert.equal(state.state, 'active')
  const stored = sql(
    `select encode(ciphertext,'hex') from imports_private.credentials k join imports_private.connections c on c.id=k.connection_id where c.user_id='${owner}'`,
  )
  for (const token of mock.control.tokens) {
    assert.ok(!stored.includes(Buffer.from(token).toString('hex')))
    assert.ok(!JSON.stringify(state).includes(token))
  }
  ok('Activation, encrypted at-rest tokens and safe status projection')
  const foreignStart = await (await call(b, 'start')).json()
  const foreignNav = await postHandoff(foreignStart.authorize, {
    method: 'POST',
    headers: {
      Origin: 'http://127.0.0.1:5173',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: `handoff=${foreignStart.handoff}`,
    redirect: 'manual',
  })
  const foreignConsent = await fetch(foreignNav.headers.get('location'), { redirect: 'manual' })
  assert.equal(
    (
      await fetch(foreignConsent.headers.get('location'), {
        headers: { Cookie: foreignNav.headers.get('set-cookie').split(';')[0] },
        redirect: 'manual',
      })
    ).status,
    303,
  )
  assert.equal((await call(b, 'complete', { confirm: true })).status, 400)
  assert.equal((await (await call(a, 'status')).json()).state, 'active')
  assert.equal(
    sql(
      `select count(*) from imports_private.connections where user_id='${(await b.auth.getUser()).data.user.id}'`,
    ),
    '0',
  )
  ok('Already assigned provider identity cannot be stolen; activation rolls back')
  mock.control.delay = 700
  const pair = await Promise.all([call(a, 'refresh'), call(a, 'refresh')])
  assert.deepEqual(pair.map((r) => r.status).sort(), [200, 409])
  assert.equal(mock.control.refreshCount, 1)
  assert.equal(
    sql(
      `select token_generation from imports_private.credentials k join imports_private.connections c on c.id=k.connection_id where c.user_id='${owner}'`,
    ),
    '2',
  )
  ok('Concurrent refresh serialized; rotated pair committed')
  mock.control.failRefresh = true
  assert.equal((await call(a, 'refresh')).status, 409)
  assert.equal((await (await call(a, 'status')).json()).state, 'refresh_uncertain')
  const count = mock.control.refreshCount
  assert.equal((await call(a, 'refresh')).status, 400)
  assert.equal(mock.control.refreshCount, count)
  ok('Uncertain rotation blocked without retrying old refresh token')
  mock.control.failRefresh = false
  mock.control.failRevoke = true
  assert.equal((await call(a, 'disconnect', { confirm: true })).status, 200)
  assert.equal(
    sql(
      `select count(*) from imports_private.credentials k join imports_private.connections c on c.id=k.connection_id where c.user_id='${owner}'`,
    ),
    '0',
  )
  assert.equal((await (await call(a, 'status')).json()).state, 'revocation_pending')
  ok('Disconnect deletes tokens despite provider failure')
  mock.control.failRevoke = false
  assert.equal((await call(a, 'disconnect', { confirm: true })).status, 200)
  assert.equal((await (await call(a, 'status')).json()).state, 'disconnected')
  ok('Explicit retry completes mock revocation')
  const expired = await (await call(a, 'start')).json()
  sql(
    `update imports_private.oauth_attempts set expires_at=now()-interval '1 second' where user_id='${owner}' and phase='handoff';`,
  )
  assert.equal(
    (
      await postHandoff(expired.authorize, {
        method: 'POST',
        headers: {
          Origin: 'http://127.0.0.1:5173',
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: `handoff=${expired.handoff}`,
        redirect: 'manual',
      })
    ).status,
    400,
  )
  ok('Expired handoff rejected')
  const stateStart = await (await call(a, 'start')).json()
  const stateNav = await postHandoff(stateStart.authorize, {
    method: 'POST',
    headers: {
      Origin: 'http://127.0.0.1:5173',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: `handoff=${stateStart.handoff}`,
    redirect: 'manual',
  })
  const stateConsent = await fetch(stateNav.headers.get('location'), { redirect: 'manual' })
  sql(
    `update imports_private.oauth_attempts set expires_at=now()-interval '1 second' where user_id='${owner}' and phase='authorized';`,
  )
  const tokenCount = mock.control.tokens.length
  assert.equal(
    (
      await fetch(stateConsent.headers.get('location'), {
        headers: { Cookie: stateNav.headers.get('set-cookie').split(';')[0] },
        redirect: 'manual',
      })
    ).status,
    400,
  )
  assert.equal(mock.control.tokens.length, tokenCount)
  ok('Expired OAuth state rejected before token exchange')
  assert.equal((await call(make(), 'status')).status, 400)
  ok('Anonymous and invalid session rejected')
  // Full React navigation, not a simulated handler.
  if (!reuseServers && !process.argv.includes('--reuse-local-vite')) {
    vite = spawn(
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
    assert.equal(vite.exitCode, null)
  }
  browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  })
  const context = await browser.newContext(),
    errors = []
  await context.route('**/*', (route) =>
    ['http://127.0.0.1:5173', 'http://127.0.0.1:54321', 'http://127.0.0.1:54328'].includes(
      new URL(route.request().url()).origin,
    )
      ? route.continue()
      : route.abort(),
  )
  page = await context.newPage()
  // Retired component mounted only inside the isolated local browser test.
  await page.route('http://127.0.0.1:5173/src/pages/SettingsPage.tsx*', async (route) => {
    const response = await route.fetch()
    const body = await response.text()
    assert.ok(body.includes('_jsxDEV(MfaSettings,'))
    await route.fulfill({
      response,
      body:
        'import { WithingsConnection } from "/src/features/imports/WithingsConnection.tsx";\n' +
        body.replace(
          '_jsxDEV(MfaSettings,',
          '_jsxDEV(WithingsConnection, {}, "mock"), _jsxDEV(MfaSettings,',
        ),
    })
  })
  page.on('pageerror', () => errors.push('runtime'))
  await page.goto('http://127.0.0.1:5173/login')
  await page.getByLabel('E-Mail', { exact: true }).fill(email)
  await page.getByLabel('Passwort', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click()
  await page.waitForURL('**/')
  await page.goto('http://127.0.0.1:5173/einstellungen')
  await expect(page.getByRole('heading', { name: 'Einstellungen', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Withings Lokaler Mock' })).toBeVisible()
  await page.getByRole('button', { name: 'Mock verknüpfen', exact: true }).click()
  await expect(
    page.getByRole('button', { name: 'Verknüpfung bestätigen', exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Verknüpfung bestätigen', exact: true }).click()
  await expect(
    page.getByRole('region', { name: 'Withings Lokaler Mock' }).getByRole('status'),
  ).toHaveText('Verbunden')
  const storage = await page.evaluate(() => JSON.stringify({ ...localStorage }))
  for (const token of mock.control.tokens) assert.ok(!storage.includes(token))
  const reconnect = page.getByRole('button', { name: 'Erneut verknüpfen' })
  await reconnect.focus()
  await expect(reconnect).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByText('Verbindung trennen', { exact: true })).toBeFocused()
  for (const width of [390, 768, 1440])
    for (const theme of ['light', 'dark']) {
      await page.setViewportSize({ width, height: 1000 })
      await page.emulateMedia({ colorScheme: theme })
      await page.evaluate((t) => {
        document.documentElement.dataset.theme = t
        document.documentElement.classList.toggle('dark', t === 'dark')
      }, theme)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      mkdirSync('qa-screenshots/oauth', { recursive: true })
      await page.screenshot({
        path: `qa-screenshots/oauth/einstellungen-${width}-${theme}.png`,
        fullPage: true,
      })
    }
  await page.getByText('Verbindung trennen', { exact: true }).click()
  await page.getByRole('button', { name: 'Trennen bestätigen' }).click()
  await expect(
    page.getByRole('region', { name: 'Withings Lokaler Mock' }).getByRole('status'),
  ).toHaveText('Getrennt')
  assert.deepEqual(errors, [])
  ok(
    'Real React → Edge → mock → callback → confirmation → disconnect; six viewport/theme screenshots',
  )
  console.log(
    `${results.length} local OAuth/API/browser scenario groups passed. Existing accounts retained.`,
  )
} catch (e) {
  if (page) {
    mkdirSync('qa-screenshots/oauth', { recursive: true })
    await page.screenshot({ path: 'qa-screenshots/oauth/failure.png', fullPage: true })
    console.log(
      'Browser path:',
      new URL(page.url()).pathname,
      'headings:',
      await page.getByRole('heading').allTextContents(),
    )
  }
  throw e
} finally {
  await browser?.close()
  vite?.kill()
  if (edge && edge.exitCode === null) {
    const ended = new Promise((r) => edge.once('exit', r))
    edge.kill()
    await ended
    await new Promise((r) => setTimeout(r, 1500))
  }
  await mock.close()
  for (const client of [a, b]) await client.auth.signOut()
}

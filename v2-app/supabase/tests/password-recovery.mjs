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
const key = status.PUBLISHABLE_KEY || status.ANON_KEY
assert.ok(key, 'Lokaler veröffentlichbarer Schlüssel fehlt')
const api = 'http://127.0.0.1:54321'
const email = `synthetic-recovery-${randomUUID()}@example.test`
const oldPassword = `Old-${randomUUID()}-9a!`
const newPassword = `New-${randomUUID()}-9a!`
async function post(path, body) {
  return fetch(api + path, {
    method: 'POST',
    headers: { apikey: key, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}
const signup = await post('/auth/v1/signup', { email, password: oldPassword })
assert.ok(signup.ok, `Lokale Testkonto-Erstellung fehlgeschlagen: ${signup.status}`)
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
  let ready = false
  for (let i = 0; i < 50; i++) {
    try {
      ready = (await fetch('http://127.0.0.1:5173/login')).ok
      if (ready) break
    } catch {
      /* server starting */
    }
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  assert.ok(
    ready && (server?.exitCode ?? null) === null,
    'Vite-Testserver nicht verfügbar oder Port 5173 belegt',
  )
  browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  })
  const page = await browser.newPage()
  await page.goto('http://127.0.0.1:5173/login')
  await page.getByLabel('E-Mail').fill(email)
  await page.getByRole('button', { name: 'Passwort vergessen?' }).click()
  await page
    .getByText('Falls ein Konto besteht, wurde eine E-Mail zur Wiederherstellung versendet.')
    .waitFor()
  let message
  for (let i = 0; i < 50; i++) {
    const inbox = await (await fetch('http://127.0.0.1:54324/api/v1/messages')).json()
    message = inbox.messages?.find((item) =>
      item.To?.some((recipient) => recipient.Address === email),
    )
    if (message) break
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  assert.ok(message, 'Wiederherstellungs-E-Mail nicht empfangen')
  const mail = await (await fetch(`http://127.0.0.1:54324/api/v1/message/${message.ID}`)).json()
  const match = (mail.Text || mail.HTML || '').match(/https?:\/\/[^\s"<>]+/g) || []
  const link = match.find((value) => value.includes('/auth/v1/verify'))?.replace(/&amp;/g, '&')
  assert.ok(link, 'Wiederherstellungslink fehlt')
  assert.equal(new URL(link).origin, api, 'Unerwartetes Linkziel')
  await page.goto(link)
  await page.waitForURL('http://127.0.0.1:5173/passwort*')
  await page.getByLabel('Neues Passwort').fill(newPassword)
  await page.getByRole('button', { name: 'Passwort speichern' }).click()
  await page.getByText('Passwort geändert. Du kannst dich jetzt anmelden.').waitFor()
  const oldLogin = await post('/auth/v1/token?grant_type=password', {
    email,
    password: oldPassword,
  })
  assert.equal(oldLogin.status, 400, 'Altes Passwort nicht abgelehnt')
  await page.goto('http://127.0.0.1:5173/login')
  await page.getByLabel('E-Mail').fill(email)
  await page.getByLabel('Passwort', { exact: true }).fill(newPassword)
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click()
  await page.getByLabel('Benutzerkonto').waitFor()
  await page.goto('http://127.0.0.1:5173/passwort')
  await page.getByText(/ungültig oder abgelaufen/i).waitFor()
  await page.goto('http://127.0.0.1:5173/')
  await page.getByLabel('Benutzerkonto').click()
  await page.getByRole('button', { name: 'Abmelden' }).click()
  await page.goto(link)
  await page.getByText(/ungültig oder abgelaufen/i).waitFor()
  await page.goto('http://127.0.0.1:5173/passwort')
  await page.getByText(/ungültig oder abgelaufen/i).waitFor()
  console.log(
    'Wiederherstellung über React, Mailpit und lokale Auth-API bestanden; verwendeter und ungültiger Link abgelehnt.',
  )
} catch (error) {
  console.error(
    'Wiederherstellungstest fehlgeschlagen:',
    error instanceof Error
      ? error.message.split('\n')[0].replace(/https?:\/\/\S+/g, '[URL entfernt]')
      : 'Unbekannter Fehler',
  )
  process.exitCode = 1
} finally {
  await browser?.close()
  server?.kill()
}

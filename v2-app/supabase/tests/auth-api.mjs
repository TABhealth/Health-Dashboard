import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'

// Fixed loopback target; refuse remote or caller-supplied endpoints.
const base = 'http://127.0.0.1:54321'
const status = JSON.parse(
  execFileSync(
    process.execPath,
    ['node_modules/supabase/dist/supabase.js', 'status', '-o', 'json'],
    { encoding: 'utf8' },
  ),
)
const key = status.PUBLISHABLE_KEY || status.ANON_KEY
assert.ok(key, 'Lokaler veröffentlichbarer Schlüssel fehlt')

async function request(path, { method = 'GET', token, body, prefer } = {}) {
  const headers = { apikey: key, 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  if (prefer) headers.Prefer = prefer
  const response = await fetch(base + path, { method, headers, body: body && JSON.stringify(body) })
  const text = await response.text()
  let data
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = null
  }
  return { status: response.status, data }
}

const suffix = randomUUID()
const password = `Synthetic-${randomUUID()}-9a!`
async function signup(label) {
  const email = `synthetic-${label}-${suffix}@example.test`
  const registration = await request('/auth/v1/signup', {
    method: 'POST',
    body: { email, password },
  })
  assert.ok([200, 201].includes(registration.status), `Registrierung: ${registration.status}`)
  const login = await request('/auth/v1/token?grant_type=password', {
    method: 'POST',
    body: { email, password },
  })
  assert.equal(login.status, 200, 'Anmeldung (E-Mail-Bestätigung muss lokal deaktiviert sein)')
  assert.ok(login.data?.access_token && login.data?.user?.id, 'Sitzung fehlt')
  return { email, id: login.data.user.id, token: login.data.access_token }
}

const a = await signup('a')
const b = await signup('b')
const bad = await request('/auth/v1/token?grant_type=password', {
  method: 'POST',
  body: { email: a.email, password: 'synthetic-invalid' },
})
assert.equal(bad.status, 400, 'Ungültiges Passwort muss abgelehnt werden')
for (const [table, column] of [
  ['profiles', 'id'],
  ['user_settings', 'user_id'],
]) {
  const own = await request(`/rest/v1/${table}?${column}=eq.${a.id}&select=*`, { token: a.token })
  assert.equal(own.status, 200)
  assert.equal(own.data.length, 1, `${table}: eigener Datensatz fehlt`)
  const foreign = await request(`/rest/v1/${table}?${column}=eq.${b.id}&select=*`, {
    token: a.token,
  })
  assert.equal(foreign.status, 200)
  assert.equal(foreign.data.length, 0, `${table}: fremder Datensatz sichtbar`)
  const anonymous = await request(`/rest/v1/${table}?select=*`)
  assert.ok(anonymous.status === 401 || anonymous.status === 403, `${table}: anonymer Zugriff`)
  const deletion = await request(`/rest/v1/${table}?${column}=eq.${a.id}`, {
    method: 'DELETE',
    token: a.token,
  })
  assert.ok(deletion.status === 401 || deletion.status === 403, `${table}: Löschen zulässig`)
}
const update = await request(`/rest/v1/user_settings?user_id=eq.${a.id}`, {
  method: 'PATCH',
  token: a.token,
  body: { distance_unit: 'mi' },
  prefer: 'return=representation',
})
assert.equal(update.status, 200)
assert.equal(update.data[0]?.distance_unit, 'mi')
const foreignUpdate = await request(`/rest/v1/user_settings?user_id=eq.${b.id}`, {
  method: 'PATCH',
  token: a.token,
  body: { distance_unit: 'mi' },
  prefer: 'return=representation',
})
assert.equal(foreignUpdate.status, 200)
assert.equal(foreignUpdate.data.length, 0)
const bSettings = await request(`/rest/v1/user_settings?user_id=eq.${b.id}&select=distance_unit`, {
  token: b.token,
})
assert.equal(bSettings.data[0]?.distance_unit, 'km', 'Fremder Datensatz wurde verändert')
const transfer = await request(`/rest/v1/user_settings?user_id=eq.${a.id}`, {
  method: 'PATCH',
  token: a.token,
  body: { user_id: b.id },
})
assert.ok(transfer.status === 401 || transfer.status === 403, 'Benutzerzuordnung geändert')
for (const user of [a, b]) {
  const logout = await request('/auth/v1/logout', { method: 'POST', token: user.token })
  assert.equal(logout.status, 204, 'Abmeldung fehlgeschlagen')
}
console.log('Lokale Auth-/API-Integrationstests bestanden (2 synthetische Konten).')

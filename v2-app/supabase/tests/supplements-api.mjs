import { createClient } from '@supabase/supabase-js'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import { localStatus, base } from '../../server/health-auto-export.mjs'
import { Temporal } from '@js-temporal/polyfill'
const local = localStatus()
assert.equal(base, 'http://127.0.0.1:54321')
assert.equal(local.API_URL, base)
const create = () =>
  createClient(base, local.ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
const admin = createClient(base, local.SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
})
const ids = []
async function account() {
  const client = create()
  const { data, error } = await client.auth.signUp({
    email: 'synthetic-supplement-' + randomUUID() + '@example.test',
    password: randomUUID() + 'An!',
  })
  assert.ok(!error && data.session && data.user)
  ids.push(data.user.id)
  return client
}
try {
  const a = await account(),
    b = await account()
  const { data: profile } = await a.from('profiles').select('timezone').single()
  const day = Temporal.Now.plainDateISO(profile.timezone).toString()
  const future = Temporal.PlainDate.from(day).add({ days: 1 }).toString()
  const version = {
    name: 'Synthetic',
    form: 'Test',
    amount: 1,
    ingredients: [{ name: 'Probe', unit: 'mg', dose: 2 }],
    starts_on: day,
    revision: 1,
  }
  const { data } = await a
    .from('supplement_versions')
    .insert(version)
    .select('supplement_id')
    .single()
  assert.ok(data)
  const intake = { ...data, revision: 1, version: 1, local_date: day, status: 'taken' }
  const write = (c, status) => c.from('supplement_intakes').insert({ ...intake, status })
  assert.ok((await write(b, 'taken')).error)
  assert.ok((await create().rpc('supplement_snapshot', {})).error)
  const results = await Promise.all([write(a, 'taken'), write(a, 'skipped')])
  assert.equal(results.filter((x) => !x.error).length, 1)
  assert.ok(results.some((x) => x.error?.code === '40001' || x.error?.code === '23505'))
  const edit = (amount) =>
    a
      .from('supplement_versions')
      .insert({ ...data, ...version, amount, starts_on: future, revision: 2 })
  const changed = await Promise.all([edit(2), edit(3)])
  assert.equal(changed.filter((x) => !x.error).length, 1)
  assert.deepEqual((await b.rpc('supplement_snapshot', {})).data, { events: [], versions: [] })
  const snap = (await a.rpc('supplement_snapshot', {})).data
  assert.equal(snap.events.length, 1)
  assert.equal(snap.versions.length, 2)
  assert.equal(snap.versions[0].amount, 1)
  assert.ok(
    (await a.from('supplement_versions').delete().eq('supplement_id', data.supplement_id)).error,
  )
  console.log('PASS concurrent intake and version, owner, anonymous, immutable history')
} finally {
  for (const id of ids) assert.ok(!(await admin.auth.admin.deleteUser(id)).error)
}

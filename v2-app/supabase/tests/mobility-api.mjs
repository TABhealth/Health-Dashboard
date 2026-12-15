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
    email: 'synthetic-mobility-' + randomUUID() + '@example.test',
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

  const plan = {
    id: randomUUID(),
    revision: 1,
    name: 'Demo',
    weekdays: [1],
    steps: [{ exercise: 'cat', seconds: 30, reps: 2 }],
  }
  assert.ok(!(await a.from('mobility_programs').insert(plan)).error)
  const session = {
    id: randomUUID(),
    revision: 1,
    program_id: plan.id,
    program_revision: 1,
    local_date: day,
    seconds: 30,
  }
  const save = (client) => client.from('mobility_sessions').insert(session)
  assert.ok((await save(b)).error)
  const results = await Promise.all([save(a), save(a)])
  assert.equal(results.filter((r) => !r.error).length, 1)
  assert.equal((await a.rpc('mobility_snapshot')).data.sessions.length, 1)
  assert.deepEqual((await b.rpc('mobility_snapshot')).data, {
    programs: [],
    sessions: [],
    exercises: [],
  })
  const updates = await Promise.all(
    [true, false].map((deleted) =>
      a.from('mobility_sessions').insert({ ...session, revision: 2, seconds: 40, deleted }),
    ),
  )
  assert.equal(updates.filter((r) => !r.error).length, 1)
  assert.equal((await a.rpc('mobility_snapshot')).data.sessions.length, updates[0].error ? 1 : 0)
  assert.ok((await b.from('mobility_sessions').insert({ ...session, user_id: ids[0] })).error)
  assert.ok((await a.from('mobility_programs').delete().eq('id', plan.id)).error)
} finally {
  for (const id of ids) assert.ok(!(await admin.auth.admin.deleteUser(id)).error)
}

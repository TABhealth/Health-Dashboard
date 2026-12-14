import { execFileSync } from 'node:child_process'
import { randomUUID, randomBytes, createCipheriv, createDecipheriv, createHash } from 'node:crypto'
import assert from 'node:assert/strict'
// Local synthetic drill only. No account data is read from the development DB.
// Only schema definitions and the public metric catalogue are copied.
const cli = (args) =>
  execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
assert.ok(!process.env.DOCKER_HOST && !process.env.DOCKER_CONTEXT)
assert.equal(
  cli(['context', 'inspect', '--format', '{{.Endpoints.docker.Host}}']),
  'npipe:////./pipe/dockerDesktopLinuxEngine',
)
const container = cli(['inspect', '--format', '{{.Id}}', 'supabase_db_v2-app'])
assert.match(container, /^[0-9a-f]{64}$/)
assert.equal(
  cli(['inspect', '--format', '{{index .Config.Labels "com.supabase.cli.project"}}', container]),
  'v2-app',
)
const suffix = randomUUID().replaceAll('-', ''),
  a = 'qa_hae_a_' + suffix,
  b = 'qa_hae_b_' + suffix
const created = []
const docker = (args, input) =>
  execFileSync('docker', ['exec', '-i', container, ...args], {
    input,
    stdio: ['pipe', 'pipe', 'pipe'],
    maxBuffer: 30000000,
  })
const sql = (db, q) =>
  docker(['psql', '-U', 'supabase_admin', '-d', db, '-AtXq', '-v', 'ON_ERROR_STOP=1'], q)
    .toString()
    .trim()
const dump = (db, only = false) =>
  docker([
    'pg_dump',
    '-U',
    'supabase_admin',
    '-Fc',
    ...(only ? ['--schema-only'] : []),
    '-n',
    'public',
    '-n',
    'auth',
    '-n',
    'storage',
    '-n',
    'imports_private',
    '-n',
    'hae_private',
    db,
  ])
const restore = (db, data) =>
  docker(
    ['pg_restore', '-U', 'supabase_admin', '--exit-on-error', '--single-transaction', '-d', db],
    data,
  )
const uid = randomUUID(),
  other = randomUUID()
const role = (id) =>
  "set role authenticated;set request.jwt.claim.sub='" +
  id +
  "';set request.jwt.claims='" +
  JSON.stringify({ sub: id, role: 'authenticated' }) +
  "';"
const check = (db) =>
  sql(
    db,
    "select count(*) from auth.users;select count(*) from hae_private.readings;select count(*) from hae_private.superseded;select count(*) from public.body_measurement_versions;select count(*) from public.apple_ring_history;select bool_and(relrowsecurity) from pg_class where relnamespace='hae_private'::regnamespace and relkind='r';select has_schema_privilege('authenticated','hae_private','usage');select has_function_privilege('anon','public.hae_status()','execute');select count(*) from hae_private.tokens where revoked is null;" +
      role(uid) +
      "select jsonb_array_length(public.apple_health_report('2026-10-12','2026-10-12')->'daily');select count(*) from public.apple_ring_history;" +
      role(other) +
      "select jsonb_array_length(public.apple_health_report('2026-10-12','2026-10-12')->'daily');select count(*) from public.apple_ring_history;",
  )
try {
  for (const db of [a, b]) {
    docker(['createdb', '-U', 'supabase_admin', '-T', 'template0', db])
    created.push(db)
    sql(
      db,
      'drop schema public; create schema extensions; create extension pgcrypto schema extensions; create extension "uuid-ossp" schema extensions;',
    )
  }
  restore(a, dump('postgres', true))
  restore(
    a,
    docker([
      'pg_dump',
      '-U',
      'supabase_admin',
      '-Fc',
      '--data-only',
      '-t',
      'public.body_metric_definitions',
      'postgres',
    ]),
  )
  sql(
    a,
    "insert into auth.users(id,email) values ('" +
      uid +
      "','synthetic-a@example.test'),('" +
      other +
      "','synthetic-b@example.test');" +
      role(uid) +
      "select public.save_apple_targets(0,440,8500,180,510,35,12);select public.hae_issue(repeat('a',64),'QA','Europe/Berlin',2,'sample',array['body','steps']);",
  )
  for (const value of [79, 80]) {
    const rows = ['weight', 'step_count'].map((metric, i) => ({
      metric,
      unit: i ? 'count' : 'kg',
      kind: 'sample',
      source: 'QA',
      at: '2026-10-12T08:00:00Z',
      value: i ? 8000 : value,
    }))
    sql(
      a,
      "set role service_role;select public.hae_commit(repeat('a',64),'" +
        JSON.stringify(rows) +
        "');",
    )
  }
  sql(
    a,
    role(uid) + "select public.hae_review((public.hae_status()->'reviews'->0->>'id')::uuid,true);",
  )
  sql(a, role(uid) + "select public.hae_revoke((public.hae_status()->'tokens'->0->>'id')::uuid);")
  const fingerprint = (db) =>
    sql(
      db,
      [
        'hae_private.readings',
        'hae_private.streams',
        'hae_private.superseded',
        'hae_private.runs',
        'hae_private.history',
        'hae_private.reviews',
        'hae_private.failures',
        'hae_private.tokens',
        'public.apple_health_goals',
        'public.apple_ring_history',
        'public.body_measurement_values',
        'public.body_measurement_versions',
      ]
        .map(
          (table) =>
            "select md5(string_agg(to_jsonb(t)::text,',' order by to_jsonb(t)::text)) from " +
            table +
            ' t;',
        )
        .join(''),
    )
  const original = fingerprint(a)
  const before = check(a)
  assert.equal(before, '2\n2\n1\n2\n1\nt\nf\nf\n0\n1\n1\n0\n0')
  const key = randomBytes(32),
    iv = randomBytes(12),
    cipher = createCipheriv('aes-256-gcm', key, iv)
  const raw = dump(a),
    hash = (x) => createHash('sha256').update(x).digest('hex')
  const encrypted = Buffer.concat([cipher.update(raw), cipher.final()])
  const decrypt = (buf) => {
    const d = createDecipheriv('aes-256-gcm', key, iv)
    d.setAuthTag(cipher.getAuthTag())
    return Buffer.concat([d.update(buf), d.final()])
  }
  const corrupt = Buffer.from(encrypted)
  corrupt[0] ^= 1
  assert.throws(() => decrypt(corrupt))
  const restored = decrypt(encrypted)
  assert.equal(hash(restored), hash(raw))
  restore(b, restored)
  assert.equal(check(b), before)
  assert.equal(fingerprint(b), original)
  console.log(
    'PASS pg_dump, encrypted memory, corruption rejected, pg_restore, counts and isolation',
  )
} catch {
  console.error('Restore drill failed. No raw database errors printed.')
  process.exitCode = 1
} finally {
  for (const db of created) {
    assert.ok([a, b].includes(db))
    docker(['dropdb', '-U', 'supabase_admin', db])
  }
  console.log('Temporary databases removed:', created.length)
}

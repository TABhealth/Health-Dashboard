import { spawnSync } from 'node:child_process'
import { createCipheriv, createDecipheriv, randomBytes, createHash, scryptSync } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync, renameSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { stdin, stdout } from 'node:process'
const [mode, source, id] = process.argv.slice(2)
const local = source === 'local'
let storageKey = process.env.HEALTH_OS_STORAGE_SECRET
delete process.env.HEALTH_OS_STORAGE_SECRET
const root = join(process.env.LOCALAPPDATA, 'HealthOS', 'Backup', local ? 'local' : 'v2')
const keyFile = join(root, 'master.dpapi')
let stage = 'Parameter'
function check(value) {
  if (!value) throw Error()
}
function run(bin, args, input) {
  const r = spawnSync(bin, args, {
    input,
    windowsHide: true,
    maxBuffer: 768 * 1024 ** 2,
    timeout: 1100000,
  })

  if (r.status !== 0) {
    const reason = r.stderr
      ?.toString()
      .match(
        /certificate verify failed|password authentication failed|no route to host|permission denied for (?:table|schema) [a-z_]+|connection timed out|could not translate host name|SSL error|Tenant or user not found|role "[a-z_]+" does not exist|schema "[a-z_]+" does not exist|extension "[a-z_]+" is not available/i,
      )
    if (reason) console.error(reason[0])
  }
  check(r.status === 0)
  return r.stdout
}
const docker = (...args) =>
  run('docker', ['--context', 'desktop-linux', ...args])
    .toString()
    .trim()
function dp(buffer, action) {
  check(buffer.length > 0)
  const cmd =
    'Add-Type -AssemblyName System.Security; $b=[Convert]::FromBase64String([Console]::ReadLine()); [Convert]::ToBase64String([Security.Cryptography.ProtectedData]::' +
    action +
    '($b,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser))'
  return Buffer.from(
    run(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', cmd],
      buffer.toString('base64') + '\n',
    )
      .toString()
      .trim(),
    'base64',
  )
}
function seal(key, b, name) {
  const nonce = randomBytes(12),
    c = createCipheriv('aes-256-gcm', key, nonce)
  c.setAAD(Buffer.from(name))
  const data = Buffer.concat([c.update(b), c.final()])
  return Buffer.concat([nonce, c.getAuthTag(), data])
}
function open(key, b, name) {
  const c = createDecipheriv('aes-256-gcm', key, b.subarray(0, 12))
  c.setAAD(Buffer.from(name))
  c.setAuthTag(b.subarray(12, 28))
  return Buffer.concat([c.update(b.subarray(28)), c.final()])
}
const hash = (b) => createHash('sha256').update(b).digest('hex')
const write = (file, b) => writeFileSync(file, b, { flag: 'wx' })
function portableKey(pass, salt) {
  return scryptSync(pass, salt, 32, { N: 131072, maxmem: 256 * 1024 ** 2 })
}
function keyTest() {
  const raw = randomBytes(32),
    salt = randomBytes(16),
    pass = randomBytes(40)
  const file = Buffer.concat([
    salt,
    seal(portableKey(pass, salt), dp(dp(raw, 'Protect'), 'Unprotect'), source),
  ])
  const unlock = (p) => open(portableKey(p, file.subarray(0, 16)), file.subarray(16), source)
  check(dp(dp(unlock(pass), 'Protect'), 'Unprotect').equals(raw))
  let failed = false
  try {
    unlock(randomBytes(40))
  } catch {
    failed = true
  }
  check(failed)
  console.log('DPAPI, Schlüsseltransport und Passwortablehnung OK')
}
async function password() {
  check(stdin.isTTY && stdout.isTTY)
  stdout.write('Separates Sicherungspasswort (mind. 20 Zeichen): ')
  stdin.setRawMode(true)
  let p = ''
  try {
    for await (const chunk of stdin.iterator({ destroyOnReturn: false })) {
      for (const c of chunk.toString()) {
        if (c === '\r' || c === '\n') {
          check(p.length >= 20)
          return p
        }
        if (c === '\u0003') throw Error()
        if (c === '\u007f' || c === '\b') p = p.slice(0, -1)
        else if (c >= ' ') p += c
      }
    }
  } finally {
    stdin.setRawMode(false)
    stdin.pause()
    stdout.write('\n')
  }
  throw Error()
}
const inventory =
  "select coalesce(json_agg(json_build_array(o.bucket_id,o.name,o.version,o.metadata->>'size',o.updated_at,o.owner_id) order by o.id),'[]') from storage.objects o join storage.buckets b on b.id=o.bucket_id where not b.public or b.public is null"
const roles =
  "select string_agg(quote_ident(rolname),',' order by rolname) from pg_roles where rolname not like 'pg\\_%' escape '\\' and rolname<>'supabase_admin'"
const schemas = [
  'public',
  'imports_private',
  'hae_private',
  'auth',
  'storage',
  'supabase_migrations',
]
const db = 'supabase_db_v2-app'
const ref = 'xdldkdhzybggvtvkvedt'
async function cliBackup() {
  check(readFileSync('supabase/.temp/project-ref', 'utf8').trim() === ref)
  check(process.env.NODE_TLS_REJECT_UNAUTHORIZED !== '0')
  const cli = (...args) =>
    run(process.execPath, [
      'node_modules/supabase/dist/supabase.js',
      ...args,
      '--remote=' + ref,
    ]).toString()
  const pool = 'aws-1-eu-central-1.pooler.supabase.com'
  check(new URL(readFileSync('supabase/.temp/pooler-url', 'utf8').trim()).hostname === pool)
  const image = docker('inspect', '--format', '{{.Image}}', db)
  const caResponse = await fetch(
    'https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt',
    { redirect: 'error' },
  )
  check(caResponse.ok)
  const ca = Buffer.from(await caResponse.arrayBuffer())
  const { X509Certificate } = await import('node:crypto')
  check(
    new X509Certificate(ca).fingerprint256 ===
      '80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA',
  )
  const script = cli('db', 'dump', '--dry-run')
  check(
    script.includes('PGHOST="db.' + ref + '.supabase.co"') &&
      script.includes('PGUSER="cli_login_postgres"'),
  )
  const password = script.match(/PGPASSWORD="([^"\r\n]+)"/)?.[1]
  check(password)
  return (cmd, args) =>
    run(
      'docker',
      [
        '--context',
        'desktop-linux',
        'run',
        '--rm',
        '--pull',
        'never',
        '--no-healthcheck',
        '-i',
        '--entrypoint',
        'sh',
        image,
        '-c',
        'IFS= read -r PGPASSWORD && cat >/tmp/root.crt && export PGPASSWORD PGSSLMODE=verify-full PGSSLROOTCERT=/tmp/root.crt PGOPTIONS="-c default_transaction_read_only=on" && exec "$@"',
        'backup',
        cmd,
        '-w',
        '-h',
        pool,
        '-p',
        '5432',
        '-U',
        'cli_login_postgres.' + ref,
        ...(cmd === 'pg_dump' ? ['--role=postgres'] : ['-q', '-c', 'SET ROLE postgres']),
        ...args,
        'postgres',
      ],
      Buffer.concat([Buffer.from(password + '\n'), ca]),
    )
}
function safe(parts) {
  check(parts.every((p) => p && p !== '.' && p !== '..' && !/[\\/\x00-\x1f]/.test(p)))
  return parts.join('/')
}
async function create(master) {
  stage = 'Quellprüfung'
  const dbArgs = local
    ? ['-U', 'supabase_admin']
    : ['-w', '-h', 'db.' + ref + '.supabase.co', '-p', '5432', '-U', 'postgres']
  if (local) check(docker('inspect', '--format', '{{.State.Running}}', db) === 'true')
  else if (mode === 'create-cli') {
    check(process.env.HEALTH_OS_BACKUP_TARGET === ref)
  } else {
    check(
      process.env.HEALTH_OS_BACKUP_TARGET === ref &&
        process.env.PGSSLROOTCERT &&
        process.env.PGPASSFILE &&
        storageKey?.startsWith('sb_secret_') &&
        process.env.NODE_TLS_REJECT_UNAUTHORIZED !== '0',
    )
    for (const name of Object.keys(process.env))
      if (name.startsWith('PG') && !['PGSSLROOTCERT', 'PGPASSFILE'].includes(name))
        delete process.env[name]
    process.env.PGSSLMODE = 'verify-full'
  }
  const call =
    mode === 'create-cli'
      ? await cliBackup()
      : (cmd, args) =>
          local
            ? run('docker', [
                '--context',
                'desktop-linux',
                'exec',
                db,
                cmd,
                ...args,
                ...dbArgs,
                'postgres',
              ])
            : run(cmd, [...args, ...dbArgs, 'postgres'])
  const query = (q) => call('psql', ['-XAt', '-v', 'ON_ERROR_STOP=1', '-c', q]).toString().trim()
  const stamp = new Date().toISOString().replaceAll(':', '-'),
    dir = join(root, stamp + '.partial')
  mkdirSync(dir)
  const key = randomBytes(32)
  const list = query(inventory),
    names = query(roles)
  const entries = []
  function save(b) {
    const n = String(entries.length)
    write(join(dir, n), seal(key, b, n))
    entries.push(hash(b))
  }
  stage = 'Datenbank'
  save(
    call('pg_dump', [
      '-Fc',
      '--no-publications',
      '--no-subscriptions',
      ...schemas.flatMap((n) => ['-n', n]),
    ]),
  )
  stage = 'Private Dateien'
  if (mode === 'create-cli' && JSON.parse(list).length) {
    const result = JSON.parse(
      run(process.execPath, [
        'node_modules/supabase/dist/supabase.js',
        'projects',
        'api-keys',
        '--remote=' + ref,
        '--output-format',
        'json',
      ]),
    )
    storageKey = result.keys.find((k) => k.type === 'legacy' && k.name === 'service_role')?.api_key
    check(storageKey?.startsWith('eyJ'))
    const claims = JSON.parse(Buffer.from(storageKey.split('.')[1], 'base64url'))
    check(claims.ref === ref && claims.role === 'service_role')
  }
  for (const [bucket, name, version, size] of JSON.parse(list)) {
    const path = safe([bucket, ...name.split('/')])
    let b
    if (local)
      b = run('docker', [
        '--context',
        'desktop-linux',
        'exec',
        'supabase_storage_v2-app',
        'cat',
        '/mnt/stub/stub/' + path + '/' + safe([version]),
      ])
    else {
      const secret = storageKey
      const r = await fetch(
        'https://' +
          ref +
          '.supabase.co/storage/v1/object/authenticated/' +
          path.split('/').map(encodeURIComponent).join('/'),
        {
          headers:
            mode === 'create-cli'
              ? { apikey: secret, Authorization: 'Bearer ' + secret }
              : { apikey: secret },
          redirect: 'error',
          signal: AbortSignal.timeout(60000),
        },
      )
      check(r.status === 200)
      b = Buffer.from(await r.arrayBuffer())
    }
    check(size != null && b.length === Number(size))
    save(b)
  }
  check(query(inventory) === list)
  write(
    join(dir, 'manifest'),
    seal(
      master,
      Buffer.from(JSON.stringify({ entries, key: key.toString('base64'), names, list })),
      source + stamp,
    ),
  )
  verify(master, stamp, dir)
  renameSync(dir, join(root, stamp))
  console.log('OK', stamp, entries.length - 1, 'Dateien')
}
function verify(master, stamp, dir = join(root, stamp)) {
  stage = 'Integrität'
  check(valid.test(stamp))
  const manifest = readFileSync(join(dir, 'manifest'))
  const m = JSON.parse(open(master, manifest, source + stamp))
  const read = (i) => {
    const bytes = open(Buffer.from(m.key, 'base64'), readFileSync(join(dir, String(i))), String(i))
    check(hash(bytes) === m.entries[i])
    return bytes
  }
  check(m.entries.length === JSON.parse(m.list).length + 1)
  m.entries.forEach((_, i) => read(i))
  return { ...m, read }
}
const valid = /^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d\.\d{3}Z$/
function drill(m) {
  stage = 'Isolierte Umgebung'
  const image = docker('inspect', '--format', '{{.Image}}', db)
  const container = docker(
    'run',
    '--rm',
    '--pull',
    'never',
    '--network',
    'none',
    '--no-healthcheck',
    '--tmpfs',
    '/recover:rw,uid=100,gid=101,mode=0700',
    '--user',
    'postgres',
    '-d',
    '--entrypoint',
    'sleep',
    image,
    '1200',
  )
  check(/^[0-9a-f]{64}$/.test(container))
  const exec = (args, input) =>
    run('docker', ['--context', 'desktop-linux', 'exec', '-i', container, ...args], input)
  const conn = ['-h', '/recover', '-U', 'supabase_admin', '-d', 'postgres']
  const sql = (q) =>
    exec(['psql', ...conn, '-XAt', '-v', 'ON_ERROR_STOP=1'], q)
      .toString()
      .trim()
  try {
    stage = 'initdb'
    exec(['initdb', '-U', 'supabase_admin', '-D', '/recover/db', '-A', 'trust', '--locale=C.UTF-8'])
    stage = 'pg_ctl'
    exec([
      'pg_ctl',
      '-D',
      '/recover/db',
      '-l',
      '/recover/log',
      '-o',
      "-k /recover -c listen_addresses='' ",
      '-w',
      'start',
    ])
    stage = 'Rollen'
    check(/^[a-z0-9_,]+$/.test(m.names))
    sql(
      m.names
        .split(',')
        .map((r) => 'create role ' + r + ' nologin;')
        .join('') +
        'create schema extensions;create extension pgcrypto schema extensions;create extension "uuid-ossp" schema extensions;',
    )
    exec(['sh', '-c', 'cat > /recover/archive'], m.read(0))
    if (/ SCHEMA - public /m.test(exec(['pg_restore', '-l', '/recover/archive']).toString()))
      sql('drop schema public')
    stage = 'pg_restore'
    exec(['pg_restore', ...conn, '--single-transaction', '--exit-on-error', '/recover/archive'])
    stage = 'Inventar'
    check(sql(inventory) === m.list)
    check(
      sql(
        "select relrowsecurity and not has_table_privilege('anon',oid,'SELECT') from pg_class where oid='public.profiles'::regclass",
      ) === 't',
    )
    stage = 'Dateiwiederherstellung'
    for (const [i, [bucket, name]] of JSON.parse(m.list).entries()) {
      const path = '/recover/storage/' + safe([bucket, ...name.split('/')])
      exec(['sh', '-c', 'mkdir -p "$(dirname "$1")" && cat > "$1"', 'restore', path], m.read(i + 1))
      check(hash(exec(['cat', path])) === m.entries[i + 1])
    }
    console.log(
      'Restore OK',
      sql('select count(*) from auth.users'),
      'Konten',
      m.entries.length - 1,
      'Dateien',
    )
  } finally {
    docker('stop', '-t', '1', container)
  }
}
try {
  check(local || source === 'v2')
  mkdirSync(root, { recursive: true })
  stage = 'Windows-Schlüssel'
  if (mode === 'key-test') keyTest()
  else if (mode === 'init') write(keyFile, dp(randomBytes(32), 'Protect'))
  else if (mode === 'recover' || mode === 'export' || mode === 'check-key') {
    check(/^[a-z]:[\\/]/i.test(id))
    const exporting = mode === 'export'
    const file = exporting ? randomBytes(16) : readFileSync(id)
    const salt = file.subarray(0, 16),
      pass = await password()
    if (exporting) check(pass === (await password()))
    const k = portableKey(pass, salt)
    if (exporting)
      write(id, Buffer.concat([salt, seal(k, dp(readFileSync(keyFile), 'Unprotect'), source)]))
    else {
      const k0 = open(k, file.subarray(16), source)
      check(k0.length === 32)
      if (mode === 'recover') write(keyFile, dp(k0, 'Protect'))
      else check(k0.equals(dp(readFileSync(keyFile), 'Unprotect')))
    }
    console.log('Schlüsselprüfung OK')
  } else {
    const master = dp(readFileSync(keyFile), 'Unprotect')
    check(master.length === 32)
    if (mode === 'create' || (mode === 'create-cli' && !local)) await create(master)
    else if (mode === 'retention') {
      const keep = new Set()
      for (const stamp of readdirSync(root)
        .filter((s) => valid.test(s))
        .sort()
        .reverse()) {
        verify(master, stamp)
        const age = (Date.now() - Date.parse(stamp.slice(0, 10))) / 86400000
        const group =
          age < 14
            ? stamp.slice(0, 10)
            : age < 56
              ? 'W' + Math.floor(age / 7)
              : age < 366
                ? stamp.slice(0, 7)
                : null
        console.log(stamp, group && !keep.has(group) ? 'behalten' : 'Aussonderung prüfen')
        keep.add(group)
      }
    } else {
      check(['verify', 'drill'].includes(mode))
      const m = verify(master, id)
      const sample = seal(master, randomBytes(32), 'test')
      sample[29] ^= 1
      let rejected = false
      try {
        open(master, sample, 'test')
      } catch {
        rejected = true
      }
      check(rejected)
      if (mode === 'drill') drill(m)
      else console.log('Integrität OK')
    }
  }
} catch {
  console.error('Abbruch:', stage)
  process.exitCode = 1
}

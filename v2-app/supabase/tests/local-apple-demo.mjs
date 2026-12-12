import assert from 'node:assert/strict'
import { randomUUID, randomBytes, createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  unlinkSync,
  openSync,
  closeSync,
} from 'node:fs'
import { request } from 'node:https'
import { Temporal } from '@js-temporal/polyfill'
import { createClient } from '@supabase/supabase-js'
import {
  localStatus,
  base,
  localCertificate,
  importServer,
} from '../../server/health-auto-export.mjs'
import { generateImportToken, tokenHash } from '../../src/features/health-export/handler.ts'
const path = '.tmp/apple-health-demo.json',
  mode = process.argv[2] ?? 'info',
  zone = 'Europe/Berlin'
assert.ok(
  ['create', 'resume', 'info', 'password', 'remove'].includes(mode),
  'create | resume | info | password | remove --confirm-delete',
)
const config = localStatus(),
  admin = createClient(base, config.SERVICE_ROLE_KEY, { auth: { persistSession: false } })
mkdirSync('.tmp', { recursive: true })
if (mode !== 'info') {
  const lockPath = '.tmp/apple-health-demo.lock'
  const lock = openSync(lockPath, 'wx', 0o600)
  process.on('exit', () => {
    closeSync(lock)
    unlinkSync(lockPath)
  })
}
const save = (m) => writeFileSync(path, JSON.stringify(m, null, 2))
function load() {
  const m = JSON.parse(readFileSync(path, 'utf8'))
  assert.equal(m.api, base)
  assert.equal(m.tag, 'health-os-apple-demo-v1')
  assert.match(m.email, /^synthetic-apple-demo-[a-f0-9-]+@example\.test$/)
  return m
}
async function owner(m) {
  const { data, error } = await admin.auth.admin.getUserById(m.id)
  assert.ok(!error)
  assert.equal(data.user.email, m.email)
  assert.equal(data.user.user_metadata.demo_tag, m.tag)
}
if (mode === 'info') {
  const m = load()
  await owner(m)
  console.log(
    'Lokaler Demo-Account: ' +
      m.email +
      ' | ' +
      m.start +
      ' bis ' +
      m.end +
      ' | importierte Tage ' +
      m.completed +
      '/90',
  )
} else if (mode === 'remove') {
  assert.ok(
    process.argv.includes('--confirm-delete'),
    'Separate Freigabe und --confirm-delete erforderlich',
  )
  const m = load()
  await owner(m)
  assert.ok(!(await admin.auth.admin.deleteUser(m.id)).error)
  unlinkSync(path)
  console.log('Ausschließlich der manifestgebundene lokale Demo-Account wurde entfernt.')
} else if (mode === 'password') {
  const m = load()
  await owner(m)
  assert.ok(process.stdin.isTTY, 'Bitte direkt in einem interaktiven Terminal starten.')
  process.stderr.write('Neues Demo-Passwort (mindestens 12 Zeichen, Eingabe verborgen): ')
  const password = await new Promise((resolve, reject) => {
    let value = ''
    process.stdin.setRawMode(true)
    process.stdin.resume()
    const finish = () => {
      process.stdin.setRawMode(false)
      process.stdin.pause()
      process.stdin.off('data', onData)
      process.stderr.write('\n')
    }
    const onData = (chunk) => {
      for (const char of chunk.toString('utf8')) {
        if (char === '\u0003') {
          finish()
          reject(Error('Abgebrochen'))
          return
        }
        if (char === '\r' || char === '\n') {
          finish()
          resolve(value)
          return
        }
        if (char === '\u007f' || char === '\b') value = value.slice(0, -1)
        else if (char >= ' ') value += char
      }
    }
    process.stdin.on('data', onData)
  })
  assert.ok(password.length >= 12, 'Mindestens 12 Zeichen erforderlich')
  assert.ok(!(await admin.auth.admin.updateUserById(m.id, { password })).error)
  console.log('Passwort gesetzt. Anmeldung unter http://127.0.0.1:5173 mit ' + m.email)
} else {
  let manifest
  if (mode === 'create') {
    assert.ok(!existsSync(path), 'Demo existiert bereits. info oder resume verwenden.')
    const email = 'synthetic-apple-demo-' + randomUUID() + '@example.test'
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: randomBytes(32).toString('hex'),
      email_confirm: true,
      user_metadata: { demo_tag: 'health-os-apple-demo-v1' },
    })
    assert.ok(!error)
    const end = Temporal.Now.plainDateISO(zone).toString()
    manifest = {
      api: base,
      tag: 'health-os-apple-demo-v1',
      id: data.user.id,
      email,
      end,
      start: Temporal.PlainDate.from(end).subtract({ days: 89 }).toString(),
      completed: 0,
    }
    save(manifest)
  } else manifest = load()
  await owner(manifest)
  const password = randomBytes(32).toString('hex')
  assert.ok(!(await admin.auth.admin.updateUserById(manifest.id, { password })).error)
  const user = createClient(base, config.ANON_KEY, { auth: { persistSession: false } })
  assert.ok(!(await user.auth.signInWithPassword({ email: manifest.email, password })).error)
  const token = generateImportToken(),
    source = 'Synthetische Demo-Watch'
  const grant = await user.rpc('hae_issue', {
    p_scopes: ['activity', 'steps', 'workouts', 'fitness', 'body', 'vitals', 'sleep'],
    p_digest: await tokenHash(token),
    p_source: source,
    p_zone: zone,
    p_kind: 'sample',
    p_version: 2,
  })
  assert.ok(!grant.error)
  const tls = localCertificate(),
    server = importServer(config, tls)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const send = (body) =>
    new Promise((resolve, reject) => {
      const req = request(
        {
          hostname: '127.0.0.1',
          port: server.address().port,
          path: '/import',
          method: 'POST',
          ca: tls.cert,
          headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
        },
        (res) => {
          res.resume()
          resolve(res.statusCode)
        },
      )
      req.on('error', reject)
      req.end(JSON.stringify(body))
    })
  const stamp = (day, hour, minute = 0) => {
    const local = Temporal.PlainDate.from(day).toZonedDateTime({
      timeZone: zone,
      plainTime: new Temporal.PlainTime(hour, minute),
    })
    return (
      day +
      ' ' +
      String(hour).padStart(2, '0') +
      ':' +
      String(minute).padStart(2, '0') +
      ':00 ' +
      local.offset.replace(':', '')
    )
  }
  const interval = (start, end, value) => ({
    date: start,
    end,
    qty: (Date.parse(iso(end)) - Date.parse(iso(start))) / 3600000,
    value,
    source,
  })
  function iso(s) {
    return s.slice(0, 10) + 'T' + s.slice(11, 19) + s.slice(20, 23) + ':' + s.slice(23)
  }
  try {
    for (let i = manifest.completed; i < 90; i++) {
      const day = Temporal.PlainDate.from(manifest.start).add({ days: i }).toString(),
        previous = Temporal.PlainDate.from(day).subtract({ days: 1 }).toString()
      const workoutDay = i % 7 === 1 || i % 7 === 3 || i % 7 === 5,
        hard = i % 7 === 5,
        noise = Math.sin(i * 1.73)
      const metrics = [],
        add = (name, units, qty, hour = 8) =>
          metrics.push({
            name,
            units,
            data: [{ date: stamp(day, hour), qty: Number(qty.toFixed(2)), source }],
          })
      if (i % 17 !== 6) {
        const resting = 61 - i * 0.035 + 3 * noise + (hard ? 2 : 0)
        metrics.push({
          name: 'heart_rate',
          units: 'count/min',
          data: [
            { date: stamp(day, 8), source, Min: resting - 4, Avg: resting + 12, Max: resting + 28 },
          ],
        })
        add('resting_heart_rate', 'count/min', resting)
        add('heart_rate_variability', 'ms', 45 + i * 0.08 + 7 * Math.sin(i * 0.71) - (hard ? 4 : 0))
        add('respiratory_rate', 'count/min', 14.2 + 0.65 * Math.sin(i * 0.83))
        add('oxygen_saturation', '%', 97.5 + 0.7 * Math.sin(i * 0.62))
      }
      if (i % 19 !== 4) {
        add(
          'step_count',
          'count',
          Math.round(5800 + 1800 * Math.sin(i * 0.5) + (workoutDay ? 4000 : 0)),
          20,
        )
        add(
          'walking_running_distance',
          'km',
          4.2 + 1.1 * Math.sin(i * 0.5) + (workoutDay ? 3 : 0),
          20,
        )
        add('active_energy', 'kcal', 350 + 70 * noise + (workoutDay ? 230 : 0), 20)
        add('apple_exercise_time', 'min', workoutDay ? 40 + (i % 20) : 12 + (i % 9), 20)
        add('apple_stand_hour', 'count', 10 + (i % 5), 20)
      }
      if (i % 6 === 0) add('vo2_max', 'mL/min·kg', 39.5 + i * 0.045 + 0.4 * Math.sin(i * 0.3))
      if (i % 13 !== 5) {
        const wake = 6 * 60 + 45 + Math.round(25 * Math.sin(i * 0.42)),
          start = stamp(previous, i % 3 === 0 ? 22 : 23, i % 3 === 0 ? 40 : 10 + (i % 35))
        const endHour = Math.floor(wake / 60),
          endMin = wake % 60
        // Complete, adjacent stage intervals with independent in-bed observations.
        const beginning = Temporal.Instant.from(iso(start)),
          end = Temporal.Instant.from(iso(stamp(day, endHour, endMin)))
        const span = Number(end.epochMilliseconds - beginning.epochMilliseconds) / 60000
        const fmt = (instant) => {
          const z = instant.toZonedDateTimeISO(zone)
          return (
            z.toPlainDate().toString() +
            ' ' +
            String(z.hour).padStart(2, '0') +
            ':' +
            String(z.minute).padStart(2, '0') +
            ':00 ' +
            z.offset.replace(':', '')
          )
        }
        const data = [
          interval(
            fmt(beginning.subtract({ minutes: 15 })),
            fmt(end.add({ minutes: 10 })),
            'In Bed',
          ),
        ]
        let pos = 0
        const phases = ['Core', 'Deep', 'Core', 'REM', 'Awake', 'Core', 'Deep', 'REM']
        const weights = [0.16, 0.19, 0.15, 0.13, 0.025, 0.17, 0.08, 0.095]
        for (let j = 0; j < weights.length; j++) {
          const next = j === weights.length - 1 ? span : Math.round(pos + span * weights[j])
          data.push(
            interval(
              fmt(beginning.add({ minutes: pos })),
              fmt(beginning.add({ minutes: next })),
              phases[j],
            ),
          )
          pos = next
        }
        metrics.push({ name: 'sleep_analysis', units: 'hr', data })
      }
      // Also makes existing body and dashboard analyses usable.
      if (i % 5 !== 2) add('weight', 'kg', 77 + i * 0.018 + 0.35 * noise)
      const workouts = []
      if (workoutDay && i % 23 !== 3) {
        const sport = hard ? 'Cycling' : i % 7 === 1 ? 'Running' : 'Walking',
          duration = hard ? 3600 : 2400 + (i % 6) * 120,
          distance = hard ? 22 + i * 0.035 : sport === 'Running' ? 5 + i * 0.012 : 4
        const hash = createHash('sha256')
          .update(manifest.id + day)
          .digest('hex')
        const id =
          hash.slice(0, 8) +
          '-' +
          hash.slice(8, 12) +
          '-4' +
          hash.slice(13, 16) +
          '-8' +
          hash.slice(17, 20) +
          '-' +
          hash.slice(20, 32)
        const series = []
        for (let minute = 0; minute < duration / 60; minute++) {
          const bpm = hard
            ? 128 + 18 * Math.sin(minute * 0.21)
            : sport === 'Running'
              ? 140 + 15 * Math.sin(minute * 0.2)
              : 100 + 8 * Math.sin(minute * 0.2)
          series.push({
            date: stamp(day, 17, minute),
            units: 'count/min',
            Min: bpm - 3,
            Avg: bpm,
            Max: bpm + 3,
            source,
          })
        }
        workouts.push({
          id,
          name: sport,
          start: stamp(day, 17),
          end: stamp(day, 17 + Math.floor(duration / 3600), Math.round(duration / 60) % 60),
          duration,
          source: { name: source },
          distance: { qty: distance, units: 'km' },
          activeEnergyBurned: { qty: (duration / 60) * (hard ? 8 : 6), units: 'kcal' },
          elevationUp: { qty: hard ? 120 : 35, units: 'm' },
          avgSpeed: { qty: (distance * 1000) / duration, units: 'm/s' },
          heartRateData: series,
        })
      }
      const body = { data: { metrics, workouts } }
      assert.equal(await send(body), 204, 'Import day ' + i)
      if (i === 0) assert.equal(await send(body), 204, 'Repeated export')
      manifest.completed = i + 1
      save(manifest)
    }
    const goals = await user.from('apple_health_goals').select('revision').maybeSingle()
    assert.ok(
      !(
        await user.rpc('save_apple_goals', {
          p_revision: goals.data?.revision ?? 0,
          p_sleep: 450,
          p_steps: 8500,
          p_minutes: 180,
        })
      ).error,
    )
    const report = await user.rpc('apple_health_report', {
      p_from: manifest.start,
      p_to: manifest.end,
    })
    assert.ok(!report.error)
    assert.ok(report.data.daily.length > 500)
    assert.ok(report.data.workouts.length > 20)
    console.log(
      '90 Tage über lokalen HTTPS-Endpunkt gespeichert. ' +
        report.data.daily.length +
        ' Tageswerte, ' +
        report.data.workouts.length +
        ' Trainingseinheiten. Anmeldung: ' +
        manifest.email +
        '. Passwort mit dem Modus password setzen.',
    )
  } finally {
    await user.rpc('hae_revoke', { p_id: grant.data })
    await new Promise((resolve) => server.close(resolve))
  }
}

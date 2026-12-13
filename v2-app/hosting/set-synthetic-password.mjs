import '../server/block-cloud-tests.mjs'
// Interactive administrative password setup for the existing synthetic A account.
// No password argument, environment variable, file, or credential output.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const ref = 'xdldkdhzybggvtvkvedt'
async function hiddenPassword(prompt) {
  if (!process.stdin.isTTY || !process.stdout.isTTY)
    throw new Error('Bitte ausschließlich in einem interaktiven Terminal starten.')
  process.stdout.write(prompt)
  process.stdin.setRawMode(true)
  process.stdin.resume()
  return new Promise((resolve, reject) => {
    let value = ''
    const cleanup = () => {
      process.stdin.off('data', onData)
      process.stdin.setRawMode(false)
      process.stdin.pause()
      process.stdout.write('\n')
    }
    const onData = (chunk) => {
      for (const char of chunk.toString('utf8')) {
        if (char === '\u0003') {
          cleanup()
          reject(new Error('Abgebrochen.'))
          return
        }
        if (char === '\r' || char === '\n') {
          cleanup()
          resolve(value)
          return
        }
        if (char === '\u007f' || char === '\b') value = value.slice(0, -1)
        else if (char >= ' ' && char !== '\u001b') value += char
      }
    }
    process.stdin.on('data', onData)
  })
}
try {
  assert.equal(readFileSync('supabase/.temp/project-ref', 'utf8').trim(), ref)
  const raw = JSON.parse(
    execFileSync(
      process.execPath,
      [
        'node_modules/supabase/dist/supabase.js',
        'projects',
        'api-keys',
        `--remote=${ref}`,
        '--output-format',
        'json',
      ],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    ),
  )
  let key
  function find(value) {
    if (!value || typeof value !== 'object') return
    if (value.name === 'service_role' && value.type === 'legacy') key = value.api_key
    Object.values(value)
      .filter((v) => v && typeof v === 'object')
      .forEach(find)
  }
  find(raw)
  assert.ok(key?.startsWith('eyJ'))
  const admin = createClient(`https://${ref}.supabase.co`, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const users = await admin.auth.admin.listUsers({ page: 1, perPage: 100 })
  assert.ok(!users.error)
  const matches = users.data.users.filter((u) =>
    /^synthetic-cloud-a-[a-f0-9-]+@example\.test$/.test(u.email || ''),
  )
  assert.equal(matches.length, 1, 'Kein eindeutig synthetisches A-Konto gefunden.')
  console.log('Ziel: ausschließlich V2-Testprojekt; Konto ' + matches[0].email)
  const password = await hiddenPassword(
    'Neues, ausschließlich synthetisches Testpasswort (unsichtbar): ',
  )
  assert.ok(password.length >= 16, 'Mindestens 16 Zeichen verwenden.')
  const confirmation = await hiddenPassword('Testpasswort wiederholen (unsichtbar): ')
  assert.ok(password === confirmation, 'Eingaben stimmen nicht überein.')
  const result = await admin.auth.admin.updateUserById(matches[0].id, { password })
  assert.ok(!result.error, 'Passwortänderung fehlgeschlagen.')
  console.log('Testpasswort gesetzt. Anmeldung auf https://health-os-v2.vercel.app möglich.')
} catch {
  console.error(
    'Nicht abgeschlossen. V2-Verknüpfung, CLI-Anmeldung, synthetisches Konto und Eingaben prüfen. Keine Zugangsdaten protokolliert.',
  )
  process.exitCode = 1
}

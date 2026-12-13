import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

// Fixed command only. Do not forward npm arguments or accept a remote target.
if (process.argv.length !== 2)
  throw Error('Nur lokale Datenbanktests ohne Zusatzargumente erlaubt.')
const cli = 'node_modules/supabase/dist/supabase.js'
const status = JSON.parse(
  execFileSync(process.execPath, [cli, 'status', '-o', 'json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }),
)
assert.equal(status.API_URL, 'http://127.0.0.1:54321')
assert.equal(new URL(status.DB_URL).host, '127.0.0.1:54322')
execFileSync(
  process.execPath,
  [cli, 'test', 'db', 'supabase/tests/database', '--local', '--network-id', 'health-os-v2-local'],
  { stdio: 'inherit' },
)

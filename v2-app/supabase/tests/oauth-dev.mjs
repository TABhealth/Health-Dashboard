// Explicit local-only development process. No real provider endpoints or accounts.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { startOAuthMock } from './oauth-mock.mjs'
const cli = 'node_modules/supabase/dist/supabase.js'
const status = JSON.parse(
  execFileSync(process.execPath, [cli, 'status', '-o', 'json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }),
)
assert.equal(status.API_URL, 'http://127.0.0.1:54321')
mkdirSync('.tmp', { recursive: true })
const file = '.tmp/oauth-secrets.json'
const secrets = existsSync(file)
  ? JSON.parse(readFileSync(file, 'utf8'))
  : {
      mockSecret: randomBytes(32).toString('hex'),
      keys: { local1: randomBytes(32).toString('hex') },
      activeKey: 'local1',
    }
secrets.mockUserId ??= String(Date.now())
writeFileSync(file, JSON.stringify(secrets), { mode: 0o600 })
writeFileSync(
  '.tmp/oauth.env',
  `OAUTH_APP_ORIGIN=http://127.0.0.1:5173\nOAUTH_MOCK_SECRET=${secrets.mockSecret}\nOAUTH_ACTIVE_KEY=${secrets.activeKey}\nOAUTH_KEYS=${JSON.stringify(secrets.keys)}\n`,
  { mode: 0o600 },
)
const mock = await startOAuthMock(secrets.mockSecret)
mock.control.userid = secrets.mockUserId
// Fixed synthetic identity per process. Existing connected demo users should use a fresh test account.
const child = spawn(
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
console.log(
  'Local mock: http://127.0.0.1:54328; Edge starting. Open local React settings. Ctrl+C stops both. No secrets printed.',
)
let stopping = false
async function stop() {
  if (stopping) return
  stopping = true
  child.kill()
  await mock.close()
}
process.on('SIGINT', () => void stop())
process.on('SIGTERM', () => void stop())
child.once('exit', () => void stop())

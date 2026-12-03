import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
const cli = 'node_modules/supabase/dist/supabase.js'
const status = JSON.parse(
  execFileSync(process.execPath, [cli, 'status', '-o', 'json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }),
)
assert.equal(status.API_URL, 'http://127.0.0.1:54321')
const generated = execFileSync(
  process.execPath,
  [cli, 'gen', 'types', '--local', '--schema', 'public', '--lang', 'typescript'],
  { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
)
assert.ok(generated.includes('export type Database'))
writeFileSync('src/lib/database.types.ts', generated)
execFileSync(
  process.execPath,
  ['node_modules/prettier/bin/prettier.cjs', '--write', 'src/lib/database.types.ts'],
  { stdio: 'inherit' },
)
console.log('Types generated from the confirmed local public schema only.')

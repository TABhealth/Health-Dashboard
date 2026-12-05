// Check the built HTML against the configured script CSP, including bootstrap scripts.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, existsSync } from 'node:fs'
const config = JSON.parse(readFileSync('vercel.json', 'utf8'))
const policy = config.headers
  .flatMap((rule) => rule.headers)
  .find((h) => h.key.toLowerCase() === 'content-security-policy').value
const scriptPolicy = policy.split(';').find((part) => part.trim().startsWith('script-src '))
assert.ok(scriptPolicy?.includes("'self'"))
assert.equal(
  policy
    .split(';')
    .find((part) => part.trim().startsWith('form-action '))
    ?.trim(),
  "form-action 'self'",
  'External OAuth form submission must remain disabled while Withings is deferred',
)
assert.ok(
  policy
    .split(';')
    .find((part) => part.trim().startsWith('img-src '))
    ?.includes('blob:'),
)
assert.ok(!policy.includes('fbloupbbyyfecgxognrt'), 'V1 must not be a permitted destination')
const html = readFileSync('dist/index.html', 'utf8')
for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
  const src = match[1].match(/\bsrc="([^"]+)"/)
  if (src) {
    assert.ok(src[1].startsWith('/') && !src[1].startsWith('//'), 'Unexpected external script')
    assert.ok(existsSync('dist' + src[1]), 'Missing script asset: ' + src[1])
  } else if (match[2].trim()) {
    const hash = createHash('sha256').update(match[2]).digest('base64')
    assert.ok(scriptPolicy.includes(`'sha256-${hash}'`), 'Built inline script is blocked by CSP')
  }
}
console.log('Built HTML script sources are compatible with the configured CSP.')

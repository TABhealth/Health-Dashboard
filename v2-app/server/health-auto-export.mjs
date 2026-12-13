import { createServer } from 'node:https'
import { execFileSync } from 'node:child_process'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
import { importRuntime } from '../supabase/functions/_shared/health-export/runtime.ts'
export const base = 'http://127.0.0.1:54321'
export function localStatus() {
  const state = JSON.parse(
    execFileSync(
      process.execPath,
      ['node_modules/supabase/dist/supabase.js', 'status', '-o', 'json'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    ),
  )
  if (state.API_URL !== base) throw Error('Lokaler Supabase-Endpunkt erforderlich.')
  return state
}
export function localCertificate() {
  const dir = '.tmp/hae-tls'
  mkdirSync(dir, { recursive: true })
  const key = dir + '/key.pem',
    cert = dir + '/cert.pem'
  if (!existsSync(key) || !existsSync(cert)) {
    const exe =
      process.platform === 'win32' && existsSync('C:/Program Files/Git/usr/bin/openssl.exe')
        ? 'C:/Program Files/Git/usr/bin/openssl.exe'
        : 'openssl'
    execFileSync(
      exe,
      [
        'req',
        '-x509',
        '-newkey',
        'rsa:2048',
        '-sha256',
        '-nodes',
        '-days',
        '30',
        '-keyout',
        key,
        '-out',
        cert,
        '-subj',
        '/CN=localhost',
        '-addext',
        'subjectAltName=IP:127.0.0.1,DNS:localhost',
      ],
      { stdio: 'ignore' },
    )
  }
  return { key: readFileSync(key), cert: readFileSync(cert) }
}
export function importServer(state, tls) {
  const handle = importRuntime(base, state.SERVICE_ROLE_KEY)
  return createServer(
    { ...tls, minVersion: 'TLSv1.2', requestTimeout: 15000 },
    async (req, res) => {
      try {
        if (req.url !== '/import' || req.method !== 'POST') {
          res.writeHead(404)
          res.end()
          return
        }
        const reply = await handle(
          new Request('https://localhost/import', {
            method: 'POST',
            headers: req.headers,
            // Cancelling an oversized body must not destroy the TLS socket before the 413.
            body: req.iterator({ destroyOnReturn: false }),
            duplex: 'half',
          }),
        )
        if (reply.status === 413) {
          res.setHeader('Connection', 'close')
          req.resume()
        }
        res.writeHead(reply.status, Object.fromEntries(reply.headers))
        res.end()
      } catch {
        res.writeHead(400)
        res.end()
      }
    },
  )
}
if (import.meta.main) {
  importServer(localStatus(), localCertificate()).listen(54431, '127.0.0.1', () =>
    console.log('Lokaler HTTPS-Import auf https://127.0.0.1:54431/import'),
  )
}

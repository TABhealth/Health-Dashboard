import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'
const random = () => randomBytes(32).toString('hex')
// Deliberately synthetic protocol. NOT a claim about Withings request/revoke semantics.
export async function startOAuthMock(secret) {
  const codes = new Map(),
    refresh = new Map()
  const control = {
    refreshCount: 0,
    failRefresh: false,
    failRevoke: false,
    delay: 0,
    userid: String(Date.now()),
    tokens: [],
  }
  const issue = () => {
    const pair = {
      access_token: random(),
      refresh_token: random(),
      userid: control.userid,
      expires_in: 10800,
      scope: 'user.metrics',
    }
    refresh.set(pair.refresh_token, pair.userid)
    control.tokens.push(pair.access_token, pair.refresh_token)
    return pair
  }
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1:54328')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    const json = (body, status = 200) => {
      res.writeHead(status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(body))
    }
    if (url.pathname === '/authorize' && req.method === 'GET') {
      if (
        url.searchParams.get('redirect_uri') !==
          'http://127.0.0.1:54321/functions/v1/withings-oauth/callback' ||
        url.searchParams.get('scope') !== 'user.metrics'
      )
        return json({}, 400)
      const code = random()
      codes.set(code, {
        expires: Date.now() + 30000,
        redirect: url.searchParams.get('redirect_uri'),
      })
      const dest = new URL(url.searchParams.get('redirect_uri'))
      dest.searchParams.set('state', url.searchParams.get('state'))
      dest.searchParams.set('code', code)
      res.writeHead(303, { Location: dest.href })
      return res.end()
    }
    if (req.method !== 'POST' || req.headers['x-mock-secret'] !== secret) return json({}, 403)
    let text = ''
    for await (const chunk of req) {
      text += chunk
      if (text.length > 4096) {
        res.destroy()
        return
      }
    }
    try {
      const body = JSON.parse(text)
      if (url.pathname === '/token') {
        const code = codes.get(body.code)
        codes.delete(body.code)
        if (!code || code.expires < Date.now() || code.redirect !== body.redirect_uri)
          return json({}, 400)
        return json(issue())
      }
      if (url.pathname === '/refresh') {
        control.refreshCount++
        if (!refresh.delete(body.refresh_token)) return json({}, 400)
        const pair = issue() // Rotate BEFORE simulated network loss.
        if (control.delay) await new Promise((r) => setTimeout(r, control.delay))
        if (control.failRefresh) return json({}, 503)
        return json(pair)
      }
      if (url.pathname === '/revoke') {
        if (control.failRevoke) return json({}, 503)
        refresh.clear()
        return json({ ok: true })
      }
      return json({}, 404)
    } catch {
      return json({}, 400)
    }
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(54328, '127.0.0.1', resolve)
  })
  return { control, close: () => new Promise((r) => server.close(r)) }
}

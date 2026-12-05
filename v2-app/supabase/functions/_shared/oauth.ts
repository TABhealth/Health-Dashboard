import type { PreparedWithingsProtocol } from './withingsProtocol.ts'
// Web-API-only runtime: shared by the actual local Edge Function and tests.
export type OAuthConfig = {
  appOrigin: string
  publicBase: string
  backend: string
  publicKey: string
  serverKey: string
  mockPublic: string
  mockBackend: string
  mockSecret: string
  activeKey: string
  keys: Record<string, string>
}
type Identity = { user: string; session: string }
type Json = Record<string, unknown>
const encoder = new TextEncoder()
export const hex = (v: ArrayBuffer | Uint8Array) =>
  Array.from(new Uint8Array(v), (b) => b.toString(16).padStart(2, '0')).join('')
const bytes = (v: string) => {
  if (!/^(?:[a-f0-9]{2})+$/.test(v)) throw Error('Invalid envelope')
  return Uint8Array.from(v.match(/../g)!, (x) => parseInt(x, 16))
}
export const digest = async (v: string) =>
  hex(await crypto.subtle.digest('SHA-256', encoder.encode(v)))
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)))
const uuid = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9-]{36}$/.test(v)
export function validateConfig(c: OAuthConfig) {
  for (const [name, raw] of Object.entries({
    app: c.appOrigin,
    base: c.publicBase,
    backend: c.backend,
    mock: c.mockPublic,
    mockBackend: c.mockBackend,
  })) {
    const u = new URL(raw)
    const hosts =
      name === 'backend'
        ? ['kong', '127.0.0.1', 'localhost']
        : name === 'mockBackend'
          ? ['host.docker.internal', '127.0.0.1', 'localhost']
          : ['127.0.0.1', 'localhost']
    if (
      u.protocol !== 'http:' ||
      !hosts.includes(u.hostname) ||
      u.username ||
      u.password ||
      u.search ||
      u.hash
    )
      throw Error('Only explicit local mock configuration is allowed')
  }
  if (
    new URL(c.appOrigin).origin !== c.appOrigin ||
    !c.publicKey ||
    !c.serverKey ||
    c.mockSecret.length < 32 ||
    !c.keys[c.activeKey]
  )
    throw Error('Incomplete local OAuth configuration')
  for (const [id, key] of Object.entries(c.keys))
    if (!/^[a-zA-Z0-9_-]{1,100}$/.test(id) || !/^[a-f0-9]{64}$/.test(key))
      throw Error('Invalid encryption key ring')
}
type KeyConfig = Pick<OAuthConfig, 'keys' | 'activeKey'> & { encryptionNamespace?: string }
export async function seal(c: KeyConfig, value: Json, owner: string, context: string) {
  const nonce = crypto.getRandomValues(new Uint8Array(12))
  const key = await crypto.subtle.importKey('raw', bytes(c.keys[c.activeKey]), 'AES-GCM', false, [
    'encrypt',
  ])
  const ciphertext = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: nonce,
      additionalData: encoder.encode(
        `${c.encryptionNamespace ?? 'mock:withings'}:${owner}:${context}`,
      ),
    },
    key,
    encoder.encode(JSON.stringify(value)),
  )
  return { ciphertext: hex(ciphertext), nonce: hex(nonce), key_version: c.activeKey }
}
export async function unseal(
  c: KeyConfig,
  value: Json,
  owner: string,
  context: string,
): Promise<Json> {
  const key = await crypto.subtle.importKey(
    'raw',
    bytes(c.keys[String(value.key_version)] ?? ''),
    'AES-GCM',
    false,
    ['decrypt'],
  )
  const plain = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: bytes(String(value.nonce)),
      additionalData: encoder.encode(
        `${c.encryptionNamespace ?? 'mock:withings'}:${owner}:${context}`,
      ),
    },
    key,
    bytes(String(value.ciphertext)),
  )
  return JSON.parse(new TextDecoder().decode(plain)) as Json
}
export function createOAuthHandler(c: OAuthConfig) {
  validateConfig(c)
  return createOAuthRuntime(c).handle
}
type DemoBoundary = {
  protocol: PreparedWithingsProtocol
  owner: string
  registration: string
}
export function createOAuthRuntime(
  c: OAuthConfig & KeyConfig,
  demo?: DemoBoundary,
  transport: typeof fetch = fetch,
) {
  const callback = `${c.publicBase}/callback`
  const cookieName = demo ? '__Host-health_os_withings_demo' : 'health_os_mock_oauth'
  const cookieFlags = `HttpOnly; SameSite=Lax; Path=/${demo ? '; Secure' : ''}`
  const fixedSession = '00000000-0000-0000-0000-000000000000'
  async function rpc(op: string, who: Identity, data: Json = {}): Promise<Json> {
    const rpcName = demo ? 'health_os_v2_demo_oauth' : 'health_os_v2_oauth'
    const res = await transport(`${c.backend}/rest/v1/rpc/${rpcName}`, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      headers: {
        apikey: c.serverKey,
        Authorization: `Bearer ${c.serverKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        p_op: op,
        p_user: who.user,
        p_session: who.session,
        p_data: data,
        ...(demo ? { p_registration: demo.registration } : {}),
      }),
    })
    if (!res.ok) throw Error('OAuth operation rejected')
    return (await res.json()) as Json
  }
  async function identity(req: Request): Promise<Identity> {
    const auth = req.headers.get('authorization') ?? ''
    if (!auth.startsWith('Bearer ')) throw Error('Session required')
    const res = await transport(`${c.backend}/auth/v1/user`, {
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      headers: { apikey: c.publicKey, Authorization: auth },
    })
    if (!res.ok) throw Error('Session required')
    const user = await res.json()
    // JWT claims are read ONLY after the Auth server verifies that exact bearer token.
    const payload = JSON.parse(
      atob(auth.slice(7).split('.')[1].replace(/-/g, '+').replace(/_/g, '/')),
    )
    if (
      !uuid(user.id) ||
      !uuid(payload.session_id) ||
      payload.sub !== user.id ||
      payload.exp * 1000 <= Date.now()
    )
      throw Error('Session required')
    if (demo && demo.owner !== user.id) throw Error('Demo account required')
    return { user: user.id, session: payload.session_id }
  }
  async function provider(action: string, data: Json) {
    if (demo) {
      if (action === 'token') return demo.protocol.exchange(String(data.code))
      if (action === 'refresh') return demo.protocol.refresh(String(data.refresh_token))
      throw Error('Provider revocation pending verification')
    }
    const res = await fetch(`${c.mockBackend}/${action}`, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
      headers: { 'Content-Type': 'application/json', 'x-mock-secret': c.mockSecret },
      body: JSON.stringify(data),
    })
    if (!res.ok) throw Error('Mock provider unavailable')
    const value = await res.json()
    if (
      action !== 'revoke' &&
      (typeof value.access_token !== 'string' ||
        value.access_token.length < 16 ||
        typeof value.refresh_token !== 'string' ||
        value.refresh_token.length < 16 ||
        !/^[1-9][0-9]{0,18}$/.test(value.userid) ||
        value.scope !== 'user.metrics' ||
        !Number.isInteger(value.expires_in) ||
        value.expires_in < 1 ||
        value.expires_in > 10800)
    )
      throw Error('Invalid provider response')
    return value as Json
  }
  const handle = async (req: Request): Promise<Response> => {
    const headers = new Headers({
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
    })
    const origin = req.headers.get('origin')
    if (origin === c.appOrigin) {
      headers.set('Access-Control-Allow-Origin', origin)
      headers.set('Vary', 'Origin')
      headers.set('Access-Control-Allow-Headers', 'authorization,apikey,content-type,x-client-info')
      headers.set('Access-Control-Allow-Methods', 'POST,OPTIONS')
    }
    const json = (v: Json, status = 200) => {
      headers.set('Content-Type', 'application/json')
      return new Response(JSON.stringify(v), { status, headers })
    }
    const redirect = (url: string) => {
      headers.set('Location', url)
      return new Response(null, { status: 303, headers })
    }
    try {
      const url = new URL(req.url),
        action = url.pathname.split('/').pop()
      if (req.method === 'OPTIONS')
        return new Response(null, { status: origin === c.appOrigin ? 204 : 403, headers })
      if (action === 'authorize') {
        if (
          req.method !== 'POST' ||
          origin !== c.appOrigin ||
          !req.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')
        )
          return json({ error: 'Ungültiger Verknüpfungsstart.' }, 403)
        const form = new URLSearchParams(await req.text()),
          handoff = form.get('handoff') ?? ''
        if (req.headers.get('sec-fetch-mode') && req.headers.get('sec-fetch-mode') !== 'navigate')
          throw Error('Navigation required')
        if (!/^[a-f0-9]{64}$/.test(handoff)) throw Error('Invalid handoff')
        const found = await rpc(
          'lookup',
          { user: fixedSession, session: fixedSession },
          { handoff_hash: await digest(handoff) },
        )
        const who = { user: String(found.user), session: String(found.session) },
          state = random(),
          browser = random()
        await rpc('handoff', who, {
          id: found.id,
          handoff_hash: await digest(handoff),
          state_hash: await digest(state),
          browser_hash: await digest(browser),
        })
        headers.append('Set-Cookie', `${cookieName}=${browser}; ${cookieFlags}; Max-Age=600`)
        if (demo) return redirect(demo.protocol.authorizationUrl(state))
        const consent = new URL(`${c.mockPublic}/authorize`)
        consent.search = new URLSearchParams({
          state,
          redirect_uri: callback,
          scope: 'user.metrics',
        }).toString()
        return redirect(consent.href)
      }
      if (action === 'callback') {
        if (req.method !== 'GET') throw Error('Invalid method')
        const state = url.searchParams.get('state') ?? '',
          code = url.searchParams.get('code') ?? ''
        const browser =
          req.headers
            .get('cookie')
            ?.split(';')
            .map((s) => s.trim())
            .find((s) => s.startsWith(`${cookieName}=`))
            ?.slice(cookieName.length + 1) ?? ''
        if (
          !/^[a-f0-9]{64}$/.test(state) ||
          !/^[a-f0-9]{64}$/.test(browser) ||
          (demo ? !/^[\x21-\x7e]{1,4096}$/.test(code) : !/^[a-f0-9]{64}$/.test(code)) ||
          url.searchParams.getAll('state').length !== 1 ||
          url.searchParams.getAll('code').length !== 1 ||
          url.searchParams.has('error')
        )
          throw Error('Invalid callback')
        const found = await rpc(
          'lookup',
          { user: fixedSession, session: fixedSession },
          { state_hash: await digest(state) },
        )
        const who = { user: String(found.user), session: String(found.session) }
        await rpc('consume', who, {
          id: found.id,
          state_hash: await digest(state),
          browser_hash: await digest(browser),
        })
        if (demo && who.user !== demo.owner) throw Error('Demo account required')
        const tokens = await provider('token', { code, redirect_uri: callback })
        const envelope = await seal(c, tokens, who.user, String(found.id))
        await rpc('pending', who, {
          id: found.id,
          provider_user_id: tokens.userid,
          ...envelope,
          expires_at: new Date(Date.now() + Number(tokens.expires_in) * 1000).toISOString(),
        })
        headers.append('Set-Cookie', `${cookieName}=; ${cookieFlags}; Max-Age=0`)
        return redirect(`${c.appOrigin}/einstellungen`)
      }
      if (req.method !== 'POST' || origin !== c.appOrigin)
        return json({ error: 'Nicht erlaubt.' }, 403)
      const who = await identity(req)
      if (action === 'start') {
        const handoff = random()
        await rpc('start', who, { handoff_hash: await digest(handoff) })
        return json({ handoff, authorize: `${c.publicBase}/authorize` })
      }
      if (action === 'status') return json(await rpc('status', who))
      if (action === 'complete') {
        const body = await req.json()
        if (body.confirm !== true) throw Error('Confirmation required')
        const current = await rpc('status', who)
        if (!uuid(current.attempt)) throw Error('No pending attempt')
        await rpc('complete', who, { id: current.attempt })
        return json({ ok: true })
      }
      if (action === 'disconnect') {
        const body = await req.json()
        if (body.confirm !== true) throw Error('Confirmation required')
        const removed = await rpc('disconnect', who)
        try {
          await provider('revoke', { userid: removed.provider_user_id })
          await rpc('revoked', who, { generation: removed.generation })
        } catch {
          return json({ ok: true, revocation_pending: true })
        }
        return json({ ok: true })
      }
      if (action === 'refresh') {
        return (await refresh(who))
          ? json({ ok: true })
          : json({ error: 'Token-Erneuerung läuft oder erneute Verknüpfung erforderlich.' }, 409)
      }
      return json({ error: 'Nicht gefunden.' }, 404)
    } catch {
      // Never serialize provider/DB errors, bearer values or callback URLs.
      return json(
        { error: 'Verknüpfung nicht möglich. Sitzung prüfen oder Vorgang erneut starten.' },
        400,
      )
    }
  }
  async function refresh(who: Identity) {
    const lease = crypto.randomUUID()
    const claimed = await rpc('refresh_claim', who, { lease })
    if (!claimed.ciphertext || claimed.busy || claimed.uncertain) return false
    const fence = { lease, generation: claimed.generation }
    try {
      const previous = await unseal(c, claimed, who.user, String(claimed.context))
      const tokens = await provider('refresh', { refresh_token: previous.refresh_token })
      if (tokens.userid !== previous.userid) throw Error('Provider identity changed')
      const context = crypto.randomUUID()
      const envelope = await seal(c, tokens, who.user, context)
      await rpc('refresh_commit', who, {
        ...fence,
        context,
        ...envelope,
        expires_at: new Date(Date.now() + Number(tokens.expires_in) * 1000).toISOString(),
      })
      return (await rpc('status', who)).state === 'active'
    } catch {
      await rpc('refresh_uncertain', who, fence)
      return false
    }
  }
  return { handle, rpc, refresh }
}

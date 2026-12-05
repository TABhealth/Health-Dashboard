import { createHmac, webcrypto } from 'node:crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createPreparedWithingsProtocol,
  WITHINGS_DEMO_CALLBACK,
  WITHINGS_ENDPOINTS,
  parseWithingsTokens,
  signWithingsRequest,
  type DemoProtocolConfig,
} from '../../../supabase/functions/_shared/withingsProtocol'
import { createPreparedWithingsDemoAdapter } from './withingsDemoAdapter'
import { syntheticWithingsHistory } from './synthetic'
const config: DemoProtocolConfig = {
  mode: 'demo',
  clientId: 'synthetic-client',
  clientSecret: 'synthetic-secret-no-provider',
  callbackUrl: WITHINGS_DEMO_CALLBACK,
  expectedDemoUserId: '90123',
}
const pair = {
  userid: 90123,
  access_token: 'synthetic-only-access',
  refresh_token: 'synthetic-only-refresh',
  expires_in: 10800,
  scope: 'user.metrics',
  token_type: 'Bearer',
}
const reply = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers })
afterEach(() => vi.unstubAllGlobals())
describe('Dormant official Withings demo protocol: synthetic transport only', () => {
  it('forces demo/minimum scope/exact registered callback and never sends on construction', () => {
    const globalFetch = vi.fn(),
      send = vi.fn()
    vi.stubGlobal('fetch', globalFetch)
    const provider = createPreparedWithingsProtocol(config, send)
    const url = new URL(provider.authorizationUrl('a'.repeat(64)))
    expect(url.origin + url.pathname).toBe(WITHINGS_ENDPOINTS.authorize)
    expect(Object.fromEntries(url.searchParams)).toEqual({
      response_type: 'code',
      client_id: config.clientId,
      scope: 'user.metrics',
      redirect_uri: WITHINGS_DEMO_CALLBACK,
      state: 'a'.repeat(64),
      mode: 'demo',
    })
    expect(url.href).not.toContain(config.clientSecret)
    expect(send).not.toHaveBeenCalled()
    expect(globalFetch).not.toHaveBeenCalled()
  })
  it.each([
    { mode: 'production' },
    { callbackUrl: 'https://fbloupbbyyfecgxognrt.supabase.co/functions/v1/withings-demo/callback' },
    { callbackUrl: 'https://health-os-v2.vercel.app/einstellungen' },
    { callbackUrl: 'http://127.0.0.1:54321/functions/v1/withings-oauth/callback' },
    { expectedDemoUserId: '' },
  ])('rejects unapproved activation config %j', (change) => {
    expect(() =>
      createPreparedWithingsProtocol({ ...config, ...change } as DemoProtocolConfig, vi.fn()),
    ).toThrow()
  })
  it('does not accept mutation of caller configuration after validation', () => {
    const input = { ...config }
    const provider = createPreparedWithingsProtocol(input, vi.fn())
    input.callbackUrl = 'https://invalid.test' as typeof WITHINGS_DEMO_CALLBACK
    expect(
      new URL(provider.authorizationUrl('a'.repeat(64))).searchParams.get('redirect_uri'),
    ).toBe(WITHINGS_DEMO_CALLBACK)
  })
  it('exchanges opaque provider codes via fixed POST body with no credentials in URL', async () => {
    const send = vi.fn().mockResolvedValue(reply({ status: 0, body: pair }))
    const result = await createPreparedWithingsProtocol(config, send).exchange(
      'synthetic/code+opaque',
    )
    const request = send.mock.calls[0][0] as Request
    expect(request.url).toBe(WITHINGS_ENDPOINTS.token)
    expect(request.method).toBe('POST')
    expect(request.redirect).toBe('error')
    expect(request.cache).toBe('no-store')
    expect(request.headers.get('Content-Type')).toBe('application/x-www-form-urlencoded')
    expect(Object.fromEntries(new URLSearchParams(await request.text()))).toEqual({
      action: 'requesttoken',
      client_id: config.clientId,
      client_secret: config.clientSecret,
      grant_type: 'authorization_code',
      code: 'synthetic/code+opaque',
      redirect_uri: WITHINGS_DEMO_CALLBACK,
    })
    expect(result.userid).toBe('90123')
    expect(result).not.toHaveProperty('csrf_token')
  })
  it('returns the rotated pair and never retries a refresh with uncertain outcome', async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce(
        reply({
          status: 0,
          body: {
            ...pair,
            access_token: 'synthetic-new-access',
            refresh_token: 'synthetic-new-refresh',
          },
        }),
      )
      .mockRejectedValueOnce(Error('synthetic sensitive provider response'))
    const protocol = createPreparedWithingsProtocol(config, send)
    expect((await protocol.refresh(pair.refresh_token)).refresh_token).toBe('synthetic-new-refresh')
    const request = send.mock.calls[0][0] as Request
    const body = new URLSearchParams(await request.text())
    expect(body.get('grant_type')).toBe('refresh_token')
    expect(body.get('code')).toBeNull()
    await expect(protocol.refresh('synthetic-new-refresh')).rejects.toMatchObject({
      kind: 'network',
      message: 'Withings protocol: network',
    })
    expect(send).toHaveBeenCalledTimes(2)
  })
  it.each([
    { ...pair, userid: 90124 },
    { ...pair, userid: 9007199254740992 },
    { ...pair, userid: '9223372036854775808' },
    { ...pair, scope: 'user.metrics,user.info' },
    { ...pair, refresh_token: '' },
    { ...pair, expires_in: 0 },
    { ...pair, token_type: 'Basic' },
  ])('rejects unsafe identity, scope or pair %#', (body) => {
    expect(() => parseWithingsTokens({ status: 0, body }, config.expectedDemoUserId)).toThrow()
  })
  it('rejects HTTP-200 API failures without echoing their error text', async () => {
    const protocol = createPreparedWithingsProtocol(
      config,
      vi
        .fn()
        .mockResolvedValue(
          reply({ status: 601, error: 'synthetic secret diagnostic', body: pair }),
        ),
    )
    await expect(protocol.exchange('synthetic-code')).rejects.toMatchObject({
      kind: 'api',
      message: 'Withings protocol: api',
    })
  })
  it('bounds response size, rejects malformed JSON and redirected responses', async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce(new Response('x'.repeat(1000001)))
      .mockResolvedValueOnce(new Response('{bad'))
      .mockResolvedValueOnce(reply({}, 302))
    const protocol = createPreparedWithingsProtocol(config, send)
    await expect(protocol.exchange('synthetic-code')).rejects.toMatchObject({ kind: 'invalid' })
    await expect(protocol.exchange('synthetic-code')).rejects.toMatchObject({ kind: 'invalid' })
    await expect(protocol.exchange('synthetic-code')).rejects.toMatchObject({ kind: 'api' })
  })
  it('reports rate limits without automatic replay and rejects invalid input before transport', async () => {
    const send = vi.fn().mockResolvedValue(reply({}, 429, { 'retry-after': '120' }))
    const protocol = createPreparedWithingsProtocol(config, send)
    await expect(protocol.refresh(pair.refresh_token)).rejects.toMatchObject({
      kind: 'rate_limit',
      retryAfter: 120,
    })
    await expect(
      protocol.measures(pair.access_token, { offset: -1, since: 0 }),
    ).rejects.toMatchObject({ kind: 'invalid' })
    expect(send).toHaveBeenCalledTimes(1)
  })
  it('prepares measured-data paging and reuses the existing mapper without DB writes', async () => {
    const groups = syntheticWithingsHistory(3)
    const payload = {
      status: 0,
      body: {
        timezone: 'Europe/Berlin',
        updatetime: Math.floor(Date.now() / 1000),
        more: 0,
        measuregrps: groups,
      },
    }
    const send = vi.fn().mockResolvedValue(reply(payload))
    const adapter = createPreparedWithingsDemoAdapter(
      createPreparedWithingsProtocol(config, send),
      async () => pair.access_token,
    )
    const page = await adapter.read({ offset: 0, since: 1 })
    expect(adapter.environment).toBe('withings-demo')
    expect(page.records).toHaveLength(3)
    expect(page.records[0].values.some((v) => v.metric_code === 'weight')).toBe(true)
    const request = send.mock.calls[0][0] as Request
    expect(request.url).toBe(WITHINGS_ENDPOINTS.measures)
    expect(request.headers.get('Authorization')).toBe(`Bearer ${pair.access_token}`)
    expect(Object.fromEntries(new URLSearchParams(await request.text()))).toEqual({
      action: 'getmeas',
      category: '1',
      offset: '0',
      lastupdate: '1',
    })
  })
  it('computes documented HMAC order but only prepares a blocked revoke plan', async () => {
    vi.stubGlobal('crypto', webcrypto)
    const expected = createHmac('sha256', config.clientSecret)
      .update(`revoke,${config.clientId},synthetic-nonce`)
      .digest('hex')
    expect(
      await signWithingsRequest('revoke', config.clientId, 'synthetic-nonce', config.clientSecret),
    ).toBe(expected)
    const send = vi.fn(),
      protocol = createPreparedWithingsProtocol(config, send)
    const plan = await protocol.revokePlan('synthetic-nonce', '90123')
    expect(plan.parameters.signature).toBe(expected)
    expect(plan.activation).toBe('blocked-pending-safe-encoding-verification')
    expect(plan.url).not.toContain('synthetic-nonce')
    expect(send).not.toHaveBeenCalled()
    await expect(protocol.revokePlan('synthetic-nonce', '90124')).rejects.toMatchObject({
      kind: 'identity',
    })
  })
  it('keeps rate-limit and malformed-page semantics for the existing import worker', async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce(reply({}, 429, { 'retry-after': '90' }))
      .mockResolvedValueOnce(reply({ status: 0, body: {} }))
    const adapter = createPreparedWithingsDemoAdapter(
      createPreparedWithingsProtocol(config, send),
      async () => pair.access_token,
    )
    await expect(adapter.read({ offset: 0, since: 0 })).rejects.toMatchObject({
      kind: 'rate_limit',
      retryAfter: 90,
    })
    await expect(adapter.read({ offset: 0, since: 0 })).rejects.toMatchObject({ kind: 'invalid' })
  })
})

import { webcrypto } from 'node:crypto'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createDemoHandler } from '../../../supabase/functions/_shared/demoRuntime.ts'
import { digest, seal } from '../../../supabase/functions/_shared/oauth.ts'
import { WITHINGS_DEMO_CALLBACK } from '../../../supabase/functions/_shared/withingsProtocol.ts'

const owner = 'eeeeeeee-1111-4111-8111-111111111111'
const secrets = {
  WITHINGS_DEMO_ENABLED: 'true',
  HEALTH_OS_ENV: 'cloud-test',
  WITHINGS_MODE: 'demo',
  SUPABASE_URL: new URL(WITHINGS_DEMO_CALLBACK).origin,
  WITHINGS_CALLBACK_URL: WITHINGS_DEMO_CALLBACK,
  OAUTH_APP_ORIGIN: 'https://health-os-v2.vercel.app',
  WITHINGS_DEMO_OWNER_ID: owner,
  WITHINGS_CLIENT_ID: 'synthetic-client',
  WITHINGS_CLIENT_SECRET: 'synthetic-secret',
  WITHINGS_DEMO_USER_ID: '9876',
  WITHINGS_DEMO_SCHEDULE_SECRET: 'a'.repeat(64),
  WITHINGS_DEMO_KEYS: JSON.stringify({ test: 'b'.repeat(64) }),
  WITHINGS_DEMO_ACTIVE_KEY: 'test',
  SUPABASE_ANON_KEY: 'synthetic-anon',
  SUPABASE_SERVICE_ROLE_KEY: 'synthetic-server',
}
const env = (key: string) => (secrets as Record<string, string>)[key]
const sync = (key: string, origin?: string) =>
  new Request(WITHINGS_DEMO_CALLBACK.replace('/callback', '/sync'), {
    method: 'POST',
    headers: { 'x-withings-schedule-secret': key, ...(origin ? { Origin: origin } : {}) },
  })
beforeEach(() => vi.stubGlobal('crypto', webcrypto))
afterEach(() => vi.unstubAllGlobals())

it('fails closed outside the explicit approved cloud-demo configuration', async () => {
  const send = vi.fn()
  await expect(
    createDemoHandler(
      (k) => (k === 'SUPABASE_URL' ? 'https://fbloupbbyyfecgxognrt.supabase.co' : env(k)),
      send,
    ),
  ).rejects.toThrow('disabled')
  await expect(
    createDemoHandler((k) => (k === 'WITHINGS_DEMO_ENABLED' ? undefined : env(k)), send),
  ).rejects.toThrow('disabled')
  expect(send).not.toHaveBeenCalled()
})
it('rejects unauthorized sync and callback attempts before a network call', async () => {
  const send = vi.fn(),
    handler = await createDemoHandler(env, send)
  expect((await handler(sync('c'.repeat(64)))).status).toBe(403)
  expect(
    (await handler(sync(secrets.WITHINGS_DEMO_SCHEDULE_SECRET, secrets.OAUTH_APP_ORIGIN))).status,
  ).toBe(403)
  expect(
    (await handler(new Request(WITHINGS_DEMO_CALLBACK + '?code=opaque&state=' + 'a'.repeat(64))))
      .status,
  ).toBe(400)
  expect(send).not.toHaveBeenCalled()
})
it('uses a secure host cookie and explicit demo mode for a verified handoff', async () => {
  const send = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ id: 'synthetic-attempt', session: owner, user: owner }))
    .mockResolvedValueOnce(Response.json({}))
  const handler = await createDemoHandler(env, send)
  const response = await handler(
    new Request(WITHINGS_DEMO_CALLBACK.replace('/callback', '/authorize'), {
      method: 'POST',
      headers: { Origin: secrets.OAUTH_APP_ORIGIN },
      body: new URLSearchParams({ handoff: 'a'.repeat(64) }),
    }),
  )
  expect(response.status).toBe(303)
  expect(response.headers.get('set-cookie')).toMatch(
    /^__Host-.*HttpOnly; SameSite=Lax; Path=\/; Secure/,
  )
  expect(new URL(response.headers.get('location')!).searchParams.get('mode')).toBe('demo')
})
it('runs a frozen historical page from an encrypted committed demo credential', async () => {
  const registration = await digest(
    JSON.stringify([
      secrets.WITHINGS_CLIENT_ID,
      WITHINGS_DEMO_CALLBACK,
      secrets.WITHINGS_DEMO_USER_ID,
      owner,
    ]),
  )
  const credential = await seal(
    {
      keys: { test: 'b'.repeat(64) },
      activeKey: 'test',
      encryptionNamespace: 'withings-demo:' + registration,
    },
    { userid: '9876', access_token: 'synthetic-access' },
    owner,
    'synthetic-context',
  )
  const end = Math.floor(Date.now() / 1000) - 10
  const send = vi.fn(async (input: Request | string | URL, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input)
    if (url.endsWith('/health_os_v2_demo_oauth')) {
      const { p_op } = JSON.parse(String(init?.body))
      if (p_op === 'due') return Response.json({ job: 'synthetic-job', history_end: end })
      if (p_op === 'credentials')
        return Response.json({
          ...credential,
          context: 'synthetic-context',
          expires_at: new Date(Date.now() + 3600000).toISOString(),
        })
    }
    if (url.endsWith('_claim'))
      return Response.json({
        provider: 'withings',
        environment: 'withings-demo',
        offset: 0,
        since: end - 7776000,
        revision: 0,
        failures: 0,
      })
    if (input instanceof Request && url === 'https://wbsapi.withings.net/measure') {
      const params = new URLSearchParams(await input.text())
      expect(params.get('startdate')).toBe(String(end - 7776000))
      expect(params.get('enddate')).toBe(String(end))
      expect(params.has('lastupdate')).toBe(false)
      return Response.json({
        status: 0,
        body: { updatetime: end + 1, timezone: 'UTC', more: 0, measuregrps: [] },
      })
    }
    if (url.endsWith('_page')) {
      expect(JSON.parse(String(init?.body))).toMatchObject({
        p_watermark: end + 1,
        p_next_offset: null,
        p_records: [],
      })
      return Response.json(null)
    }
    throw Error('Unexpected request in test')
  })
  expect(
    await (
      await (
        await createDemoHandler(env, send)
      )(sync(secrets.WITHINGS_DEMO_SCHEDULE_SECRET))
    ).json(),
  ).toEqual({ state: 'succeeded' })
})

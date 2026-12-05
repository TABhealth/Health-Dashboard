import { createOAuthRuntime, digest, unseal } from './oauth.ts'
import { runImport, type Claim, type ImportStore } from './engine.ts'
import { createPreparedWithingsDemoAdapter } from './withingsDemoAdapter.ts'
import { createPreparedWithingsProtocol, WITHINGS_DEMO_CALLBACK } from './withingsProtocol.ts'

export async function createDemoHandler(
  env: (name: string) => string | undefined,
  transport: typeof fetch = fetch,
) {
  const backend = 'https://xdldkdhzybggvtvkvedt.supabase.co'
  const appOrigin = 'https://health-os-v2.vercel.app'
  const publicBase = WITHINGS_DEMO_CALLBACK.slice(0, -'/callback'.length)
  const required = (name: string) => {
    const value = env(name)
    if (!value) throw Error('Incomplete Withings demo configuration')
    return value
  }
  if (
    env('WITHINGS_DEMO_ENABLED') !== 'true' ||
    env('HEALTH_OS_ENV') !== 'cloud-test' ||
    env('WITHINGS_MODE') !== 'demo' ||
    env('SUPABASE_URL') !== backend ||
    env('WITHINGS_CALLBACK_URL') !== WITHINGS_DEMO_CALLBACK ||
    env('OAUTH_APP_ORIGIN') !== appOrigin
  )
    throw Error('Withings demo is disabled')
  const owner = required('WITHINGS_DEMO_OWNER_ID')
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(owner))
    throw Error('Invalid demo owner')
  const clientId = required('WITHINGS_CLIENT_ID')
  const demoUserId = required('WITHINGS_DEMO_USER_ID')
  const registration = await digest(
    JSON.stringify([clientId, WITHINGS_DEMO_CALLBACK, demoUserId, owner]),
  )
  const scheduleSecret = required('WITHINGS_DEMO_SCHEDULE_SECRET')
  const scheduleHash = await digest(scheduleSecret)
  const keys = JSON.parse(required('WITHINGS_DEMO_KEYS')) as Record<string, string>
  const activeKey = required('WITHINGS_DEMO_ACTIVE_KEY')
  if (
    !/^[a-f0-9]{64}$/.test(scheduleSecret) ||
    !keys ||
    !Object.hasOwn(keys, activeKey) ||
    !Object.entries(keys).every(([k, v]) => /^[\w-]{1,100}$/.test(k) && /^[a-f0-9]{64}$/.test(v))
  )
    throw Error('Invalid demo secrets')
  const c = {
    backend,
    appOrigin,
    publicBase,
    keys,
    activeKey,
    encryptionNamespace: 'withings-demo:' + registration,
    publicKey: required('SUPABASE_ANON_KEY'),
    serverKey: required('SUPABASE_SERVICE_ROLE_KEY'),
    mockPublic: '',
    mockBackend: '',
    mockSecret: '',
  }
  const protocol = createPreparedWithingsProtocol(
    {
      mode: 'demo',
      clientId,
      clientSecret: required('WITHINGS_CLIENT_SECRET'),
      callbackUrl: WITHINGS_DEMO_CALLBACK,
      expectedDemoUserId: demoUserId,
    },
    (request) => transport(request),
  )
  const oauth = createOAuthRuntime(c, { protocol, owner, registration }, transport)
  const who = { user: owner, session: '00000000-0000-0000-0000-000000000000' }
  async function importRpc(action: 'claim' | 'page' | 'retry', data: object) {
    const response = await transport(`${backend}/rest/v1/rpc/health_os_v2_import_${action}`, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      headers: {
        apikey: c.serverKey,
        Authorization: `Bearer ${c.serverKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    })
    if (!response.ok) throw Error('Import operation rejected')
    return response.json()
  }
  async function synchronize() {
    const due = await oauth.rpc('due', who)
    if (!due.job) return due.paused ? 'paused' : 'idle'
    const job = String(due.job)
    const historyEnd = typeof due.history_end === 'number' ? due.history_end : undefined
    const credential = await oauth.rpc('credentials', who)
    if (!credential.ciphertext || Date.parse(String(credential.expires_at)) < Date.now() + 60000) {
      if (!(await oauth.refresh(who))) return 'refresh_pending'
    }
    const store: ImportStore = {
      async claim(id, lease) {
        const result = (await importRpc('claim', { p_job_id: id, p_lease: lease })) as Claim
        if (result.environment !== 'withings-demo' || result.provider !== 'withings')
          throw Error('Unexpected job')
        return result
      },
      async commit(id, lease, claim, page) {
        await importRpc('page', {
          p_job_id: id,
          p_lease: lease,
          p_revision: claim.revision,
          p_offset: claim.offset,
          p_next_offset: page.nextOffset,
          p_watermark: page.watermark,
          p_records: page.records,
        })
      },
      async retry(id, lease, kind, delay) {
        await importRpc('retry', { p_job_id: id, p_lease: lease, p_error: kind, p_delay: delay })
      },
    }
    const adapter = createPreparedWithingsDemoAdapter(
      protocol,
      async () => {
        const current = await oauth.rpc('credentials', who)
        const tokens = await unseal(c, current, owner, String(current.context))
        if (tokens.userid !== demoUserId || typeof tokens.access_token !== 'string')
          throw Error('Unexpected demo identity')
        return tokens.access_token
      },
      historyEnd,
    )
    return (await runImport(store, adapter, job, { maxPages: 1 })).state
  }
  return async (request: Request): Promise<Response> => {
    const path = new URL(request.url).pathname
    if (!path.endsWith('/sync')) return oauth.handle(request)
    const provided = request.headers.get('x-withings-schedule-secret') ?? ''
    if (
      request.method !== 'POST' ||
      request.headers.has('origin') ||
      !/^[a-f0-9]{64}$/.test(provided)
    )
      return new Response(null, { status: 403 })
    const hash = await digest(provided)
    let difference = 0
    for (let i = 0; i < hash.length; i++)
      difference |= hash.charCodeAt(i) ^ scheduleHash.charCodeAt(i)
    if (difference !== 0) return new Response(null, { status: 403 })
    try {
      return Response.json(
        { state: await synchronize() },
        { headers: { 'Cache-Control': 'no-store' } },
      )
    } catch {
      return Response.json(
        { state: 'unavailable' },
        { status: 503, headers: { 'Cache-Control': 'no-store' } },
      )
    }
  }
}

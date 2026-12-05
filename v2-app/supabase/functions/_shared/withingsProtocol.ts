// Dormant protocol preparation. NOT imported by a deployed/served entrypoint.
// No default fetch transport: callers must explicitly supply one after authorization.
export const WITHINGS_DEMO_CALLBACK =
  'https://xdldkdhzybggvtvkvedt.supabase.co/functions/v1/withings-demo/callback'
export const WITHINGS_ENDPOINTS = {
  authorize: 'https://account.withings.com/oauth2_user/authorize2',
  token: 'https://wbsapi.withings.net/v2/oauth2',
  signature: 'https://wbsapi.withings.net/v2/signature',
  measures: 'https://wbsapi.withings.net/measure',
} as const
export type WithingsTokens = {
  userid: string
  access_token: string
  refresh_token: string
  expires_in: number
  scope: 'user.metrics'
  token_type: 'Bearer'
}
export type DemoProtocolConfig = {
  mode: 'demo'
  clientId: string
  clientSecret: string
  callbackUrl: typeof WITHINGS_DEMO_CALLBACK
  expectedDemoUserId: string
}
export type WithingsTransport = (request: Request) => Promise<Response>
type ObjectValue = Record<string, unknown>
export class WithingsProtocolFailure extends Error {
  constructor(
    readonly kind: 'configuration' | 'invalid' | 'identity' | 'api' | 'network' | 'rate_limit',
    readonly retryAfter = 0,
  ) {
    super(`Withings protocol: ${kind}`)
  }
}
function object(value: unknown): ObjectValue {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new WithingsProtocolFailure('invalid')
  return value as ObjectValue
}
function opaque(value: unknown, maximum = 4096): string {
  if (
    typeof value !== 'string' ||
    value.length < 1 ||
    value.length > maximum ||
    /[^\x21-\x7e]/.test(value)
  )
    throw new WithingsProtocolFailure('invalid')
  return value
}
export function withingsUserId(value: unknown): string {
  if (typeof value === 'number' && !Number.isSafeInteger(value))
    throw new WithingsProtocolFailure('invalid')
  if (typeof value !== 'number' && typeof value !== 'string')
    throw new WithingsProtocolFailure('invalid')
  const result = String(value)
  if (!/^[1-9][0-9]{0,18}$/.test(result) || BigInt(result) > 9223372036854775807n)
    throw new WithingsProtocolFailure('invalid')
  return result
}
function envelope(value: unknown): ObjectValue {
  const response = object(value)
  if (!Number.isInteger(response.status)) throw new WithingsProtocolFailure('invalid')
  if (response.status !== 0) throw new WithingsProtocolFailure('api')
  return object(response.body)
}
export function parseWithingsTokens(value: unknown, expectedDemoUserId: string): WithingsTokens {
  const body = envelope(value)
  const userid = withingsUserId(body.userid)
  if (userid !== withingsUserId(expectedDemoUserId)) throw new WithingsProtocolFailure('identity')
  // Granted scope must match our sole requested scope. Do not silently widen access.
  if (
    body.scope !== 'user.metrics' ||
    body.token_type !== 'Bearer' ||
    !Number.isSafeInteger(body.expires_in) ||
    Number(body.expires_in) < 1 ||
    Number(body.expires_in) > 86400
  )
    throw new WithingsProtocolFailure('invalid')
  return {
    userid,
    access_token: opaque(body.access_token),
    refresh_token: opaque(body.refresh_token),
    expires_in: Number(body.expires_in),
    scope: 'user.metrics',
    token_type: 'Bearer',
  }
}
export async function signWithingsRequest(
  action: 'getnonce' | 'revoke',
  clientId: string,
  nonceOrTimestamp: string,
  secret: string,
): Promise<string> {
  const encoder = new TextEncoder()
  const parts = [opaque(action), opaque(clientId), opaque(nonceOrTimestamp)]
  if (parts.some((x) => x.includes(','))) throw new WithingsProtocolFailure('invalid')
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(opaque(secret)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(parts.join(',')))
  return Array.from(new Uint8Array(signature), (v) => v.toString(16).padStart(2, '0')).join('')
}
async function boundedJson(response: Response): Promise<unknown> {
  if (!response.body) throw new WithingsProtocolFailure('invalid')
  const reader = response.body.getReader(),
    chunks: Uint8Array[] = []
  let length = 0
  for (;;) {
    const result = await reader.read()
    if (result.done) break
    length += result.value.byteLength
    if (length > 1000000) {
      await reader.cancel()
      throw new WithingsProtocolFailure('invalid')
    }
    chunks.push(result.value)
  }
  const bytes = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.length
  }
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  } catch {
    throw new WithingsProtocolFailure('invalid')
  }
}
export function createPreparedWithingsProtocol(
  config: DemoProtocolConfig,
  transport: WithingsTransport,
) {
  if (
    config.mode !== 'demo' ||
    config.callbackUrl !== WITHINGS_DEMO_CALLBACK ||
    typeof transport !== 'function'
  )
    throw new WithingsProtocolFailure('configuration')
  opaque(config.clientId)
  opaque(config.clientSecret)
  withingsUserId(config.expectedDemoUserId)
  config = { ...config, expectedDemoUserId: withingsUserId(config.expectedDemoUserId) }
  async function post(
    url: string,
    fields: Record<string, string>,
    accessToken?: string,
  ): Promise<unknown> {
    try {
      const request = new Request(url, {
        method: 'POST',
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(10000),
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          ...(accessToken ? { Authorization: `Bearer ${opaque(accessToken)}` } : {}),
        },
        body: new URLSearchParams(fields),
      })
      const response = await transport(request)
      // Check even injected transports that ignore Request.redirect.
      if (response.redirected || (response.url && response.url !== url))
        throw new WithingsProtocolFailure('invalid')
      if (response.status === 429) {
        const header = response.headers.get('retry-after') ?? '60'
        const delay = /^\d+$/.test(header)
          ? Number(header)
          : Math.ceil((Date.parse(header) - Date.now()) / 1000)
        throw new WithingsProtocolFailure(
          'rate_limit',
          Number.isFinite(delay) ? Math.max(0, Math.min(86400, delay)) : 60,
        )
      }
      if (!response.ok) throw new WithingsProtocolFailure('api')
      return await boundedJson(response)
    } catch (error) {
      throw error instanceof WithingsProtocolFailure
        ? error
        : new WithingsProtocolFailure('network')
    }
  }
  const token = async (grant: Record<string, string>) =>
    parseWithingsTokens(
      await post(WITHINGS_ENDPOINTS.token, {
        action: 'requesttoken',
        client_id: config.clientId,
        client_secret: config.clientSecret,
        ...grant,
      }),
      config.expectedDemoUserId,
    )
  return {
    authorizationUrl(state: string) {
      if (!/^[a-f0-9]{64}$/.test(state)) throw new WithingsProtocolFailure('invalid')
      const url = new URL(WITHINGS_ENDPOINTS.authorize)
      url.search = new URLSearchParams({
        response_type: 'code',
        client_id: config.clientId,
        scope: 'user.metrics',
        redirect_uri: config.callbackUrl,
        state,
        mode: 'demo',
      }).toString()
      return url.href
    },
    // Code is opaque, not the mock's synthetic 64-hex format. Identity checks remain mandatory.
    exchange(code: string) {
      return token({
        grant_type: 'authorization_code',
        code: opaque(code),
        redirect_uri: config.callbackUrl,
      })
    },
    refresh(refreshToken: string) {
      return token({ grant_type: 'refresh_token', refresh_token: opaque(refreshToken) })
    },
    async measures(
      accessToken: string,
      request: { offset: number; since: number; historyEnd?: number },
    ): Promise<unknown> {
      if (
        !Number.isSafeInteger(request.offset) ||
        request.offset < 0 ||
        request.offset > 1000000 ||
        !Number.isSafeInteger(request.since) ||
        request.since < 0 ||
        request.since > 253402300799 ||
        (request.historyEnd !== undefined &&
          (!Number.isSafeInteger(request.historyEnd) ||
            request.historyEnd < request.since ||
            request.historyEnd > 253402300799))
      )
        throw new WithingsProtocolFailure('invalid')
      const result = await post(
        WITHINGS_ENDPOINTS.measures,
        {
          action: 'getmeas',
          category: '1',
          offset: String(request.offset),
          ...(request.historyEnd === undefined
            ? { lastupdate: String(request.since) }
            : { startdate: String(request.since), enddate: String(request.historyEnd) }),
        },
        accessToken,
      )
      envelope(result)
      return result // Existing mapper, paging and analyses stay the sole data interpretation.
    },
    // Deliberately a PLAN, not a network method: OpenAPI marks revoke params as query.
    // Safe POST-body acceptance/log redaction needs a real authorized probe before activation.
    async revokePlan(nonce: string, userid: string) {
      if (withingsUserId(userid) !== config.expectedDemoUserId)
        throw new WithingsProtocolFailure('identity')
      const signature = await signWithingsRequest(
        'revoke',
        config.clientId,
        opaque(nonce),
        config.clientSecret,
      )
      return {
        url: WITHINGS_ENDPOINTS.token,
        method: 'POST' as const,
        parameters: { action: 'revoke', client_id: config.clientId, nonce, signature, userid },
        activation: 'blocked-pending-safe-encoding-verification' as const,
      }
    },
  }
}
export type PreparedWithingsProtocol = ReturnType<typeof createPreparedWithingsProtocol>

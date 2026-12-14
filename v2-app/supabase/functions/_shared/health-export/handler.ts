// Never persist provider text, exception messages or request fragments.
const reasons = new Set([
  'INVALID_METRICS',
  'INVALID_METRIC',
  'INVALID_SAMPLE',
  'INVALID_SOURCE',
  'INVALID_RANGE',
  'SLEEP_TIME',
  'INCONSISTENT_INTERVAL',
  'INVALID_SLEEP',
  'SLEEP_STAGE',
  'SLEEP_DURATION',
  'UNSUPPORTED_SLEEP_SUMMARY',
  'EMPTY_SUMMARY',
  'LEAN_MASS_UNIT',
  'VO2_UNIT',
  'INVALID_WORKOUTS',
  'INVALID_WORKOUT',
  'INVALID_WORKOUT_ID',
  'WORKOUT_SOURCE_REQUIRED',
  'MISSING_DURATION',
  'INVALID_DURATION',
  'INVALID_WORKOUT_QUANTITY',
  'INVALID_SERIES',
  'INVALID_SERIES_UNIT',
  'INVALID_SERIES_VALUE',
  'INVALID_JSON',
  'INVALID_STRUCTURE',
  'SOURCE_MISSING',
  'SOURCE_NOT_SELECTED',
  'MULTIPLE_SOURCES',
  'INVALID_TIMESTAMP',
  'INVALID_AGGREGATE_BOUNDARY',
  'INVALID_UNIT',
  'INVALID_VALUE',
  'UNSUPPORTED_METRIC',
  'EMPTY_EXPORT',
  'BATCH_LIMIT',
  'AMBIGUOUS_IDENTITY',
  'UNSUPPORTED_DATA_TYPE',
])

export function formatCode(error: unknown) {
  return error instanceof Error && reasons.has(error.message) ? error.message : 'INVALID_STRUCTURE'
}
const conflictCodes = new Set([
  'REVIEW_PENDING',
  'STREAM_CONFLICT',
  'SOURCE_CONFLICT',
  'SUPERSEDED_VALUE',
  'OVERLAPPING_DEVICE',
  'AMBIGUOUS',
  'MULTIPLE_SOURCES',
  'INVALID_READING',
  'SPLIT_REVIEW',
  'STALE_REVIEW',
  'UNIQUE_CONFLICT',
  'REFERENCE_CONFLICT',
])
export class ImportConflict extends Error {
  readonly reason?: string
  constructor(code: unknown, message: unknown) {
    super('IMPORT_CONFLICT')
    if (code === '23505') this.reason = 'UNIQUE_CONFLICT'
    else if (code === '23503') this.reason = 'REFERENCE_CONFLICT'
    else if (code === 'PT409' && typeof message === 'string' && conflictCodes.has(message))
      this.reason = message
  }
}

export interface ImportBackend {
  rejection?(digest: string, status: 409 | 413 | 422, reason?: string): Promise<void>
  authorize(hash: string): Promise<{ owner: string; revoked: boolean } | null>
  commit(owner: string, payload: unknown, tokenDigest: string): Promise<void | 207 | 409 | 422>
}
export async function tokenHash(token: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('')
}
export function generateImportToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return 'hae_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}
const reply = (status: number) =>
  new Response(null, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  })
export function createImportHandler(
  backend: ImportBackend,
  validate: (value: unknown, grant: { owner: string; revoked: boolean }) => unknown,
) {
  return async (request: Request) => {
    try {
      const url = new URL(request.url)
      if (url.protocol !== 'https:' || url.search) return reply(400)
      if (request.method !== 'POST') return reply(405)
      if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json')
        return reply(415)
      const match = /^Bearer (hae_[a-f0-9]{64})$/.exec(request.headers.get('authorization') ?? '')
      if (!match) return reply(401)
      const digest = await tokenHash(match[1])
      const grant = await backend.authorize(digest)
      if (!grant || grant.revoked) return reply(401)
      const reader = request.body?.getReader()
      if (!reader) return reply(400)
      const chunks: Uint8Array[] = []
      let total = 0
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        total += value.byteLength
        if (total > 1024 * 1024) {
          await reader.cancel()
          await backend.rejection?.(digest, 413)
          return reply(413)
        }
        chunks.push(value)
      }
      const bytes = new Uint8Array(total)
      let offset = 0
      for (const part of chunks) {
        bytes.set(part, offset)
        offset += part.length
      }
      let payload: unknown
      try {
        payload = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
      } catch {
        await backend.rejection?.(digest, 422, 'INVALID_JSON')
        return reply(422)
      }
      let normalized: unknown
      try {
        normalized = validate(payload, grant)
      } catch (error) {
        const reason = formatCode(error)
        await backend.rejection?.(digest, 422, reason)
        return reply(422)
      }
      // The backend must recheck token revocation under the same lock as its data transaction.
      try {
        const result = await backend.commit(grant.owner, normalized, digest)
        if (result) return reply(result)
      } catch (error) {
        if (error instanceof Error && error.message === 'IMPORT_CONFLICT')
          await backend.rejection?.(
            digest,
            409,
            error instanceof ImportConflict ? error.reason : undefined,
          )
        throw error
      }
      return reply(204)
    } catch (error) {
      if (error instanceof Error && error.message === 'REVIEW_PENDING') return reply(202)
      if (error instanceof Error && error.message === 'IMPORT_CONFLICT') return reply(409)
      if (error instanceof Error && error.message === 'RATE_LIMIT') return reply(429)
      if (error instanceof Error && error.message === 'SCOPE_DENIED') return reply(403)
      return reply(503)
    }
  }
}

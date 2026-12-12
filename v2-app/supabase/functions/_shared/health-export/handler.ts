export interface ImportBackend {
  rejection?(digest: string, status: 409 | 413 | 422): Promise<void>
  authorize(hash: string): Promise<{ owner: string; revoked: boolean } | null>
  commit(owner: string, payload: unknown, tokenDigest: string): Promise<void>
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
      let normalized: unknown
      try {
        normalized = validate(
          JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)),
          grant,
        )
      } catch {
        await backend.rejection?.(digest, 422)
        return reply(422)
      }
      // The backend must recheck token revocation under the same lock as its data transaction.
      try {
        await backend.commit(grant.owner, normalized, digest)
      } catch (error) {
        if (error instanceof Error && error.message === 'IMPORT_CONFLICT')
          await backend.rejection?.(digest, 409)
        throw error
      }
      return reply(204)
    } catch (error) {
      if (error instanceof Error && error.message === 'IMPORT_CONFLICT') return reply(409)
      if (error instanceof Error && error.message === 'RATE_LIMIT') return reply(429)
      if (error instanceof Error && error.message === 'SCOPE_DENIED') return reply(403)
      return reply(503)
    }
  }
}

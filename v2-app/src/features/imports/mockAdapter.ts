import { ImportFailure, type ImportAdapter } from './contracts.ts'
import { mapWithings } from './withings.ts'
export function createMockWithingsAdapter(origin: string): ImportAdapter {
  if (!/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(origin) || Number(new URL(origin).port) > 65535)
    throw new ImportFailure('invalid')
  return {
    provider: 'withings',
    environment: 'mock',
    async read(request) {
      const url = new URL('/measure', origin)
      url.searchParams.set('offset', String(request.offset))
      url.searchParams.set('lastupdate', String(request.since))
      try {
        const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(10000) })
        if (response.status === 429) {
          const header = response.headers.get('retry-after') ?? '60'
          const delay = /^\d+$/.test(header)
            ? Number(header)
            : Math.ceil((Date.parse(header) - Date.now()) / 1000)
          throw new ImportFailure(
            'rate_limit',
            Number.isFinite(delay) ? Math.min(86400, Math.max(0, delay)) : 60,
          )
        }
        if (!response.ok) throw new ImportFailure('api')
        const text = await response.text()
        if (text.length > 1000000) throw new ImportFailure('invalid')
        let payload: unknown
        try {
          payload = JSON.parse(text)
        } catch {
          throw new ImportFailure('invalid')
        }
        return mapWithings(payload, request.offset)
      } catch (error) {
        throw error instanceof ImportFailure ? error : new ImportFailure('network')
      }
    },
  }
}

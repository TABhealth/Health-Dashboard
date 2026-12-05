import { WithingsProtocolFailure, type PreparedWithingsProtocol } from './withingsProtocol.ts'
import { ImportFailure, type ImportAdapter } from './contracts.ts'
import { mapWithings } from './withings.ts'

export type PreparedDemoAdapter = Omit<ImportAdapter, 'environment'> & {
  readonly environment: 'withings-demo'
}
export function createPreparedWithingsDemoAdapter(
  protocol: PreparedWithingsProtocol,
  getCommittedAccessToken: () => Promise<string>,
  historyEnd?: number,
): PreparedDemoAdapter {
  return {
    provider: 'withings',
    environment: 'withings-demo',
    async read(request) {
      try {
        const token = await getCommittedAccessToken()
        const page = mapWithings(
          await protocol.measures(token, { ...request, historyEnd }),
          request.offset,
        )
        if (
          historyEnd !== undefined &&
          page.records.some(({ measured_at }) => {
            const measured = Date.parse(measured_at) / 1000
            return measured < request.since || measured > historyEnd
          })
        )
          throw new ImportFailure('invalid')
        return page
      } catch (error) {
        if (error instanceof ImportFailure) throw error
        if (error instanceof WithingsProtocolFailure) {
          const kind = ['identity', 'configuration', 'invalid'].includes(error.kind)
            ? 'invalid'
            : (error.kind as 'api' | 'network' | 'rate_limit')
          throw new ImportFailure(kind, error.retryAfter)
        }
        throw new ImportFailure('network')
      }
    },
  }
}

import { ImportFailure, type ImportAdapter, type ImportPage } from './contracts.ts'
export type Claim = {
  provider: string
  environment: string
  offset: number
  since: number
  revision: number
  failures: number
}
export interface ImportStore {
  claim(job: string, lease: string): Promise<Claim>
  commit(job: string, lease: string, claim: Claim, page: ImportPage): Promise<void>
  retry(job: string, lease: string, kind: string, delay: number): Promise<void>
}
/** One bounded worker invocation. Scheduling belongs to durable jobs, never browser timers. */
export async function runImport(
  store: ImportStore,
  adapter: ImportAdapter,
  job: string,
  options: { maxPages?: number; jitter?: () => number } = {},
) {
  const maxPages = options.maxPages ?? 3
  if (!Number.isInteger(maxPages) || maxPages < 1 || maxPages > 10)
    throw new ImportFailure('invalid')
  const lease = crypto.randomUUID()
  let claim = await store.claim(job, lease)
  const started = Date.now()
  if (
    claim.provider !== adapter.provider ||
    claim.environment !== 'mock' ||
    adapter.environment !== 'mock'
  ) {
    await store.retry(job, lease, 'invalid', 0)
    throw new ImportFailure('invalid')
  }
  for (let i = 0; i < maxPages; i++) {
    if (i > 0 && Date.now() - started > 45000) {
      await store.retry(job, lease, 'yield', 0)
      return { state: 'continued' as const }
    }
    let page: ImportPage
    try {
      page = await adapter.read({ offset: claim.offset, since: claim.since })
    } catch (error) {
      const failure = error instanceof ImportFailure ? error : new ImportFailure('network')
      const delay = Math.min(
        86400,
        Math.max(
          failure.retryAfter,
          Math.min(3600, 30 * 2 ** claim.failures) +
            Math.floor((options.jitter?.() ?? Math.random()) * 30),
        ),
      )
      await store.retry(job, lease, failure.kind, delay)
      return {
        state:
          failure.kind === 'invalid' || claim.failures >= 4
            ? ('failed' as const)
            : ('retry' as const),
      }
    }
    // Unknown commit outcome is deliberately not retried as a fresh page or marked failed.
    // A new invocation claims the persisted checkpoint; receipts make exact RPC retries safe.
    await store.commit(job, lease, claim, page)
    if (page.nextOffset === null) return { state: 'succeeded' as const }
    claim = { ...claim, offset: page.nextOffset, revision: claim.revision + 1 }
  }
  await store.retry(job, lease, 'yield', 0)
  return { state: 'continued' as const }
}

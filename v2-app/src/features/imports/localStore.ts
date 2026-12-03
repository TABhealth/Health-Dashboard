// Local server/test entry only; never imported by React. No configurable remote destination.
import { createClient } from '@supabase/supabase-js'
import type { Database, Json } from '../../lib/database.types'
import { ImportFailure } from './contracts.ts'
import type { Claim, ImportStore } from './engine.ts'
export function createLocalImportStore(serverKey: string): ImportStore {
  const api = createClient<Database>('http://127.0.0.1:54321', serverKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  return {
    async claim(job, lease) {
      const { data, error } = await api.rpc('health_os_v2_import_claim', {
        p_job_id: job,
        p_lease: lease,
      })
      if (error || !data || typeof data !== 'object' || Array.isArray(data))
        throw new ImportFailure('invalid')
      const c = data as unknown as Claim
      if (
        !Number.isSafeInteger(c.offset) ||
        !Number.isSafeInteger(c.since) ||
        !Number.isSafeInteger(c.revision) ||
        !Number.isInteger(c.failures) ||
        c.environment !== 'mock' ||
        c.provider !== 'withings'
      )
        throw new ImportFailure('invalid')
      return c
    },
    async commit(job, lease, claim, page) {
      // Introspection cannot express nullable SQL function arguments; SQL validates null here.
      const args = {
        p_job_id: job,
        p_lease: lease,
        p_revision: claim.revision,
        p_offset: claim.offset,
        p_next_offset: page.nextOffset,
        p_watermark: page.watermark,
        p_records: page.records as unknown as Json,
      }
      const { error } = await api.rpc(
        'health_os_v2_import_page',
        args as Database['public']['Functions']['health_os_v2_import_page']['Args'],
      )
      if (error) throw new ImportFailure('invalid')
    },
    async retry(job, lease, kind, delay) {
      const { error } = await api.rpc('health_os_v2_import_retry', {
        p_job_id: job,
        p_lease: lease,
        p_error: kind,
        p_delay: delay,
      })
      if (error) throw new ImportFailure('invalid')
    },
  }
}

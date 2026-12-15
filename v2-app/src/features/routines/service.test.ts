import { describe, expect, it } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../../lib/database.types'
import { createRoutineService } from './service'

const args = {
  p_effective_from: '2099-01-01',
  p_title: 'Synthetisch',
  p_category: 'Test',
  p_recurrence_kind: 'daily',
}
const fake = (client: unknown) => createRoutineService(client as SupabaseClient<Database>)

describe('Routine-Service Fehlerzustände', () => {
  it('stoppt vor dem Planabruf bei einem Kontowechsel während der Kalenderabfrage', async () => {
    let requests = 0
    const query = {
      select: () => query,
      eq: () => query,
      single: async () => ({ data: { week_starts_on: 1, timezone: 'UTC' }, error: null }),
    }
    const service = fake({
      auth: {
        getUser: async () => ({ data: { user: { id: 'synthetic-a' } } }),
        getSession: async () => ({ data: { session: { user: { id: 'synthetic-b' } } } }),
      },
      from: () => query,
      rpc: () => requests++,
    })
    expect(await service.dayPlan('2026-12-15')).toMatchObject({
      ok: false,
      error: { code: 'auth' },
    })
    expect(requests).toBe(0)
  })

  it('meldet eine fehlende Anmeldung', async () => {
    const service = fake({ auth: { getUser: async () => ({ data: { user: null }, error: null }) } })
    expect(await service.listRoutines()).toMatchObject({ ok: false, error: { code: 'auth' } })
  })
  it('meldet Netzwerk- und Datenbankfehler verständlich', async () => {
    const auth = { getUser: async () => ({ data: { user: { id: 'synthetic' } }, error: null }) }
    const offline = fake({
      auth,
      rpc: async () => {
        throw new TypeError('fetch failed')
      },
    })
    expect(await offline.createRoutine(args)).toMatchObject({
      ok: false,
      error: { code: 'network' },
    })
    const failed = fake({ auth, rpc: async () => ({ data: null, error: { code: 'XX000' } }) })
    expect(await failed.createRoutine(args)).toMatchObject({
      ok: false,
      error: { code: 'database' },
    })
  })
})

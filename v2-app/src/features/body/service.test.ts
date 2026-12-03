import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../../lib/database.types'
import { vi } from 'vitest'
import { createBodyService, type MeasurementInput } from './service'
import { syntheticMeasurement, syntheticGoal } from './analytics/synthetic'
it('sendet einen alten Entwurf bei Kontowechsel nicht mit dem Token des neuen Kontos', async () => {
  let resolve!: (x: unknown) => void
  const session = { user: { id: 'A' }, access_token: 'synthetic-token-A' }
  const header = vi.fn().mockResolvedValue({ data: 'saved', error: null })
  const rpc = vi.fn(() => ({ setHeader: header }))
  const client = {
    auth: {
      getSession: vi.fn(async () => ({ data: { session }, error: null })),
      getUser: vi.fn(() => new Promise((r) => (resolve = r))),
    },
    rpc,
  } as unknown as SupabaseClient<Database>
  const service = createBodyService(client, 'A')
  const saving = service.saveMeasurement({} as MeasurementInput)
  await vi.waitFor(() => expect(client.auth.getUser).toHaveBeenCalledWith('synthetic-token-A'))
  vi.mocked(client.auth.getSession).mockResolvedValue({
    data: { session: { ...session, user: { id: 'B' }, access_token: 'synthetic-token-B' } },
    error: null,
  } as Awaited<ReturnType<typeof client.auth.getSession>>)
  resolve({ data: { user: { id: 'A' } }, error: null })
  await saving
  expect(header).toHaveBeenCalledWith('Authorization', 'Bearer synthetic-token-A')
  await expect(service.saveMeasurement({} as MeasurementInput)).rejects.toMatchObject({
    code: 'AUTH',
  })
  expect(rpc).toHaveBeenCalledTimes(1)
})
it('lädt mehr als 500 Messungen und Einstellungsstände vollständig mit Eigentümerfilter und Cursor', async () => {
  const rows = Array.from({ length: 501 }, (_, i) => syntheticMeasurement('2026-01-01', i + 1))
  const settings = Array.from({ length: 501 }, (_, i) =>
    syntheticGoal({ id: `setting-${i}`, revision: i + 1 }),
  ).reverse()
  const filters = vi.fn(),
    cursors = vi.fn()
  function query(table: string) {
    let cursor: string | number | undefined
    const builder = {
      select: () => builder,
      eq: (key: string, value: string) => {
        filters(key, value)
        return builder
      },
      order: () => builder,
      limit: () => builder,
      setHeader: () => builder,
      gt: (_key: string, value: string) => {
        cursor = value
        cursors('gt', value)
        return builder
      },
      lt: (_key: string, value: number) => {
        cursor = value
        cursors('lt', value)
        return builder
      },
      then: (resolve: (x: unknown) => unknown) =>
        resolve({
          data:
            table === 'body_measurement_versions'
              ? rows.filter((r) => !cursor || r.id > cursor).slice(0, 500)
              : settings.filter((s) => !cursor || s.revision < Number(cursor)).slice(0, 500),
          error: null,
        }),
    }
    return builder
  }
  const client = {
    auth: {
      getSession: async () => ({
        data: { session: { user: { id: 'A' }, access_token: 'synthetic-token-A' } },
        error: null,
      }),
      getUser: async () => ({ data: { user: { id: 'A' } }, error: null }),
    },
    from: query,
  } as unknown as SupabaseClient<Database>
  const snapshot = await createBodyService(client, 'A').load()
  expect(snapshot.versions).toHaveLength(501)
  expect(snapshot.current).toHaveLength(501)
  expect(snapshot.settings).toHaveLength(501)
  expect(filters).toHaveBeenCalledWith('user_id', 'A')
  expect(cursors).toHaveBeenCalledWith('gt', rows[499].id)
  expect(cursors).toHaveBeenCalledWith('lt', 2)
})

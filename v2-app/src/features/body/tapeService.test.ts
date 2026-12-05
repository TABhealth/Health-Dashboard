import { expect, it, vi } from 'vitest'
import { createTapeService } from './tapeService'

it('binds a pending write to the original session across a concurrent account switch', async () => {
  const setHeader = vi.fn().mockResolvedValue({ error: null })
  const first = { user: { id: 'a' }, access_token: 'synthetic-a' }
  const second = { user: { id: 'b' }, access_token: 'synthetic-b' }
  let session = first
  const rpc = vi.fn(() => {
    session = second
    return { setHeader }
  })
  const client = {
    auth: { getSession: async () => ({ data: { session } }) },
    rpc,
  } as unknown as Parameters<typeof createTapeService>[0]
  const service = createTapeService(client, 'a')
  const entry = {
    id: 'synthetic',
    revision: 1,
    point: 'waist',
    date: '2025-11-10',
    cm: 82,
    timezone: 'UTC',
  }
  await service.save(entry)
  expect(setHeader).toHaveBeenCalledWith('Authorization', 'Bearer synthetic-a')
  await expect(service.save(entry)).rejects.toThrow('Sitzung abgelaufen')
  expect(rpc).toHaveBeenCalledTimes(1)
})

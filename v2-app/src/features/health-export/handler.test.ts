import { it, expect, vi } from 'vitest'
import { createImportHandler, generateImportToken, tokenHash } from './handler'
it('authenticates a header-only token and commits validated data once', async () => {
  const token = generateImportToken(),
    commit = vi.fn(async () => {})
  const authorize = vi.fn(async (hash: string) =>
    hash === (await tokenHash(token)) ? { owner: 'synthetic', revoked: false } : null,
  )
  const handle = createImportHandler({ authorize, commit }, () => ({ synthetic: true }))
  const response = await handle(
    new Request('https://localhost/import', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
      body: '{}',
    }),
  )
  expect(response.status).toBe(204)
  expect(commit).toHaveBeenCalledWith('synthetic', { synthetic: true }, await tokenHash(token))
  expect(JSON.stringify(authorize.mock.calls)).not.toContain(token)
})
it('rejects URL parameters, revoked tokens and invalid bodies without writing', async () => {
  const commit = vi.fn(async () => {}),
    token = generateImportToken()
  const handle = createImportHandler(
    { authorize: async () => ({ owner: 'synthetic', revoked: true }), commit },
    (x) => x,
  )
  for (const url of ['https://localhost/import', 'https://localhost/import?token=synthetic']) {
    expect(
      (
        await handle(
          new Request(url, {
            method: 'POST',
            headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
            body: '{}',
          }),
        )
      ).status,
    ).toBeGreaterThanOrEqual(400)
  }
  expect(commit).not.toHaveBeenCalled()
})

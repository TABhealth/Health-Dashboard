import { it, expect, vi } from 'vitest'
import { createImportHandler, generateImportToken, tokenHash, ImportConflict } from './handler'
it('keeps only allowlisted conflict categories and never database error text', () => {
  expect(new ImportConflict('PT409', 'REVIEW_PENDING').reason).toBe('REVIEW_PENDING')
  expect(new ImportConflict('PT409', 'synthetic untrusted message').reason).toBeUndefined()
  expect(new ImportConflict('23505', 'synthetic untrusted message').reason).toBe('UNIQUE_CONFLICT')
  expect(new ImportConflict('unknown', 'REVIEW_PENDING').reason).toBeUndefined()
})
it('allows exactly 1 MiB and rejects one additional byte before parsing or writing', async () => {
  const commit = vi.fn(async () => {}),
    rejection = vi.fn(async () => {}),
    validate = vi.fn(() => [])
  const handle = createImportHandler(
    { authorize: async () => ({ owner: 'synthetic', revoked: false }), commit, rejection },
    validate,
  )
  const token = generateImportToken()
  const send = (n: number) =>
    handle(
      new Request('https://localhost/import', {
        method: 'POST',
        headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
        body: '{}'.padEnd(n),
      }),
    )
  expect((await send(1048576)).status).toBe(204)
  expect((await send(1048577)).status).toBe(413)
  expect(rejection).toHaveBeenCalledWith(await tokenHash(token), 413)
  expect(validate).toHaveBeenCalledTimes(1)
  expect(commit).toHaveBeenCalledTimes(1)
})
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
it('keeps malformed JSON and arbitrary error text out of diagnostic codes and responses', async () => {
  const rejection = vi.fn(async () => {}),
    commit = vi.fn(async () => {})
  const handle = createImportHandler(
    { authorize: async () => ({ owner: 'synthetic', revoked: false }), commit, rejection },
    () => {
      throw Error('synthetic private detail')
    },
  )
  const token = generateImportToken()
  for (const [body, reason] of [
    ['{broken', 'INVALID_JSON'],
    ['{}', 'INVALID_STRUCTURE'],
  ]) {
    const response = await handle(
      new Request('https://localhost/import', {
        method: 'POST',
        headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
        body,
      }),
    )
    expect(response.status).toBe(422)
    expect(await response.text()).toBe('')
    expect(rejection).toHaveBeenLastCalledWith(await tokenHash(token), 422, reason)
  }
  expect(commit).not.toHaveBeenCalled()
})

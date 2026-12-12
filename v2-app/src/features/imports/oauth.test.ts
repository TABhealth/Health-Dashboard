import { webcrypto } from 'node:crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createOAuthHandler,
  seal,
  unseal,
  validateConfig,
  type OAuthConfig,
} from '../../../supabase/functions/_shared/oauth'
const config: OAuthConfig = {
  appOrigin: 'http://127.0.0.1:5173',
  publicBase: 'http://127.0.0.1:54321/functions/v1/withings-oauth',
  backend: 'http://127.0.0.1:54321',
  publicKey: 'synthetic-public',
  serverKey: 'synthetic-server',
  mockPublic: 'http://127.0.0.1:54328',
  mockBackend: 'http://127.0.0.1:54328',
  mockSecret: 'synthetic-only-'.repeat(4),
  activeKey: 'v1',
  keys: { v1: '1'.repeat(64) },
}
afterEach(() => vi.unstubAllGlobals())
describe('Local OAuth cryptographic and request boundaries', () => {
  it('encrypts tokens with fresh nonces and binds owner and envelope identity', async () => {
    vi.stubGlobal('crypto', webcrypto)
    const pair = { access_token: 'synthetic-access', refresh_token: 'synthetic-refresh' }
    const first = await seal(config, pair, 'owner-a', 'attempt-a'),
      second = await seal(config, pair, 'owner-a', 'attempt-a')
    expect(first.nonce).not.toBe(second.nonce)
    expect(first.ciphertext).not.toContain('synthetic')
    expect(await unseal(config, first, 'owner-a', 'attempt-a')).toEqual(pair)
    await expect(unseal(config, first, 'owner-b', 'attempt-a')).rejects.toThrow()
    await expect(unseal(config, first, 'owner-a', 'attempt-b')).rejects.toThrow()
    await expect(
      unseal(
        config,
        {
          ...first,
          ciphertext: (first.ciphertext[0] === '0' ? '1' : '0') + first.ciphertext.slice(1),
        },
        'owner-a',
        'attempt-a',
      ),
    ).rejects.toThrow()
  })
  it('reads old key versions while writing with a new key and rejects missing keys', async () => {
    vi.stubGlobal('crypto', webcrypto)
    const envelope = await seal(config, { refresh_token: 'synthetic' }, 'a', 'b')
    const rotated = { ...config, activeKey: 'v2', keys: { ...config.keys, v2: '2'.repeat(64) } }
    expect((await unseal(rotated, envelope, 'a', 'b')).refresh_token).toBe('synthetic')
    expect((await seal(rotated, {}, 'a', 'b')).key_version).toBe('v2')
    await expect(
      unseal({ ...rotated, keys: { v2: '2'.repeat(64) } }, envelope, 'a', 'b'),
    ).rejects.toThrow()
  })
  it.each([
    'https://xdldkdhzybggvtvkvedt.supabase.co',
    'https://fbloupbbyyfecgxognrt.supabase.co',
    'http://evil.test',
  ])('rejects nonlocal backend %s', (backend) => {
    expect(() => validateConfig({ ...config, backend })).toThrow()
  })
  it('rejects malformed or absent encryption keys', () => {
    expect(() => validateConfig({ ...config, keys: {} })).toThrow()
    expect(() => validateConfig({ ...config, keys: { v1: 'synthetic' } })).toThrow()
  })
  it('rejects callback without browser proof without any outgoing request', async () => {
    const fetcher = vi.fn()
    vi.stubGlobal('fetch', fetcher)
    const response = await createOAuthHandler(config)(
      new Request(config.publicBase + '/callback?state=synthetic&code=synthetic'),
    )
    expect(response.status).toBe(400)
    expect(fetcher).not.toHaveBeenCalled()
    expect(response.headers.get('cache-control')).toBe('no-store')
  })
  it('rejects anonymous user actions and cross-origin handoffs', async () => {
    const fetcher = vi.fn()
    vi.stubGlobal('fetch', fetcher)
    const handler = createOAuthHandler(config)
    expect(
      (
        await handler(
          new Request(config.publicBase + '/start', {
            method: 'POST',
            headers: { Origin: config.appOrigin },
          }),
        )
      ).status,
    ).toBe(400)
    expect(
      (
        await handler(
          new Request(config.publicBase + '/authorize', {
            method: 'POST',
            headers: { Origin: 'http://evil.test' },
          }),
        )
      ).status,
    ).toBe(403)
    expect(fetcher).not.toHaveBeenCalled()
  })
})

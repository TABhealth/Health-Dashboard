import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Session } from '@supabase/supabase-js'
import { AuthContext, type AuthState } from '../auth/AuthContext'
import { WithingsConnection } from './WithingsConnection'
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})
const response = (value: object, ok = true) => ({ ok, json: async () => value })
it('keeps Withings absent and sends no provider requests in the cloud-test deployment', () => {
  vi.stubEnv('VITE_APP_ENV', 'cloud-test')
  vi.stubEnv('VITE_SUPABASE_URL', 'https://xdldkdhzybggvtvkvedt.supabase.co')
  vi.stubEnv('VITE_WITHINGS_DEMO', '')
  const fetcher = vi.fn()
  vi.stubGlobal('fetch', fetcher)
  const auth = { client: {}, session: { user: { id: 'synthetic-cloud' } } } as unknown as AuthState
  const { container } = render(
    <AuthContext.Provider value={auth}>
      <WithingsConnection />
    </AuthContext.Provider>,
  )
  expect(container).toBeEmptyDOMElement()
  expect(fetcher).not.toHaveBeenCalled()
})
function view(owner = 'synthetic-a') {
  vi.stubEnv('VITE_APP_ENV', 'local')
  vi.stubEnv('VITE_SUPABASE_URL', 'http://127.0.0.1:54321')
  const session = { user: { id: owner }, access_token: 'synthetic-session' } as Session
  const auth = {
    session,
    loading: false,
    client: { auth: { getSession: async () => ({ data: { session } }) } },
  } as unknown as AuthState
  return (
    <AuthContext.Provider value={auth}>
      <WithingsConnection key={owner} />
    </AuthContext.Provider>
  )
}
it('shows loading, pending confirmation and active status without exposing tokens', async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(response({ state: 'not_connected', pending: true }))
    .mockResolvedValueOnce(response({ ok: true }))
    .mockResolvedValueOnce(response({ state: 'active', pending: false }))
  vi.stubGlobal('fetch', fetcher)
  render(view())
  expect(screen.getByText('Verbindung laden …')).toBeInTheDocument()
  fireEvent.click(await screen.findByRole('button', { name: 'Verknüpfung bestätigen' }))
  expect(await screen.findByText('Verbunden')).toBeInTheDocument()
  expect(fetcher.mock.calls[1][1].body).toBe('{"confirm":true}')
})
it('shows failed confirmation without false success', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(response({ state: 'not_connected', pending: true }))
      .mockResolvedValueOnce(response({}, false)),
  )
  render(view())
  fireEvent.click(await screen.findByRole('button', { name: 'Verknüpfung bestätigen' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('nicht erreichbar')
  expect(screen.queryByText('Verbunden')).not.toBeInTheDocument()
})
it('requires explicit disconnect and shows pending provider revocation', async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(response({ state: 'active', pending: false }))
    .mockResolvedValueOnce(response({ ok: true, revocation_pending: true }))
    .mockResolvedValueOnce(response({ state: 'revocation_pending', pending: false }))
  vi.stubGlobal('fetch', fetcher)
  render(view())
  await screen.findByText('Verbunden')
  fireEvent.click(screen.getByText('Verbindung trennen'))
  fireEvent.click(screen.getByRole('button', { name: 'Trennen bestätigen' }))
  expect(await screen.findByText('Getrennt · Mock-Widerruf ausstehend')).toBeInTheDocument()
  expect(fetcher.mock.calls[1][0]).toMatch(/disconnect$/)
})
it('discards late connection status after changing accounts', async () => {
  let release!: (v: unknown) => void
  const fetcher = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise((r) => {
          release = r
        }),
    )
    .mockResolvedValueOnce(response({ state: 'not_connected', pending: false }))
  vi.stubGlobal('fetch', fetcher)
  const result = render(view())
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1))
  result.rerender(view('synthetic-b'))
  await screen.findByText('Nicht verbunden')
  release(response({ state: 'active', pending: true }))
  await waitFor(() => expect(screen.queryByText('Verbunden')).not.toBeInTheDocument())
  expect(screen.queryByRole('button', { name: 'Verknüpfung bestätigen' })).not.toBeInTheDocument()
})

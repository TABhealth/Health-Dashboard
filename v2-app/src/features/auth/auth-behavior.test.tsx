import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { Session } from '@supabase/supabase-js'
import type { AuthState } from './AuthContext'
import { AuthProvider } from './AuthProvider'
import { ProtectedRoute } from './ProtectedRoute'
import { AppHeader } from '../../components/AppHeader'

vi.mock('./useProfileTimezone', () => ({ useProfileTimezone: () => 'UTC' }))

const session = { user: { id: 'synthetic-user-a' } } as Session

function setup(initial: Session | null) {
  let notify: (event: string, value: Session | null) => void = () => {}
  const signOut = vi.fn(async () => {
    notify('SIGNED_OUT', null)
    return { error: null }
  })
  const client = {
    auth: {
      onAuthStateChange: vi.fn((callback) => {
        notify = callback
        return { data: { subscription: { unsubscribe: vi.fn() } } }
      }),
      getSession: vi.fn().mockResolvedValue({ data: { session: initial }, error: null }),
      signOut,
    },
  } as unknown as AuthState['client']
  render(
    <AuthProvider client={client}>
      <MemoryRouter initialEntries={['/private']}>
        <Routes>
          <Route path="/login" element={<p>Bitte anmelden</p>} />
          <Route element={<ProtectedRoute />}>
            <Route
              path="/private"
              element={
                <>
                  <AppHeader />
                  <p>Geschützter Inhalt</p>
                </>
              }
            />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  )
  return { notify: (value: Session | null) => act(() => notify('SIGNED_OUT', value)), signOut }
}

describe('Sitzung und geschützte Bereiche', () => {
  it('leitet ohne Anmeldung zur Anmeldung um', async () => {
    setup(null)
    expect(await screen.findByText('Bitte anmelden')).toBeInTheDocument()
    expect(screen.queryByText('Geschützter Inhalt')).not.toBeInTheDocument()
  })
  it('stellt eine bestehende Sitzung wieder her und zeigt die geschützte Route', async () => {
    setup(session)
    expect(screen.getByRole('status')).toHaveTextContent('Sitzung wird geprüft')
    expect(await screen.findByText('Geschützter Inhalt')).toBeInTheDocument()
  })
  it('entfernt geschützte Inhalte bei ungültiger oder abgelaufener Sitzung', async () => {
    const app = setup(session)
    await screen.findByText('Geschützter Inhalt')
    app.notify(null)
    expect(await screen.findByText('Bitte anmelden')).toBeInTheDocument()
    expect(screen.queryByText('Geschützter Inhalt')).not.toBeInTheDocument()
  })
  it('meldet ab und leitet zur Anmeldung um', async () => {
    const app = setup(session)
    fireEvent.click(await screen.findByRole('button', { name: 'Abmelden' }))
    expect(await screen.findByText('Bitte anmelden')).toBeInTheDocument()
    expect(app.signOut).toHaveBeenCalledOnce()
  })
})

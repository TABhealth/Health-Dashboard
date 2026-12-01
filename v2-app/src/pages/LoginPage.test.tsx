import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { AuthState } from '../features/auth/AuthContext'
import { AuthContext } from '../features/auth/AuthContext'
import { LoginPage } from './LoginPage'

function show(error: boolean) {
  const signInWithPassword = vi
    .fn()
    .mockResolvedValue({ error: error ? new Error('invalid') : null })
  const resetPasswordForEmail = vi.fn().mockResolvedValue({ error: null })
  const value = {
    client: { auth: { signInWithPassword, resetPasswordForEmail } },
    session: null,
    loading: false,
  } as unknown as AuthState
  render(
    <AuthContext.Provider value={value}>
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    </AuthContext.Provider>,
  )
  return { signInWithPassword, resetPasswordForEmail }
}

describe('Anmeldung', () => {
  it('übermittelt die eingegebenen Anmeldedaten', async () => {
    const { signInWithPassword } = show(false)
    fireEvent.change(screen.getByLabelText('E-Mail'), {
      target: { value: 'synthetic@example.test' },
    })
    fireEvent.change(screen.getByLabelText('Passwort'), { target: { value: 'synthetic-password' } })
    fireEvent.click(screen.getByRole('button', { name: 'Anmelden' }))
    await waitFor(() =>
      expect(signInWithPassword).toHaveBeenCalledWith({
        email: 'synthetic@example.test',
        password: 'synthetic-password',
      }),
    )
  })
  it('zeigt einen verständlichen Fehler bei falschen Daten', async () => {
    show(true)
    fireEvent.change(screen.getByLabelText('E-Mail'), {
      target: { value: 'synthetic@example.test' },
    })
    fireEvent.change(screen.getByLabelText('Passwort'), { target: { value: 'wrong-password' } })
    fireEvent.click(screen.getByRole('button', { name: 'Anmelden' }))
    expect(await screen.findByText(/Anmeldung fehlgeschlagen/)).toBeInTheDocument()
  })
  it('fordert die Wiederherstellung nur mit gültiger E-Mail an', async () => {
    const { resetPasswordForEmail } = show(false)
    fireEvent.change(screen.getByLabelText('E-Mail'), {
      target: { value: 'synthetic@example.test' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Passwort vergessen/ }))
    expect(await screen.findByText(/Falls ein Konto besteht/)).toBeInTheDocument()
    expect(resetPasswordForEmail).toHaveBeenCalledOnce()
  })
})

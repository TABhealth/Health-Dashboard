import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Session } from '@supabase/supabase-js'
import { AuthContext, type AuthState } from '../features/auth/AuthContext'
import { SettingsPage } from './SettingsPage'

const profile = { locale: 'de', timezone: 'Europe/Berlin' }
const settings = {
  weight_unit: 'kg',
  distance_unit: 'km',
  volume_unit: 'ml',
  energy_unit: 'kcal',
  week_starts_on: 1,
}
const session = (id: string) => ({ user: { id } }) as Session

function createMock() {
  const writes: { table: string; id: string; data: unknown }[] = []
  let fail = false
  const pendingB: (() => void)[] = []
  const client = {
    rpc: async (_name: string, data: { p_weight_unit: string }) => {
      writes.push({ table: 'rpc', id: 'current-session', data })
      return { data: null, error: fail ? new Error('synthetic failure') : null }
    },
    from: (table: string) => ({
      select: () => ({
        eq: (_column: string, id: string) => ({
          single: () =>
            id === 'synthetic-b'
              ? new Promise((resolve) => {
                  pendingB.push(() =>
                    resolve({
                      data: table === 'profiles' ? { locale: 'en', timezone: 'UTC' } : settings,
                      error: null,
                    }),
                  )
                })
              : Promise.resolve({ data: table === 'profiles' ? profile : settings, error: null }),
        }),
      }),
      update: (data: unknown) => ({
        eq: (_column: string, id: string) => ({
          select: () => ({
            single: async () => {
              writes.push({ table, id, data })
              return { data: {}, error: fail ? new Error('synthetic failure') : null }
            },
          }),
        }),
      }),
    }),
  } as unknown as AuthState['client']
  return {
    client,
    writes,
    fail: () => {
      fail = true
    },
    resolveB: () => pendingB.forEach((resolve) => resolve()),
  }
}

function view(client: AuthState['client'], id: string) {
  return (
    <AuthContext.Provider value={{ client, session: session(id), loading: false }}>
      <SettingsPage />
    </AuthContext.Provider>
  )
}

describe('Persönliche Einstellungen', () => {
  it('lädt persönliche Einstellungen', async () => {
    const mock = createMock()
    render(view(mock.client, 'synthetic-a'))
    expect(await screen.findByDisplayValue('Europe/Berlin')).toBeInTheDocument()
    expect(screen.getByLabelText('Gewichtseinheit')).toHaveValue('kg')
  })
  it('speichert Änderungen für den angemeldeten Nutzer', async () => {
    const mock = createMock()
    render(view(mock.client, 'synthetic-a'))
    await screen.findByDisplayValue('Europe/Berlin')
    fireEvent.change(screen.getByLabelText('Gewichtseinheit'), { target: { value: 'lb' } })
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    expect(await screen.findByText('Einstellungen gespeichert.')).toBeInTheDocument()
    expect(mock.writes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          table: 'rpc',
          data: expect.objectContaining({ p_weight_unit: 'lb' }),
        }),
      ]),
    )
  })
  it('lehnt eine ungültige Zeitzone vor dem Speichern ab', async () => {
    const mock = createMock()
    render(view(mock.client, 'synthetic-a'))
    fireEvent.change(await screen.findByLabelText(/Zeitzone/), {
      target: { value: 'No/Such_Zone' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    expect(await screen.findByText(/gültige IANA-Zeitzone/)).toBeInTheDocument()
    expect(mock.writes).toHaveLength(0)
  })
  it('zeigt einen Speicherfehler an', async () => {
    const mock = createMock()
    mock.fail()
    render(view(mock.client, 'synthetic-a'))
    await screen.findByDisplayValue('Europe/Berlin')
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    expect(await screen.findByText(/Speichern fehlgeschlagen/)).toBeInTheDocument()
  })
  it('zeigt beim Nutzerwechsel keine Daten des vorherigen Nutzers', async () => {
    const mock = createMock()
    const app = render(view(mock.client, 'synthetic-a'))
    await screen.findByDisplayValue('Europe/Berlin')
    app.rerender(view(mock.client, 'synthetic-b'))
    expect(screen.queryByDisplayValue('Europe/Berlin')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Speichern' })).not.toBeInTheDocument()
    // Both independent reads must complete before the new form is shown.
    mock.resolveB()
    expect(await screen.findByDisplayValue('UTC')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(mock.writes).toHaveLength(1))
    expect(mock.writes[0].data).toEqual(
      expect.objectContaining({ p_locale: 'en', p_timezone: 'UTC' }),
    )
  })
})

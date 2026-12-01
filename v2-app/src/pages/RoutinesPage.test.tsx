import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { it, expect, vi, beforeEach } from 'vitest'
import type { Session } from '@supabase/supabase-js'
import { AuthContext, type AuthState } from '../features/auth/AuthContext'
import { RoutinesPage } from './RoutinesPage'
const mock = vi.hoisted(() => ({
  catalog: vi.fn(),
  dayPlan: vi.fn(),
  listExceptions: vi.fn(),
  createPauses: vi.fn(),
  changeStatus: vi.fn(),
}))
vi.mock('../features/routines/service', () => ({ createRoutineService: () => mock }))
const ok = (data: unknown) => ({ ok: true, data })
const catalog = {
  timezone: 'UTC',
  weekStartsOn: 1,
  routines: [
    {
      id: 'r1',
      is_active: true,
      routine_versions: [
        {
          title: 'Routine A',
          category: 'Test',
          recurrence_kind: 'daily',
          effective_from: '2020-01-01',
        },
      ],
    },
    {
      id: 'r2',
      is_active: true,
      routine_versions: [
        {
          title: 'Routine B',
          category: 'Test',
          recurrence_kind: 'daily',
          effective_from: '2020-01-01',
        },
      ],
    },
  ],
}
const plan = {
  timezone: 'UTC',
  weekStartsOn: 1,
  days: [],
  activities: [],
  weeklyTargets: [],
  progress: { completed: 0, open: 0, skipped: 0, paused: 0, ratio: null },
}
beforeEach(() => {
  vi.resetAllMocks()
  mock.catalog.mockResolvedValue(ok(catalog))
  mock.dayPlan.mockResolvedValue(ok(plan))
  mock.listExceptions.mockResolvedValue(ok([]))
  mock.createPauses.mockResolvedValue(ok(2))
})
const client = {} as AuthState['client']
function tree(id: string, mode: 'manage' | 'day' = 'manage') {
  return (
    <AuthContext.Provider value={{ client, session: { user: { id } } as Session, loading: false }}>
      <MemoryRouter>
        <RoutinesPage mode={mode} />
      </MemoryRouter>
    </AuthContext.Provider>
  )
}
it('speichert ausgewählte Pausen gemeinsam und meldet fehlgeschlagene Speicherung', async () => {
  render(tree('a'))
  await screen.findByRole('heading', { name: 'Routine A' })
  fireEvent.click(screen.getByText('Pausen verwalten'))
  fireEvent.click(screen.getByText('Alle aktiven auswählen'))
  expect(screen.getByText(/Ausgewählt: Routine A, Routine B/)).toBeInTheDocument()
  const form = screen.getByRole('button', { name: 'Pause anlegen' }).closest('form')!
  fireEvent.change(form.querySelector('[name="from"]')!, { target: { value: '2099-01-01' } })
  fireEvent.change(form.querySelector('[name="to"]')!, { target: { value: '2099-01-02' } })
  mock.createPauses.mockResolvedValue({
    ok: false,
    error: { code: 'conflict', message: 'Bitte neu laden.' },
  })
  fireEvent.submit(form)
  await screen.findByText(/Bitte neu laden/)
  expect(mock.createPauses).toHaveBeenCalledWith(
    ['r1', 'r2'],
    '2099-01-01',
    '2099-01-02',
    'illness',
  )
  expect(screen.queryByText('Gespeichert.')).not.toBeInTheDocument()
  expect(mock.catalog.mock.calls.length).toBeGreaterThan(1)
})
it('zeigt Laden und einen leeren Tagesplan', async () => {
  render(tree('a', 'day'))
  expect(screen.getByText('Wird geladen …')).toBeInTheDocument()
  await screen.findByText(/Keine Aktivitäten für diesen Zeitraum/)
  expect(screen.getByText('Keine bewertbaren Verpflichtungen')).toBeInTheDocument()
})
it('ignoriert verspätete Antworten des vorherigen Kontos', async () => {
  let resolve!: (v: unknown) => void
  mock.catalog.mockImplementationOnce(
    () =>
      new Promise((r) => {
        resolve = r
      }),
  )
  const view = render(tree('a'))
  await waitFor(() => expect(mock.catalog).toHaveBeenCalled())
  mock.catalog.mockResolvedValue(ok({ ...catalog, routines: [] }))
  view.rerender(tree('b'))
  await screen.findByRole('button', { name: 'Neue Routine' })
  await act(async () => resolve(ok(catalog)))
  expect(screen.queryByText('Routine A')).not.toBeInTheDocument()
})
